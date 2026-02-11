import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { MakePickSchema } from '@/lib/validation';
import { generateWeekSchedule } from '@/lib/tba/sync';

interface DraftPickResult {
  pickId: string;
  pickNumber: number;
  round: number;
  teamNumber: number;
  draftComplete: boolean;
  nextPlayerId: string | null;
  nextPickNumber: number;
  nextRound: number | null;
  pickDeadline: string | null;
}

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

    // Pre-check: verify team exists in cache (fast fail before entering RPC transaction)
    const { data: room } = await supabase
      .from('rooms')
      .select('season_year')
      .eq('id', session.roomId)
      .single();

    if (!room) {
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
      return Response.json(
        { success: false, error: 'Team not found for this season' },
        { status: 400 }
      );
    }

    // Execute the atomic draft pick via RPC
    const { data: result, error: rpcError } = await supabase.rpc('execute_draft_pick', {
      p_room_id: session.roomId,
      p_player_id: session.playerId,
      p_team_number: parsed.teamNumber,
    });

    if (rpcError) {
      // Map RPC exceptions to HTTP status codes
      const message = rpcError.message;
      if (message.includes('not your turn')) {
        return Response.json({ success: false, error: message }, { status: 403 });
      }
      if (message.includes('expired') || message.includes('already been drafted')) {
        return Response.json({ success: false, error: message }, { status: 400 });
      }
      if (message.includes('No active draft')) {
        return Response.json({ success: false, error: message }, { status: 404 });
      }
      return Response.json(
        { success: false, error: 'Failed to make pick', details: message },
        { status: 500 }
      );
    }

    const pickResult = result as DraftPickResult;

    // Generate week schedule if draft is complete (non-blocking)
    if (pickResult.draftComplete) {
      generateWeekSchedule(session.roomId, room.season_year as number).catch((err: unknown) => {
        console.error('Failed to generate week schedule:', err);
      });
    }

    // Broadcast pick_made event
    const channel = supabase.channel(`room:${code}`);
    await channel.send({
      type: 'broadcast',
      event: 'pick_made',
      payload: {
        pick: {
          id: pickResult.pickId,
          player_id: session.playerId,
          team_number: pickResult.teamNumber,
          round_number: pickResult.round,
          pick_number: pickResult.pickNumber,
          pick_type: 'manual',
        },
        draftComplete: pickResult.draftComplete,
        nextPlayerId: pickResult.nextPlayerId,
        nextPickNumber: pickResult.nextPickNumber,
        nextRound: pickResult.nextRound,
        pickDeadline: pickResult.pickDeadline,
      },
    });

    return Response.json({
      success: true,
      data: {
        pick: {
          id: pickResult.pickId,
          player_id: session.playerId,
          team_number: pickResult.teamNumber,
          round_number: pickResult.round,
          pick_number: pickResult.pickNumber,
          pick_type: 'manual',
        },
        draftComplete: pickResult.draftComplete,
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
