import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';

export async function GET(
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

    const supabase = createServerClient();

    const { data: players, error } = await supabase
      .from('players')
      .select('id, display_name, wins, losses, draws, total_score')
      .eq('room_id', session.roomId)
      .eq('is_active', true)
      .order('wins', { ascending: false })
      .order('total_score', { ascending: false });

    if (error) {
      return Response.json(
        { success: false, error: 'Failed to fetch standings', details: error.message },
        { status: 500 }
      );
    }

    // Add rank to each player
    const standings = (players ?? []).map((player, index) => ({
      player_id: player.id as string,
      display_name: player.display_name as string,
      wins: player.wins as number,
      losses: player.losses as number,
      draws: player.draws as number,
      total_score: player.total_score as number,
      rank: index + 1,
    }));

    return Response.json({ success: true, data: standings });
  } catch (error) {
    console.error('GET /api/rooms/[code]/standings error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
