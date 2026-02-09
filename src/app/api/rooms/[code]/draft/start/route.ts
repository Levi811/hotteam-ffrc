import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { generateDraftOrder, getPlayerForPick, validateDraftStart } from '@/lib/draft/engine';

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
      return forbiddenResponse('Only the room owner can start the draft');
    }

    const supabase = createServerClient();

    // Get room details
    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .select('id, status, settings, season_year')
      .eq('id', session.roomId)
      .single();

    if (roomError || !room) {
      return Response.json(
        { success: false, error: 'Room not found' },
        { status: 404 }
      );
    }

    if (room.status !== 'lobby') {
      return Response.json(
        { success: false, error: 'Draft can only be started from the lobby' },
        { status: 400 }
      );
    }

    // Check if a draft already exists for this room
    const { data: existingDraft } = await supabase
      .from('drafts')
      .select('id')
      .eq('room_id', session.roomId)
      .single();

    if (existingDraft) {
      return Response.json(
        { success: false, error: 'A draft already exists for this room' },
        { status: 400 }
      );
    }

    // Get active players
    const { data: players, error: playersError } = await supabase
      .from('players')
      .select('id')
      .eq('room_id', session.roomId)
      .eq('is_active', true);

    if (playersError || !players) {
      return Response.json(
        { success: false, error: 'Failed to fetch players', details: playersError?.message },
        { status: 500 }
      );
    }

    const settings = room.settings as { teamsPerPlayer: number; draftTimerSeconds: number };

    // Get available team count
    const { count: teamCount, error: teamCountError } = await supabase
      .from('teams_cache')
      .select('team_number', { count: 'exact', head: true })
      .eq('season_year', room.season_year as number);

    if (teamCountError) {
      return Response.json(
        { success: false, error: 'Failed to count available teams', details: teamCountError.message },
        { status: 500 }
      );
    }

    // Validate draft can start
    const validation = validateDraftStart(
      players.length,
      settings.teamsPerPlayer,
      teamCount ?? 0
    );

    if (!validation.valid) {
      return Response.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    // Generate shuffled draft order
    const playerIds = players.map((p) => p.id as string);
    const draftOrder = generateDraftOrder(playerIds);

    // Update player draft_positions based on order
    for (let i = 0; i < draftOrder.length; i++) {
      await supabase
        .from('players')
        .update({ draft_position: i + 1 })
        .eq('id', draftOrder[i]);
    }

    // Get the first picker
    const firstPick = getPlayerForPick(draftOrder, 1);
    const deadline = new Date(Date.now() + settings.draftTimerSeconds * 1000).toISOString();

    // Create draft record
    const { data: draft, error: draftCreateError } = await supabase
      .from('drafts')
      .insert({
        room_id: session.roomId,
        status: 'active',
        total_rounds: settings.teamsPerPlayer,
        current_round: 1,
        current_pick_number: 1,
        current_player_id: firstPick.playerId,
        draft_order: draftOrder,
        pick_deadline: deadline,
        timer_seconds: settings.draftTimerSeconds,
      })
      .select('*')
      .single();

    if (draftCreateError || !draft) {
      return Response.json(
        { success: false, error: 'Failed to create draft', details: draftCreateError?.message },
        { status: 500 }
      );
    }

    // Update room status to 'drafting'
    const { error: roomUpdateError } = await supabase
      .from('rooms')
      .update({ status: 'drafting' })
      .eq('id', session.roomId);

    if (roomUpdateError) {
      return Response.json(
        { success: false, error: 'Failed to update room status', details: roomUpdateError.message },
        { status: 500 }
      );
    }

    // Broadcast draft_started event
    const channel = supabase.channel(`room:${code}`);
    await channel.send({
      type: 'broadcast',
      event: 'draft_started',
      payload: {
        draft,
        draftOrder,
        currentPlayerId: firstPick.playerId,
        pickDeadline: deadline,
      },
    });

    return Response.json({
      success: true,
      data: {
        draft,
        draftOrder,
      },
    });
  } catch (error) {
    console.error('POST /api/rooms/[code]/draft/start error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
