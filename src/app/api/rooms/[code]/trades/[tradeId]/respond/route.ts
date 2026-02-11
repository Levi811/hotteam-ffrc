import { z } from 'zod/v4';
import { createServerClient } from '@/lib/supabase/server';
import { verifySession, unauthorizedResponse, forbiddenResponse } from '@/lib/auth/session';
import { RespondTradeSchema } from '@/lib/validation';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string; tradeId: string }> }
): Promise<Response> {
  try {
    const { code, tradeId } = await params;

    const session = await verifySession(request);
    if (!session) {
      return unauthorizedResponse();
    }

    if (session.roomCode !== code) {
      return forbiddenResponse('You do not belong to this room');
    }

    const body = await request.json();
    const parsed = RespondTradeSchema.parse(body);

    const supabase = createServerClient();

    // Get the trade
    const { data: trade, error: tradeError } = await supabase
      .from('trades')
      .select('*')
      .eq('id', tradeId)
      .eq('room_id', session.roomId)
      .single();

    if (tradeError || !trade) {
      return Response.json(
        { success: false, error: 'Trade not found' },
        { status: 404 }
      );
    }

    // Check trade is still pending (check before receiver to give better error)
    if (trade.status !== 'pending') {
      return Response.json(
        { success: false, error: `Trade is already ${trade.status as string}` },
        { status: 400 }
      );
    }

    // Verify current player is the receiver
    if ((trade.receiver_id as string) !== session.playerId) {
      return forbiddenResponse('Only the trade receiver can respond');
    }

    // Check trade hasn't expired
    const expiresAt = new Date(trade.expires_at as string);
    if (expiresAt < new Date()) {
      // Mark as expired
      await supabase
        .from('trades')
        .update({ status: 'expired' })
        .eq('id', tradeId);

      return Response.json(
        { success: false, error: 'Trade has expired' },
        { status: 400 }
      );
    }

    if (parsed.action === 'reject') {
      // Atomic reject: only succeeds if trade is still pending
      const { data: updatedTrade, error: updateError } = await supabase
        .from('trades')
        .update({ status: 'rejected' })
        .eq('id', tradeId)
        .eq('status', 'pending')
        .select('*')
        .single();

      if (updateError || !updatedTrade) {
        return Response.json(
          { success: false, error: 'Trade is no longer pending' },
          { status: 409 }
        );
      }

      // Broadcast trade_rejected event
      const channel = supabase.channel(`room:${code}`);
      await channel.send({
        type: 'broadcast',
        event: 'trade_rejected',
        payload: {
          tradeId,
          proposerId: trade.proposer_id,
          receiverId: trade.receiver_id,
        },
      });

      return Response.json({ success: true, data: updatedTrade });
    }

    // Accept trade - execute atomically via RPC
    const { data: rpcResult, error: rpcError } = await supabase.rpc('execute_trade', {
      trade_id: tradeId,
    });

    if (rpcError) {
      return Response.json(
        { success: false, error: 'Failed to execute trade. Please try again.', details: rpcError.message },
        { status: 500 }
      );
    }

    if (rpcResult === false) {
      return Response.json(
        { success: false, error: 'Trade is no longer available (already accepted, rejected, or expired)' },
        { status: 409 }
      );
    }

    // Fetch the updated trade
    const { data: completedTrade, error: fetchError } = await supabase
      .from('trades')
      .select('*')
      .eq('id', tradeId)
      .single();

    if (fetchError || !completedTrade) {
      return Response.json(
        { success: false, error: 'Trade executed but failed to fetch result' },
        { status: 500 }
      );
    }

    // Broadcast trade_accepted event
    const channel = supabase.channel(`room:${code}`);
    await channel.send({
      type: 'broadcast',
      event: 'trade_accepted',
      payload: {
        tradeId,
        proposerId: trade.proposer_id,
        receiverId: trade.receiver_id,
        proposerTeamNumbers: trade.proposer_team_numbers,
        receiverTeamNumbers: trade.receiver_team_numbers,
      },
    });

    return Response.json({ success: true, data: completedTrade });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { success: false, error: 'Invalid request data', details: error.issues },
        { status: 400 }
      );
    }
    console.error('POST /api/rooms/[code]/trades/[tradeId]/respond error:', error);
    return Response.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
