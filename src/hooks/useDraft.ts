'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSession } from './useSession';
import { useRealtimeChannel } from './useRealtimeChannel';
import { debouncedWithJitter } from '@/lib/debounce';
import { withRetry } from '@/lib/retry';
import type { Draft, DraftPick } from '@/types/draft';
import type { TeamCache } from '@/types/team';

interface UseDraftReturn {
  draft: Draft | null;
  picks: DraftPick[];
  availableTeams: TeamCache[];
  isLoading: boolean;
  error: string | null;
  makePick: (teamNumber: number) => Promise<void>;
  isMyTurn: boolean;
  timeLeft: number | null;
  refetch: () => Promise<void>;
  connectionStatus: 'connecting' | 'connected' | 'disconnected';
}

export function useDraft(roomCode: string): UseDraftReturn {
  const { apiFetch, getSessionForRoom } = useSession(roomCode);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [picks, setPicks] = useState<DraftPick[]>([]);
  const [availableTeams, setAvailableTeams] = useState<TeamCache[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  const session = getSessionForRoom(roomCode);

  const fetchDraft = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await withRetry(() =>
        apiFetch<{
          success: boolean;
          data: { draft: Draft; picks: DraftPick[]; availableTeams: TeamCache[] };
        }>(`/api/rooms/${roomCode}/draft`)
      );
      setDraft(data.data.draft);
      setPicks(data.data.picks);
      setAvailableTeams(data.data.availableTeams);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load draft');
    } finally {
      setIsLoading(false);
    }
  }, [apiFetch, roomCode]);

  useEffect(() => {
    if (session?.token) {
      fetchDraft();
    }
  }, [fetchDraft, session?.token]);

  // Countdown timer
  useEffect(() => {
    if (!draft?.pick_deadline || draft.status !== 'active') {
      setTimeLeft(null);
      return;
    }

    const updateTimer = () => {
      const deadline = new Date(draft.pick_deadline!).getTime();
      const now = Date.now();
      const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
      setTimeLeft(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [draft?.pick_deadline, draft?.status]);

  // Debounced refetch for broadcast events (prevents thundering herd)
  const debouncedFetchRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    debouncedFetchRef.current = debouncedWithJitter(fetchDraft, 100, 200);
  }, [fetchDraft]);

  // Real-time updates
  const { status: connectionStatus } = useRealtimeChannel({
    channelName: `room:${roomCode}`,
    enabled: !!session?.token,
    onBroadcast: (event) => {
      if (['pick_made', 'draft_started', 'turn_changed', 'draft_completed', 'pick_cancelled'].includes(event)) {
        debouncedFetchRef.current?.();
      }
    },
  });

  const makePick = useCallback(
    async (teamNumber: number) => {
      await apiFetch(`/api/rooms/${roomCode}/draft/pick`, {
        method: 'POST',
        body: JSON.stringify({ teamNumber }),
      });
      // Refetch draft state after successful pick
      fetchDraft();
    },
    [apiFetch, roomCode, fetchDraft]
  );

  const isMyTurn = draft?.status === 'active' && draft?.current_player_id === session?.playerId;

  return {
    draft,
    picks,
    availableTeams,
    isLoading,
    error,
    makePick,
    isMyTurn,
    timeLeft,
    refetch: fetchDraft,
    connectionStatus,
  };
}
