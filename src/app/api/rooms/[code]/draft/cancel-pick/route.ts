import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { getPlayerForPick, getRoundForPick } from '@/lib/draft/engine';

const CANCEL_GRACE_PERIOD_MS = 30_000; // 30 seconds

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

    if (!session.isOwner) {
      return forbiddenResponse('Only the room owner can cancel picks');
    }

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

    // Get the last pick
    const { data: lastPick, error: pickError } = await supabase
      .from('draft_picks')
      .select('*')
      .eq('draft_id', draft.id as string)
      .order('pick_number', { ascending: false })
      .limit(1)
      .single();

    if (pickError || !lastPick) {
      return Response.json(
        { success: false, error: 'No picks to cancel' },
        { status: 400 }
      );
    }

    // Check 30-second grace period
    const pickTime = new Date(lastPick.created_at as string).getTime();
    const elapsed = Date.now() - pickTime;

    if (elapsed > CANCEL_GRACE_PERIOD_MS) {
      return Response.json(
        { success: false, error: 'Cancel window has expired (30 second limit)' },
        { status: 400 }
      );
    }

    const cancelledTeamNumber = lastPick.team_number as number;
    const cancelledPlayerId = lastPick.player_id as string;
    const cancelledPickNumber = lastPick.pick_number as number;

    // Delete the draft pick
    const { error: deletePickError } = await supabase
      .from('draft_picks')
      .delete()
      .eq('id', lastPick.id);

    if (deletePickError) {
      return Response.json(
        { success: false, error: 'Failed to delete pick', details: deletePickError.message },
        { status: 500 }
      );
    }

    // Delete the player_teams record for that team
    const { error: deleteTeamError } = await supabase
      .from('player_teams')
      .delete()
      .eq('player_id', cancelledPlayerId)
      .eq('room_id', session.roomId)
      .eq('team_number', cancelledTeamNumber);

    if (deleteTeamError) {
      console.error('Failed to delete player_teams record:', deleteTeamError);
    }

    // Revert draft state to the cancelled pick's position
    const draftOrder = draft.draft_order as string[];
    const timerSeconds = draft.timer_seconds as number;
    const revertedPick = getPlayerForPick(draftOrder, cancelledPickNumber);
    const revertedRound = getRoundForPick(cancelledPickNumber, draftOrder.length);
    const newDeadline = new Date(Date.now() + timerSeconds * 1000).toISOString();

    const { error: updateError } = await supabase
      .from('drafts')
      .update({
        current_pick_number: cancelledPickNumber,
        current_round: revertedRound,
        current_player_id: revertedPick.playerId,
        pick_deadline: newDeadline,
        pick_lock_token: null,
        pick_lock_expires: null,
      })
      .eq('room_id', session.roomId);

    if (updateError) {
      return Response.json(
        { success: false, error: 'Failed to revert draft state', details: updateError.message },
        { status: 500 }
      );
    }

    // Broadcast pick_cancelled event
    const channel = supabase.channel(`room:${code}`);
    await channel.send({
      type: 'broadcast',
      event: 'pick_cancelled',
      payload: {
        cancelledPickNumber,
        cancelledTeamNumber,
        cancelledPlayerId,
        currentPlayerId: revertedPick.playerId,
        pickDeadline: newDeadline,
      },
    });

    return Response.json({
      success: true,
      data: {
        cancelledPickNumber,
        cancelledTeamNumber,
        revertedToPlayerId: revertedPick.playerId,
      },
    });
  } catch (error) {
    console.error('POST /api/rooms/[code]/draft/cancel-pick error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
