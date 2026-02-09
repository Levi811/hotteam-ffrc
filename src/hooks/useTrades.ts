'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from './useSession';
import { useRealtimeChannel } from './useRealtimeChannel';
import type { Trade } from '@/types/trade';

interface UseTradesReturn {
  trades: Trade[];
  pendingReceived: Trade[];
  pendingSent: Trade[];
  isLoading: boolean;
  error: string | null;
  proposeTrade: (data: {
    receiverId: string;
    proposerTeamNumbers: number[];
    receiverTeamNumbers: number[];
    message?: string;
  }) => Promise<void>;
  respondToTrade: (tradeId: string, action: 'accept' | 'reject') => Promise<void>;
  refetch: () => Promise<void>;
}

export function useTrades(roomCode: string): UseTradesReturn {
  const { apiFetch, getSessionForRoom } = useSession(roomCode);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const session = getSessionForRoom(roomCode);

  const fetchTrades = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await apiFetch<{ success: boolean; data: Trade[] }>(
        `/api/rooms/${roomCode}/trades`
      );
      setTrades(data.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load trades');
    } finally {
      setIsLoading(false);
    }
  }, [apiFetch, roomCode]);

  useEffect(() => {
    if (session?.token) {
      fetchTrades();
    }
  }, [fetchTrades, session?.token]);

  useRealtimeChannel({
    channelName: `room:${roomCode}`,
    enabled: !!session?.token,
    onBroadcast: (event) => {
      if (['trade_proposed', 'trade_accepted', 'trade_rejected'].includes(event)) {
        fetchTrades();
      }
    },
  });

  const proposeTrade = useCallback(
    async (data: {
      receiverId: string;
      proposerTeamNumbers: number[];
      receiverTeamNumbers: number[];
      message?: string;
    }) => {
      await apiFetch(`/api/rooms/${roomCode}/trades`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      fetchTrades();
    },
    [apiFetch, roomCode, fetchTrades]
  );

  const respondToTrade = useCallback(
    async (tradeId: string, action: 'accept' | 'reject') => {
      await apiFetch(`/api/rooms/${roomCode}/trades/${tradeId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      fetchTrades();
    },
    [apiFetch, roomCode, fetchTrades]
  );

  const pendingReceived = trades.filter(
    (t) => t.status === 'pending' && t.receiver_id === session?.playerId
  );
  const pendingSent = trades.filter(
    (t) => t.status === 'pending' && t.proposer_id === session?.playerId
  );

  return {
    trades,
    pendingReceived,
    pendingSent,
    isLoading,
    error,
    proposeTrade,
    respondToTrade,
    refetch: fetchTrades,
  };
}
