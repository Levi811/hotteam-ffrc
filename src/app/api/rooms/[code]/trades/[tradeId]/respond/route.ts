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

    // Verify current player is the receiver
    if ((trade.receiver_id as string) !== session.playerId) {
      return forbiddenResponse('Only the trade receiver can respond');
    }

    // Check trade is still pending
    if (trade.status !== 'pending') {
      return Response.json(
        { success: false, error: `Trade is already ${trade.status as string}` },
        { status: 400 }
      );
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
      const { data: updatedTrade, error: updateError } = await supabase
        .from('trades')
        .update({ status: 'rejected' })
        .eq('id', tradeId)
        .select('*')
        .single();

      if (updateError || !updatedTrade) {
        return Response.json(
          { success: false, error: 'Failed to reject trade', details: updateError?.message },
          { status: 500 }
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

    // Accept trade - execute the swap
    // Use an RPC call if available, otherwise do it manually
    const { error: rpcError } = await supabase.rpc('execute_trade', {
      trade_id: tradeId,
    });

    if (rpcError) {
      // Fallback: manually execute the trade
      const proposerId = trade.proposer_id as string;
      const receiverId = trade.receiver_id as string;
      const proposerTeamNumbers = trade.proposer_team_numbers as number[];
      const receiverTeamNumbers = trade.receiver_team_numbers as number[];

      // Re-verify ownership before executing
      const { data: proposerTeams } = await supabase
        .from('player_teams')
        .select('team_number')
        .eq('player_id', proposerId)
        .eq('room_id', session.roomId);

      const { data: receiverTeams } = await supabase
        .from('player_teams')
        .select('team_number')
        .eq('player_id', receiverId)
        .eq('room_id', session.roomId);

      const proposerOwned = new Set(
        (proposerTeams ?? []).map((t) => t.team_number as number)
      );
      const receiverOwned = new Set(
        (receiverTeams ?? []).map((t) => t.team_number as number)
      );

      // Verify all teams are still owned by respective parties
      for (const tn of proposerTeamNumbers) {
        if (!proposerOwned.has(tn)) {
          return Response.json(
            { success: false, error: `Proposer no longer owns team ${tn}. Trade cannot be completed.` },
            { status: 400 }
          );
        }
      }
      for (const tn of receiverTeamNumbers) {
        if (!receiverOwned.has(tn)) {
          return Response.json(
            { success: false, error: `Receiver no longer owns team ${tn}. Trade cannot be completed.` },
            { status: 400 }
          );
        }
      }

      // Transfer proposer's teams to receiver
      for (const teamNum of proposerTeamNumbers) {
        await supabase
          .from('player_teams')
          .update({
            player_id: receiverId,
            acquired_via: 'trade',
          })
          .eq('player_id', proposerId)
          .eq('room_id', session.roomId)
          .eq('team_number', teamNum);
      }

      // Transfer receiver's teams to proposer
      for (const teamNum of receiverTeamNumbers) {
        await supabase
          .from('player_teams')
          .update({
            player_id: proposerId,
            acquired_via: 'trade',
          })
          .eq('player_id', receiverId)
          .eq('room_id', session.roomId)
          .eq('team_number', teamNum);
      }

      // Mark trade as accepted
      await supabase
        .from('trades')
        .update({ status: 'accepted' })
        .eq('id', tradeId);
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
