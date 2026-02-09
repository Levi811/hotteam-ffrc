'use client';

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';

interface SessionState {
  token: string | null;
  playerId: string | null;
  roomCode: string | null;
  isOwner: boolean;
}

interface SessionContextValue extends SessionState {
  setSession: (roomCode: string, token: string, playerId: string, isOwner: boolean) => void;
  clearSession: (roomCode: string) => void;
  getSessionForRoom: (roomCode: string) => SessionState | null;
  isLoading: boolean;
}

const SessionContext = createContext<SessionContextValue | null>(null);

function getStorageKey(roomCode: string): string {
  return `frc-fantasy:session:${roomCode}`;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<SessionState>({
    token: null,
    playerId: null,
    roomCode: null,
    isOwner: false,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(false);
  }, []);

  const setSession = useCallback(
    (roomCode: string, token: string, playerId: string, isOwner: boolean) => {
      const state: SessionState = { token, playerId, roomCode, isOwner };
      localStorage.setItem(
        getStorageKey(roomCode),
        JSON.stringify(state)
      );
      setSessionState(state);
    },
    []
  );

  const clearSession = useCallback((roomCode: string) => {
    localStorage.removeItem(getStorageKey(roomCode));
    setSessionState({ token: null, playerId: null, roomCode: null, isOwner: false });
  }, []);

  const getSessionForRoom = useCallback((roomCode: string): SessionState | null => {
    try {
      const stored = localStorage.getItem(getStorageKey(roomCode));
      if (!stored) return null;
      return JSON.parse(stored) as SessionState;
    } catch {
      return null;
    }
  }, []);

  return (
    <SessionContext.Provider
      value={{
        ...session,
        setSession,
        clearSession,
        getSessionForRoom,
        isLoading,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSessionContext(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSessionContext must be used within SessionProvider');
  }
  return context;
}
