'use client';

import { useCallback } from 'react';
import { useSessionContext } from '@/contexts/SessionContext';

export function useSession(roomCode?: string) {
  const ctx = useSessionContext();

  const loadSession = useCallback(
    (code: string) => {
      const stored = ctx.getSessionForRoom(code);
      if (stored?.token) {
        ctx.setSession(code, stored.token, stored.playerId!, stored.isOwner);
      }
      return stored;
    },
    [ctx]
  );

  const authHeaders = useCallback((): Record<string, string> => {
    const token = roomCode ? ctx.getSessionForRoom(roomCode)?.token : ctx.token;
    if (!token) return {};
    return { Authorization: `Bearer ${token}` };
  }, [ctx, roomCode]);

  const apiFetch = useCallback(
    async <T>(path: string, options: RequestInit = {}): Promise<T> => {
      const headers = {
        'Content-Type': 'application/json',
        ...authHeaders(),
        ...(options.headers as Record<string, string> || {}),
      };

      const response = await fetch(path, { ...options, headers });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `API error: ${response.status}`);
      }

      return data as T;
    },
    [authHeaders]
  );

  return {
    ...ctx,
    loadSession,
    authHeaders,
    apiFetch,
  };
}
