import { z } from 'zod/v4';
import { nanoid } from 'nanoid';
import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { MakePickSchema } from '@/lib/validation';
import { getPlayerForPick, isDraftComplete, getRoundForPick } from '@/lib/draft/engine';
import { generateWeekSchedule } from '@/lib/tba/sync';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
): Promise<Response> {
  try {
    const { code } = await params;

    const session = await verifySession(request);
    if (!session) {
      return unauthorizedResponse();
    }

    if (session.roomCode !== code) {
      return forbiddenResponse('You do not belong to this room');
    }

    const body = await request.json();
    const parsed = MakePickSchema.parse(body);

    const supabase = createServerClient();

    // Get draft
    const { data: draft, error: draftError } = await supabase
      .from('drafts')
      .select('*')
      .eq('room_id', session.roomId)
      .single();

    if (draftError || !draft) {
      return Response.json(
        { success: false, error: 'No draft found for this room' },
        { status: 404 }
      );
    }

    if (draft.status !== 'active') {
      return Response.json(
        { success: false, error: 'Draft is not currently active' },
        { status: 400 }
      );
    }

    // Verify it is this player's turn
    if ((draft.current_player_id as string) !== session.playerId) {
      return Response.json(
        { success: false, error: 'It is not your turn to pick' },
        { status: 403 }
      );
    }

    // Attempt optimistic lock
    const lockToken = nanoid(32);
    const lockExpires = new Date(Date.now() + 10_000).toISOString();

    const { data: lockResult, error: lockError } = await supabase
      .from('drafts')
      .update({
        pick_lock_token: lockToken,
        pick_lock_expires: lockExpires,
      })
      .eq('room_id', session.roomId)
      .or(`pick_lock_token.is.null,pick_lock_expires.lt.${new Date().toISOString()}`)
      .select('id')
      .single();

    if (lockError || !lockResult) {
      return Response.json(
        { success: false, error: 'Another pick is currently being processed. Please try again.' },
        { status: 409 }
      );
    }

    // Verify team is not already drafted in this room
    const { data: existingDraft } = await supabase
      .from('player_teams')
      .select('id')
      .eq('room_id', session.roomId)
      .eq('team_number', parsed.teamNumber)
      .single();

    if (existingDraft) {
      // Release lock
      await supabase
        .from('drafts')
        .update({ pick_lock_token: null, pick_lock_expires: null })
        .eq('room_id', session.roomId);

      return Response.json(
        { success: false, error: 'This team has already been drafted' },
        { status: 400 }
      );
    }

    // Verify team exists in cache
    const { data: room } = await supabase
      .from('rooms')
      .select('season_year')
      .eq('id', session.roomId)
      .single();

    if (!room) {
      await supabase
        .from('drafts')
        .update({ pick_lock_token: null, pick_lock_expires: null })
        .eq('room_id', session.roomId);

      return Response.json(
        { success: false, error: 'Room not found' },
        { status: 404 }
      );
    }

    const { data: teamExists } = await supabase
      .from('teams_cache')
      .select('team_number')
      .eq('team_number', parsed.teamNumber)
      .eq('season_year', room.season_year as number)
      .single();

    if (!teamExists) {
      await supabase
        .from('drafts')
        .update({ pick_lock_token: null, pick_lock_expires: null })
        .eq('room_id', session.roomId);

      return Response.json(
        { success: false, error: 'Team not found for this season' },
        { status: 400 }
      );
    }

    const currentPickNumber = draft.current_pick_number as number;
    const draftOrder = draft.draft_order as string[];
    const totalRounds = draft.total_rounds as number;
    const timerSeconds = draft.timer_seconds as number;
    const currentRound = getRoundForPick(currentPickNumber, draftOrder.length);

    // Insert draft pick
    const { data: pick, error: pickError } = await supabase
      .from('draft_picks')
      .insert({
        draft_id: draft.id as string,
        player_id: session.playerId,
        team_number: parsed.teamNumber,
        round_number: currentRound,
        pick_number: currentPickNumber,
        pick_type: 'manual',
      })
      .select('*')
      .single();

    if (pickError || !pick) {
      // Release lock
      await supabase
        .from('drafts')
        .update({ pick_lock_token: null, pick_lock_expires: null })
        .eq('room_id', session.roomId);

      return Response.json(
        { success: false, error: 'Failed to record pick', details: pickError?.message },
        { status: 500 }
      );
    }

    // Insert player_teams record
    const { error: playerTeamError } = await supabase
      .from('player_teams')
      .insert({
        player_id: session.playerId,
        room_id: session.roomId,
        team_number: parsed.teamNumber,
        acquired_via: 'draft',
      });

    if (playerTeamError) {
      // Rollback: delete the draft pick
      await supabase.from('draft_picks').delete().eq('id', pick.id);
      await supabase
        .from('drafts')
        .update({ pick_lock_token: null, pick_lock_expires: null })
        .eq('room_id', session.roomId);

      return Response.json(
        { success: false, error: 'Failed to assign team', details: playerTeamError.message },
        { status: 500 }
      );
    }

    // Advance draft state
    const nextPickNumber = currentPickNumber + 1;
    const draftComplete = isDraftComplete(nextPickNumber, draftOrder.length, totalRounds);

    if (draftComplete) {
      // Draft is complete
      await supabase
        .from('drafts')
        .update({
          status: 'completed',
          current_pick_number: nextPickNumber,
          current_player_id: null,
          pick_deadline: null,
          pick_lock_token: null,
          pick_lock_expires: null,
        })
        .eq('room_id', session.roomId);

      await supabase
        .from('rooms')
        .update({ status: 'active' })
        .eq('id', session.roomId);

      // Generate week schedule (non-blocking)
      generateWeekSchedule(session.roomId, room.season_year as number).catch((err: unknown) => {
        console.error('Failed to generate week schedule:', err);
      });

      // Broadcast draft_completed event
      const channel = supabase.channel(`room:${code}`);
      await channel.send({
        type: 'broadcast',
        event: 'pick_made',
        payload: {
          pick,
          draftComplete: true,
        },
      });
    } else {
      // Advance to next player
      const nextPick = getPlayerForPick(draftOrder, nextPickNumber);
      const nextDeadline = new Date(Date.now() + timerSeconds * 1000).toISOString();
      const nextRound = getRoundForPick(nextPickNumber, draftOrder.length);

      await supabase
        .from('drafts')
        .update({
          current_pick_number: nextPickNumber,
          current_round: nextRound,
          current_player_id: nextPick.playerId,
          pick_deadline: nextDeadline,
          pick_lock_token: null,
          pick_lock_expires: null,
        })
        .eq('room_id', session.roomId);

      // Broadcast pick_made event
      const channel = supabase.channel(`room:${code}`);
      await channel.send({
        type: 'broadcast',
        event: 'pick_made',
        payload: {
          pick,
          draftComplete: false,
          nextPlayerId: nextPick.playerId,
          nextPickNumber,
          nextRound,
          pickDeadline: nextDeadline,
        },
      });
    }

    return Response.json({
      success: true,
      data: {
        pick,
        draftComplete,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: 'Invalid pick data', details: error.issues },
        { status: 400 }
      );
    }
    console.error('POST /api/rooms/[code]/draft/pick error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
