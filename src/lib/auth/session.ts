import { nanoid } from 'nanoid';
import { createServerClient } from '@/lib/supabase/server';
import type { SessionInfo } from '@/types/api';

const SAFE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += SAFE_CHARS[Math.floor(Math.random() * SAFE_CHARS.length)];
  }
  return code.toUpperCase();
}

export function generateSessionToken(): string {
  return nanoid(64);
}

export function getTokenFromRequest(request: Request): string | null {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7);
}

export async function verifySession(request: Request): Promise<SessionInfo | null> {
  const token = getTokenFromRequest(request);
  if (!token) {
    return null;
  }

  const supabase = createServerClient();

  // Query player without join to avoid ambiguous FK between players.room_id
  // and rooms.owner_player_id
  const { data: player, error: playerError } = await supabase
    .from('players')
    .select('id, room_id, is_owner, is_active')
    .eq('session_token', token)
    .eq('is_active', true)
    .single();

  if (playerError || !player) {
    console.error('verifySession: player lookup failed', playerError?.message);
    return null;
  }

  const { data: room, error: roomError } = await supabase
    .from('rooms')
    .select('code')
    .eq('id', player.room_id)
    .single();

  if (roomError || !room) {
    console.error('verifySession: room lookup failed', roomError?.message);
    return null;
  }

  return {
    playerId: player.id as string,
    roomId: player.room_id as string,
    roomCode: room.code,
    isOwner: player.is_owner as boolean,
  };
}

export function unauthorizedResponse(message = 'Unauthorized'): Response {
  return Response.json({ success: false, error: message }, { status: 401 });
}

export function forbiddenResponse(message = 'Forbidden'): Response {
  return Response.json({ success: false, error: message }, { status: 403 });
}
