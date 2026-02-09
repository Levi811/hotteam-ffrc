import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { ProposeTradeSchema } from '@/lib/validation';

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

    const { data: trades, error } = await supabase
      .from('trades')
      .select('*')
      .eq('room_id', session.roomId)
      .order('created_at', { ascending: false });

    if (error) {
      return Response.json(
        { success: false, error: 'Failed to fetch trades', details: error.message },
        { status: 500 }
      );
    }

    return Response.json({ success: true, data: trades ?? [] });
  } catch (error) {
    console.error('GET /api/rooms/[code]/trades error:', error);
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
    const parsed = ProposeTradeSchema.parse(body);

    const supabase = createServerClient();

    // Check room allows trades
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
        { success: false, error: 'Trades can only be proposed during active play' },
        { status: 400 }
      );
    }

    const settings = room.settings as { allowTrades: boolean };
    if (!settings.allowTrades) {
      return Response.json(
        { success: false, error: 'Trades are not allowed in this room' },
        { status: 400 }
      );
    }

    // Cannot trade with yourself
    if (parsed.receiverId === session.playerId) {
      return Response.json(
        { success: false, error: 'You cannot trade with yourself' },
        { status: 400 }
      );
    }

    // Verify receiver is in this room and active
    const { data: receiver, error: receiverError } = await supabase
      .from('players')
      .select('id, is_active')
      .eq('id', parsed.receiverId)
      .eq('room_id', session.roomId)
      .single();

    if (receiverError || !receiver) {
      return Response.json(
        { success: false, error: 'Receiver not found in this room' },
        { status: 404 }
      );
    }

    if (!receiver.is_active) {
      return Response.json(
        { success: false, error: 'Receiver is not an active player' },
        { status: 400 }
      );
    }

    // Verify proposer owns all proposed teams
    const { data: proposerTeams, error: proposerTeamsError } = await supabase
      .from('player_teams')
      .select('team_number')
      .eq('player_id', session.playerId)
      .eq('room_id', session.roomId);

    if (proposerTeamsError) {
      return Response.json(
        { success: false, error: 'Failed to verify team ownership', details: proposerTeamsError.message },
        { status: 500 }
      );
    }

    const proposerOwnedNumbers = new Set(
      (proposerTeams ?? []).map((t) => t.team_number as number)
    );

    for (const teamNum of parsed.proposerTeamNumbers) {
      if (!proposerOwnedNumbers.has(teamNum)) {
        return Response.json(
          { success: false, error: `You do not own team ${teamNum}` },
          { status: 400 }
        );
      }
    }

    // Verify receiver owns all requested teams
    const { data: receiverTeams, error: receiverTeamsError } = await supabase
      .from('player_teams')
      .select('team_number')
      .eq('player_id', parsed.receiverId)
      .eq('room_id', session.roomId);

    if (receiverTeamsError) {
      return Response.json(
        { success: false, error: 'Failed to verify receiver team ownership', details: receiverTeamsError.message },
        { status: 500 }
      );
    }

    const receiverOwnedNumbers = new Set(
      (receiverTeams ?? []).map((t) => t.team_number as number)
    );

    for (const teamNum of parsed.receiverTeamNumbers) {
      if (!receiverOwnedNumbers.has(teamNum)) {
        return Response.json(
          { success: false, error: `Receiver does not own team ${teamNum}` },
          { status: 400 }
        );
      }
    }

    // Create trade with 24-hour expiration
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const { data: trade, error: tradeError } = await supabase
      .from('trades')
      .insert({
        room_id: session.roomId,
        proposer_id: session.playerId,
        receiver_id: parsed.receiverId,
        proposer_team_numbers: parsed.proposerTeamNumbers,
        receiver_team_numbers: parsed.receiverTeamNumbers,
        status: 'pending',
        message: parsed.message ?? null,
        expires_at: expiresAt,
      })
      .select('*')
      .single();

    if (tradeError || !trade) {
      return Response.json(
        { success: false, error: 'Failed to create trade', details: tradeError?.message },
        { status: 500 }
      );
    }

    // Broadcast trade_proposed event
    const channel = supabase.channel(`room:${code}`);
    await channel.send({
      type: 'broadcast',
      event: 'trade_proposed',
      payload: {
        tradeId: trade.id,
        proposerId: session.playerId,
        receiverId: parsed.receiverId,
      },
    });

    return Response.json({ success: true, data: trade }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: 'Invalid trade data', details: error.issues },
        { status: 400 }
      );
    }
    console.error('POST /api/rooms/[code]/trades error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
