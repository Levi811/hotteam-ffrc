import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { WeekQuerySchema, SubmitPicksSchema } from '@/lib/validation';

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

    let pickQuery = supabase
      .from('weekly_picks')
      .select('*')
      .eq('room_id', session.roomId)
      .eq('player_id', session.playerId);

    if (query.week !== undefined) {
      pickQuery = pickQuery.eq('week_number', query.week);
    }

    pickQuery = pickQuery.order('week_number', { ascending: true });

    const { data: picks, error } = await pickQuery;

    if (error) {
      return Response.json(
        { success: false, error: 'Failed to fetch picks', details: error.message },
        { status: 500 }
      );
    }

    return Response.json({ success: true, data: picks ?? [] });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: 'Invalid query parameters', details: error.issues },
        { status: 400 }
      );
    }
    console.error('GET /api/rooms/[code]/picks error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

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

    const body = await request.json();
    const parsed = SubmitPicksSchema.parse(body);

    const supabase = createServerClient();

    // Verify room is in active status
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
        { success: false, error: 'Room is not in active play mode' },
        { status: 400 }
      );
    }

    const settings = room.settings as { picksPerWeek: number };

    // Verify pick count matches settings
    if (parsed.teamNumbers.length !== settings.picksPerWeek) {
      return Response.json(
        { success: false, error: `You must pick exactly ${settings.picksPerWeek} teams` },
        { status: 400 }
      );
    }

    // Check that picks are not locked for this week
    const { data: existingPick } = await supabase
      .from('weekly_picks')
      .select('id, locked')
      .eq('room_id', session.roomId)
      .eq('player_id', session.playerId)
      .eq('week_number', parsed.weekNumber)
      .single();

    if (existingPick && existingPick.locked) {
      return Response.json(
        { success: false, error: 'Picks are locked for this week and cannot be changed' },
        { status: 400 }
      );
    }

    // Verify player owns all selected teams
    const { data: ownedTeams, error: ownedError } = await supabase
      .from('player_teams')
      .select('team_number')
      .eq('player_id', session.playerId)
      .eq('room_id', session.roomId);

    if (ownedError) {
      return Response.json(
        { success: false, error: 'Failed to verify team ownership', details: ownedError.message },
        { status: 500 }
      );
    }

    const ownedNumbers = new Set(
      (ownedTeams ?? []).map((t) => t.team_number as number)
    );

    for (const teamNum of parsed.teamNumbers) {
      if (!ownedNumbers.has(teamNum)) {
        return Response.json(
          { success: false, error: `You do not own team ${teamNum}` },
          { status: 400 }
        );
      }
    }

    // Check for duplicate team numbers in submission
    if (new Set(parsed.teamNumbers).size !== parsed.teamNumbers.length) {
      return Response.json(
        { success: false, error: 'Duplicate team numbers in picks' },
        { status: 400 }
      );
    }

    // Upsert weekly pick
    if (existingPick) {
      const { data: updatedPick, error: updateError } = await supabase
        .from('weekly_picks')
        .update({
          team_numbers: parsed.teamNumbers,
        })
        .eq('id', existingPick.id)
        .select('*')
        .single();

      if (updateError || !updatedPick) {
        return Response.json(
          { success: false, error: 'Failed to update picks', details: updateError?.message },
          { status: 500 }
        );
      }

      return Response.json({ success: true, data: updatedPick });
    } else {
      const { data: newPick, error: insertError } = await supabase
        .from('weekly_picks')
        .insert({
          room_id: session.roomId,
          player_id: session.playerId,
          week_number: parsed.weekNumber,
          team_numbers: parsed.teamNumbers,
          locked: false,
        })
        .select('*')
        .single();

      if (insertError || !newPick) {
        return Response.json(
          { success: false, error: 'Failed to submit picks', details: insertError?.message },
          { status: 500 }
        );
      }

      return Response.json({ success: true, data: newPick }, { status: 201 });
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: 'Invalid pick data', details: error.issues },
        { status: 400 }
      );
    }
    console.error('POST /api/rooms/[code]/picks error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
