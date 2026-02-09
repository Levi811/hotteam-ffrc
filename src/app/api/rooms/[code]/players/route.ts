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
      .select('id, room_id, display_name, is_owner, is_active, draft_position, wins, losses, draws, total_score, created_at, updated_at')
      .eq('room_id', session.roomId)
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (error) {
      return Response.json(
        { success: false, error: 'Failed to fetch players', details: error.message },
        { status: 500 }
      );
    }

    return Response.json({ success: true, data: players });
  } catch (error) {
    console.error('GET /api/rooms/[code]/players error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
