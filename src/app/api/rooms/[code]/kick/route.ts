import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { KickPlayerSchema } from '@/lib/validation';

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
      return forbiddenResponse('Only the room owner can kick players');
    }

    const body = await request.json();
    const parsed = KickPlayerSchema.parse(body);

    // Cannot kick yourself
    if (parsed.playerId === session.playerId) {
      return Response.json(
        { success: false, error: 'You cannot kick yourself' },
        { status: 400 }
      );
    }

    const supabase = createServerClient();

    // Verify the player belongs to this room and is active
    const { data: targetPlayer, error: playerError } = await supabase
      .from('players')
      .select('id, display_name, room_id, is_active')
      .eq('id', parsed.playerId)
      .eq('room_id', session.roomId)
      .single();

    if (playerError || !targetPlayer) {
      return Response.json(
        { success: false, error: 'Player not found in this room' },
        { status: 404 }
      );
    }

    if (!targetPlayer.is_active) {
      return Response.json(
        { success: false, error: 'Player is already inactive' },
        { status: 400 }
      );
    }

    // Deactivate the player
    const { error: deactivateError } = await supabase
      .from('players')
      .update({ is_active: false })
      .eq('id', parsed.playerId);

    if (deactivateError) {
      return Response.json(
        { success: false, error: 'Failed to kick player', details: deactivateError.message },
        { status: 500 }
      );
    }

    // Handle team redistribution
    if (parsed.teamAction === 'pool') {
      // Return teams to the pool by deleting player_teams
      const { error: deleteError } = await supabase
        .from('player_teams')
        .delete()
        .eq('player_id', parsed.playerId)
        .eq('room_id', session.roomId);

      if (deleteError) {
        console.error('Failed to return teams to pool:', deleteError);
      }
    } else if (parsed.teamAction === 'distribute') {
      // Get kicked player's teams
      const { data: kickedTeams, error: teamsError } = await supabase
        .from('player_teams')
        .select('id, team_number')
        .eq('player_id', parsed.playerId)
        .eq('room_id', session.roomId);

      if (teamsError || !kickedTeams || kickedTeams.length === 0) {
        // No teams to distribute, that's fine
      } else {
        // Get remaining active players (excluding the kicked player)
        const { data: activePlayers, error: activeError } = await supabase
          .from('players')
          .select('id')
          .eq('room_id', session.roomId)
          .eq('is_active', true)
          .neq('id', parsed.playerId)
          .order('draft_position', { ascending: true });

        if (activeError || !activePlayers || activePlayers.length === 0) {
          console.error('No active players to distribute teams to');
        } else {
          // Round-robin distribute teams to remaining active players
          const reassignments = kickedTeams.map((team, index) => ({
            player_id: activePlayers[index % activePlayers.length].id as string,
            room_id: session.roomId,
            team_number: team.team_number as number,
            acquired_via: 'reassign' as const,
          }));

          // Delete old player_teams for kicked player
          await supabase
            .from('player_teams')
            .delete()
            .eq('player_id', parsed.playerId)
            .eq('room_id', session.roomId);

          // Insert new assignments
          if (reassignments.length > 0) {
            const { error: reassignError } = await supabase
              .from('player_teams')
              .insert(reassignments);

            if (reassignError) {
              console.error('Failed to redistribute teams:', reassignError);
            }
          }
        }
      }
    }

    // Broadcast player_kicked event
    const channel = supabase.channel(`room:${code}`);
    await channel.send({
      type: 'broadcast',
      event: 'player_kicked',
      payload: {
        playerId: parsed.playerId,
        displayName: targetPlayer.display_name as string,
        teamAction: parsed.teamAction,
      },
    });

    return Response.json({
      success: true,
      data: {
        kickedPlayerId: parsed.playerId,
        teamAction: parsed.teamAction,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: 'Invalid request data', details: error.issues },
        { status: 400 }
      );
    }
    console.error('POST /api/rooms/[code]/kick error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
