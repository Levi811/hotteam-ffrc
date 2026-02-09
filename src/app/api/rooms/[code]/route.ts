import { createServerClient } from '@/lib/supabase/server';
import { verifySession } from '@/lib/auth/session';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
): Promise<Response> {
  try {
    const { code } = await params;

    const supabase = createServerClient();

    const { data: room, error } = await supabase
      .from('rooms')
      .select('id, code, name, owner_player_id, season_year, status, settings, created_at, updated_at')
      .eq('code', code)
      .single();

    if (error || !room) {
      return Response.json(
        { success: false, error: 'Room not found' },
        { status: 404 }
      );
    }

    // If authenticated and in this room, return full data
    const session = await verifySession(request);
    if (session && session.roomCode === code) {
      return Response.json({ success: true, data: room });
    }

    // Unauthenticated or different room: return public info only
    return Response.json({
      success: true,
      data: {
        id: room.id,
        code: room.code,
        name: room.name,
        season_year: room.season_year,
        status: room.status,
      },
    });
  } catch (error) {
    console.error('GET /api/rooms/[code] error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
