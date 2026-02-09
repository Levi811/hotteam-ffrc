import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { ScoreMatchesSchema } from '@/lib/validation';
import { scoreWeekMatches } from '@/lib/scoring/calculator';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
): Promise<Response> {
  try {
    const { code } = await params;

    // Allow either owner session or cron secret
    const cronSecret = request.headers.get('x-cron-secret');
    const isCronAuth = cronSecret === process.env.CRON_SECRET && !!cronSecret;

    let roomId: string;
    let seasonYear: number;

    if (isCronAuth) {
      // Cron-based auth: get room by code directly
      const supabase = createServerClient();
      const { data: room, error: roomError } = await supabase
        .from('rooms')
        .select('id, season_year')
        .eq('code', code)
        .single();

      if (roomError || !room) {
        return Response.json(
          { success: false, error: 'Room not found' },
          { status: 404 }
        );
      }

      roomId = room.id as string;
      seasonYear = room.season_year as number;
    } else {
      // Session-based auth
      const session = await verifySession(request);
      if (!session) {
        return unauthorizedResponse();
      }

      if (session.roomCode !== code) {
        return forbiddenResponse('You do not belong to this room');
      }

      if (!session.isOwner) {
        return forbiddenResponse('Only the room owner can score matches');
      }

      roomId = session.roomId;

      const supabase = createServerClient();
      const { data: room } = await supabase
        .from('rooms')
        .select('season_year')
        .eq('id', roomId)
        .single();

      if (!room) {
        return Response.json(
          { success: false, error: 'Room not found' },
          { status: 404 }
        );
      }

      seasonYear = room.season_year as number;
    }

    const body = await request.json();
    const parsed = ScoreMatchesSchema.parse(body);

    const supabase = createServerClient();

    // Lock weekly picks for this week
    const { error: lockError } = await supabase
      .from('weekly_picks')
      .update({ locked: true })
      .eq('room_id', roomId)
      .eq('week_number', parsed.weekNumber);

    if (lockError) {
      return Response.json(
        { success: false, error: 'Failed to lock weekly picks', details: lockError.message },
        { status: 500 }
      );
    }

    // Score all matches for this week
    const results = await scoreWeekMatches(roomId, parsed.weekNumber, seasonYear);

    if (results.length === 0) {
      return Response.json(
        { success: false, error: 'No matches found to score for this week' },
        { status: 404 }
      );
    }

    // Broadcast score_updated event
    const channel = supabase.channel(`room:${code}`);
    await channel.send({
      type: 'broadcast',
      event: 'score_updated',
      payload: {
        weekNumber: parsed.weekNumber,
        results,
      },
    });

    return Response.json({
      success: true,
      data: {
        weekNumber: parsed.weekNumber,
        matchesScored: results.length,
        results,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: 'Invalid request data', details: error.issues },
        { status: 400 }
      );
    }
    console.error('POST /api/rooms/[code]/matches/score error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
