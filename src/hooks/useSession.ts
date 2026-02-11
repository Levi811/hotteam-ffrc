'use client';

import { useCallback, useRef } from 'react';
import { useSessionContext } from '@/contexts/SessionContext';

export function useSession(roomCode?: string) {
  const ctx = useSessionContext();
  const { getSessionForRoom, setSession } = ctx;

  // Use a ref for roomCode so apiFetch doesn't need to be recreated when it changes
  const roomCodeRef = useRef(roomCode);
  roomCodeRef.current = roomCode;

  const loadSession = useCallback(
    (code: string) => {
      const stored = getSessionForRoom(code);
      if (stored?.token) {
        setSession(code, stored.token, stored.playerId!, stored.isOwner);
      }
      return stored;
    },
    [getSessionForRoom, setSession]
  );

  // Stable apiFetch that always reads the token fresh from localStorage
  const apiFetch = useCallback(
    async <T>(path: string, options: RequestInit = {}): Promise<T> => {
      const code = roomCodeRef.current;
      const authToken = code
        ? getSessionForRoom(code)?.token
        : null;

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> || {}),
      };

      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }

      const response = await fetch(path, { ...options, headers });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `API error: ${response.status}`);
      }

      return data as T;
    },
    [getSessionForRoom]
  );

  return {
    ...ctx,
    loadSession,
    apiFetch,
  };
}
