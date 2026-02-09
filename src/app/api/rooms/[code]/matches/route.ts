import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { WeekQuerySchema } from '@/lib/validation';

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

    const { searchParams } = new URL(request.url);
    const query = WeekQuerySchema.parse(Object.fromEntries(searchParams));

    const supabase = createServerClient();

    let matchQuery = supabase
      .from('matches')
      .select('*')
      .eq('room_id', session.roomId);

    if (query.week !== undefined) {
      matchQuery = matchQuery.eq('week_number', query.week);
    }

    matchQuery = matchQuery.order('week_number', { ascending: true })
      .order('created_at', { ascending: true });

    const { data: matches, error } = await matchQuery;

    if (error) {
      return Response.json(
        { success: false, error: 'Failed to fetch matches', details: error.message },
        { status: 500 }
      );
    }

    return Response.json({ success: true, data: matches ?? [] });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: 'Invalid query parameters', details: error.issues },
        { status: 400 }
      );
    }
    console.error('GET /api/rooms/[code]/matches error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
