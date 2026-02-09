import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { generateSessionToken } from '@/lib/auth/session';
import { JoinRoomSchema } from '@/lib/validation';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
): Promise<Response> {
  try {
    const { code } = await params;
    const body = await request.json();
    const parsed = JoinRoomSchema.parse(body);

    const supabase = createServerClient();

    // Find room by code
    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .select('id, status, settings')
      .eq('code', code)
      .single();

    if (roomError || !room) {
      return Response.json(
        { success: false, error: 'Room not found' },
        { status: 404 }
      );
    }

    if (room.status !== 'lobby') {
      return Response.json(
        { success: false, error: 'Room is no longer accepting players' },
        { status: 400 }
      );
    }

    const settings = room.settings as { maxPlayers: number };

    // Check player count
    const { count, error: countError } = await supabase
      .from('players')
      .select('id', { count: 'exact', head: true })
      .eq('room_id', room.id)
      .eq('is_active', true);

    if (countError) {
      return Response.json(
        { success: false, error: 'Failed to check player count' },
        { status: 500 }
      );
    }

    if ((count ?? 0) >= settings.maxPlayers) {
      return Response.json(
        { success: false, error: 'Room is full' },
        { status: 400 }
      );
    }

    // Check display name uniqueness
    const { data: existingName } = await supabase
      .from('players')
      .select('id')
      .eq('room_id', room.id)
      .eq('display_name', parsed.displayName)
      .eq('is_active', true)
      .single();

    if (existingName) {
      return Response.json(
        { success: false, error: 'Display name is already taken in this room' },
        { status: 409 }
      );
    }

    const sessionToken = generateSessionToken();

    // Insert new player
    const { data: player, error: playerError } = await supabase
      .from('players')
      .insert({
        room_id: room.id,
        display_name: parsed.displayName,
        session_token: sessionToken,
        is_owner: false,
        is_active: true,
        wins: 0,
        losses: 0,
        draws: 0,
        total_score: 0,
      })
      .select('id')
      .single();

    if (playerError || !player) {
      // Handle unique constraint violation at the DB level
      if (playerError?.code === '23505') {
        return Response.json(
          { success: false, error: 'Display name is already taken in this room' },
          { status: 409 }
        );
      }
      return Response.json(
        { success: false, error: 'Failed to join room', details: playerError?.message },
        { status: 500 }
      );
    }

    // Broadcast player_joined event
    const channel = supabase.channel(`room:${code}`);
    await channel.send({
      type: 'broadcast',
      event: 'player_joined',
      payload: {
        playerId: player.id,
        displayName: parsed.displayName,
      },
    });

    return Response.json(
      {
        success: true,
        data: {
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
    console.error('POST /api/rooms/[code]/join error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
