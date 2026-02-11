'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSession } from './useSession';
import { useRealtimeChannel } from './useRealtimeChannel';
import { debouncedWithJitter } from '@/lib/debounce';
import { withRetry } from '@/lib/retry';
import type { Room } from '@/types/room';
import type { PlayerPublic } from '@/types/player';

interface UseRoomReturn {
  room: Room | null;
  players: PlayerPublic[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  onlinePlayerIds: Set<string>;
}

export function useRoom(roomCode: string): UseRoomReturn {
  const { apiFetch, getSessionForRoom } = useSession(roomCode);
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<PlayerPublic[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [onlinePlayerIds, setOnlinePlayerIds] = useState<Set<string>>(new Set());

  const session = getSessionForRoom(roomCode);

  const fetchRoom = useCallback(async () => {
    try {
      setIsLoading(true);
      const [roomData, playersData] = await withRetry(() =>
        Promise.all([
          apiFetch<{ success: boolean; data: Room }>(`/api/rooms/${roomCode}`),
          apiFetch<{ success: boolean; data: PlayerPublic[] }>(`/api/rooms/${roomCode}/players`),
        ])
      );
      setRoom(roomData.data);
      setPlayers(playersData.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load room');
    } finally {
      setIsLoading(false);
    }
  }, [apiFetch, roomCode]);

  useEffect(() => {
    if (session?.token) {
      fetchRoom();
    }
  }, [fetchRoom, session?.token]);

  // Debounced refetch for broadcast events (prevents thundering herd)
  const debouncedFetchRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    debouncedFetchRef.current = debouncedWithJitter(fetchRoom, 200, 100);
  }, [fetchRoom]);

  // Real-time updates
  useRealtimeChannel({
    channelName: `room:${roomCode}`,
    enabled: !!session?.token,
    onBroadcast: (event, payload) => {
      if (event === 'player_joined' || event === 'player_left' || event === 'settings_changed' || event === 'status_changed') {
        debouncedFetchRef.current?.();
      }
      if (event === 'player_kicked') {
        const kickedId = payload.playerId as string;
        if (kickedId === session?.playerId) {
          setError('You have been removed from this room');
        } else {
          debouncedFetchRef.current?.();
        }
      }
    },
    onPresenceSync: (state) => {
      const ids = new Set<string>();
      for (const presences of Object.values(state)) {
        for (const presence of presences as Array<{ playerId?: string }>) {
          if (presence.playerId) ids.add(presence.playerId);
        }
      }
      setOnlinePlayerIds(ids);
    },
  });

  return {
    room,
    players,
    isLoading,
    error,
    refetch: fetchRoom,
    onlinePlayerIds,
  };
}
