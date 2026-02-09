import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { UpdateSettingsSchema } from '@/lib/validation';

export async function PATCH(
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
      return forbiddenResponse('Only the room owner can update settings');
    }

    const body = await request.json();
    const parsed = UpdateSettingsSchema.parse(body);

    const supabase = createServerClient();

    // Get current room settings
    const { data: room, error: roomError } = await supabase
      .from('rooms')
      .select('settings, status')
      .eq('id', session.roomId)
      .single();

    if (roomError || !room) {
      return Response.json(
        { success: false, error: 'Room not found' },
        { status: 404 }
      );
    }

    if (room.status !== 'lobby') {
      return Response.json(
        { success: false, error: 'Settings can only be changed while in the lobby' },
        { status: 400 }
      );
    }

    // Merge with existing settings
    const currentSettings = room.settings as Record<string, unknown>;
    const mergedSettings = { ...currentSettings, ...parsed };

    const { data: updatedRoom, error: updateError } = await supabase
      .from('rooms')
      .update({ settings: mergedSettings })
      .eq('id', session.roomId)
      .select('id, settings')
      .single();

    if (updateError || !updatedRoom) {
      return Response.json(
        { success: false, error: 'Failed to update settings', details: updateError?.message },
        { status: 500 }
      );
    }

    // Broadcast settings_changed event
    const channel = supabase.channel(`room:${code}`);
    await channel.send({
      type: 'broadcast',
      event: 'settings_changed',
      payload: { settings: mergedSettings },
    });

    return Response.json({ success: true, data: { settings: mergedSettings } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: 'Invalid settings data', details: error.issues },
        { status: 400 }
      );
    }
    console.error('PATCH /api/rooms/[code]/settings error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
