import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { GenerateMatchesSchema } from '@/lib/validation';
import { generateWeekMatches } from '@/lib/scoring/scheduler';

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
      return forbiddenResponse('Only the room owner can generate matches');
    }

    const body = await request.json();
    const parsed = GenerateMatchesSchema.parse(body);

    const supabase = createServerClient();

    // Get room settings
    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .select('status, settings')
      .eq('id', session.roomId)
      .single();

    if (roomError || !room) {
      return Response.json(
        { success: false, error: 'Room not found' },
        { status: 404 }
      );
    }

    if (room.status !== 'active') {
      return Response.json(
        { success: false, error: 'Room must be in active status to generate matches' },
        { status: 400 }
      );
    }

    const settings = room.settings as { matchesPerWeek: number };

    // Check for existing matches for this week
    const { data: existingMatches } = await supabase
      .from('matches')
      .select('id')
      .eq('room_id', session.roomId)
      .eq('week_number', parsed.weekNumber)
      .limit(1);

    if (existingMatches && existingMatches.length > 0) {
      return Response.json(
        { success: false, error: `Matches already exist for week ${parsed.weekNumber}` },
        { status: 400 }
      );
    }

    // Get active players
    const { data: players, error: playersError } = await supabase
      .from('players')
      .select('id')
      .eq('room_id', session.roomId)
      .eq('is_active', true)
      .order('draft_position', { ascending: true });

    if (playersError || !players || players.length < 2) {
      return Response.json(
        { success: false, error: 'Need at least 2 active players to generate matches' },
        { status: 400 }
      );
    }

    const playerIds = players.map((p) => p.id as string);

    // Get total weeks from week_schedule
    const { count: totalWeeks } = await supabase
      .from('week_schedule')
      .select('id', { count: 'exact', head: true })
      .eq('room_id', session.roomId);

    const pairings = generateWeekMatches(
      playerIds,
      parsed.weekNumber,
      settings.matchesPerWeek,
      totalWeeks ?? 10
    );

    // Insert match records
    const matchInserts = pairings
      .filter((p) => p.player1Id !== null) // skip fully empty pairings
      .map((pairing) => ({
        room_id: session.roomId,
        week_number: parsed.weekNumber,
        player1_id: pairing.player1Id,
        player2_id: pairing.player2Id,
        player1_team_numbers: [],
        player2_team_numbers: [],
        status: 'scheduled' as const,
      }));

    if (matchInserts.length === 0) {
      return Response.json(
        { success: false, error: 'No matches could be generated for this week' },
        { status: 400 }
      );
    }

    const { data: matches, error: insertError } = await supabase
      .from('matches')
      .insert(matchInserts)
      .select('*');

    if (insertError || !matches) {
      return Response.json(
        { success: false, error: 'Failed to create matches', details: insertError?.message },
        { status: 500 }
      );
    }

    // Broadcast matches_generated event
    const channel = supabase.channel(`room:${code}`);
    await channel.send({
      type: 'broadcast',
      event: 'matches_generated',
      payload: {
        weekNumber: parsed.weekNumber,
        matchCount: matches.length,
        matches,
      },
    });

    return Response.json(
      {
        success: true,
        data: {
          weekNumber: parsed.weekNumber,
          matches,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: 'Invalid request data', details: error.issues },
        { status: 400 }
      );
    }
    console.error('POST /api/rooms/[code]/matches/generate error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
