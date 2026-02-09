import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { generateRoomCode, generateSessionToken } from '@/lib/auth/session';
import { CreateRoomSchema } from '@/lib/validation';
import { DEFAULT_ROOM_SETTINGS } from '@/types/room';
import { syncMichiganTeams, syncEvents } from '@/lib/tba/sync';

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json();
    const parsed = CreateRoomSchema.parse(body);

    const supabase = createServerClient();

    // Generate unique room code with collision retry
    let code: string = '';
    let codeUnique = false;
    for (let attempt = 0; attempt < 10; attempt++) {
      code = generateRoomCode();
      const { data: existing } = await supabase
        .from('rooms')
        .select('id')
        .eq('code', code)
        .single();

      if (!existing) {
        codeUnique = true;
        break;
      }
    }

    if (!codeUnique) {
      return Response.json(
        { success: false, error: 'Failed to generate unique room code. Please try again.' },
        { status: 500 }
      );
    }

    const settings = parsed.settings ?? DEFAULT_ROOM_SETTINGS;
    const sessionToken = generateSessionToken();

    // Insert room (owner_player_id will be updated after player creation)
    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .insert({
        code,
        name: parsed.name,
        season_year: parsed.seasonYear,
        status: 'lobby',
        settings,
      })
      .select('id')
      .single();

    if (roomError || !room) {
      return Response.json(
        { success: false, error: 'Failed to create room', details: roomError?.message },
        { status: 500 }
      );
    }

    // Insert the owner player
    const { data: player, error: playerError } = await supabase
      .from('players')
      .insert({
        room_id: room.id,
        display_name: parsed.displayName,
        session_token: sessionToken,
        is_owner: true,
        is_active: true,
        wins: 0,
        losses: 0,
        draws: 0,
        total_score: 0,
      })
      .select('id')
      .single();

    if (playerError || !player) {
      // Clean up room if player creation fails
      await supabase.from('rooms').delete().eq('id', room.id);
      return Response.json(
        { success: false, error: 'Failed to create player', details: playerError?.message },
        { status: 500 }
      );
    }

    // Update room with owner_player_id
    const { error: updateError } = await supabase
      .from('rooms')
      .update({ owner_player_id: player.id })
      .eq('id', room.id);

    if (updateError) {
      return Response.json(
        { success: false, error: 'Failed to assign room owner', details: updateError.message },
        { status: 500 }
      );
    }

    // Trigger team sync in the background (non-blocking)
    syncMichiganTeams(parsed.seasonYear).catch((err: unknown) => {
      console.error(`Background team sync failed for year ${parsed.seasonYear}:`, err);
    });
    syncEvents(parsed.seasonYear).catch((err: unknown) => {
      console.error(`Background event sync failed for year ${parsed.seasonYear}:`, err);
    });

    return Response.json(
      {
        success: true,
        data: {
          code,
          sessionToken,
          playerId: player.id as string,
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
    console.error('POST /api/rooms error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
