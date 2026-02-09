import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string; playerId: string }> }
): Promise<Response> {
  try {
    const { code, playerId } = await params;

    const session = await verifySession(request);
    if (!session) {
      return unauthorizedResponse();
    }

    if (session.roomCode !== code) {
      return forbiddenResponse('You do not belong to this room');
    }

    const supabase = createServerClient();

    const { data: teams, error } = await supabase
      .from('player_teams')
      .select('team_number, player_id, room_id, acquired_via')
      .eq('player_id', playerId)
      .eq('room_id', session.roomId);

    if (error) {
      return Response.json(
        { success: false, error: 'Failed to fetch player teams', details: error.message },
        { status: 500 }
      );
    }

    return Response.json({ success: true, data: teams ?? [] });
  } catch (error) {
    console.error('GET /api/rooms/[code]/players/[playerId]/teams error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
