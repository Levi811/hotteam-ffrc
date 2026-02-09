'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from './useSession';
import { useRealtimeChannel } from './useRealtimeChannel';
import type { Match, Standing } from '@/types/match';

interface UseMatchesReturn {
  matches: Match[];
  standings: Standing[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useMatches(roomCode: string, weekNumber?: number): UseMatchesReturn {
  const { apiFetch } = useSession(roomCode);
  const [matches, setMatches] = useState<Match[]>([]);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const session = useSession(roomCode).getSessionForRoom(roomCode);

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      const weekParam = weekNumber ? `?week=${weekNumber}` : '';

      const [matchData, standingsData] = await Promise.all([
        apiFetch<{ success: boolean; data: Match[] }>(`/api/rooms/${roomCode}/matches${weekParam}`),
        apiFetch<{ success: boolean; data: Standing[] }>(`/api/rooms/${roomCode}/standings`),
      ]);

      setMatches(matchData.data);
      setStandings(standingsData.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load matches');
    } finally {
      setIsLoading(false);
    }
  }, [apiFetch, roomCode, weekNumber]);

  useEffect(() => {
    if (session?.token) {
      fetchData();
    }
  }, [fetchData, session?.token]);

  useRealtimeChannel({
    channelName: `room:${roomCode}`,
    enabled: !!session?.token,
    onBroadcast: (event) => {
      if (['matches_generated', 'score_updated', 'standings_changed'].includes(event)) {
        fetchData();
      }
    },
  });

  return { matches, standings, isLoading, error, refetch: fetchData };
}
