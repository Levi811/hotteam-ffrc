'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { Room } from '@/types/room';
import type { PlayerPublic } from '@/types/player';

interface RoomContextValue {
  room: Room;
  players: PlayerPublic[];
  currentPlayerId: string;
  isOwner: boolean;
}

const RoomContext = createContext<RoomContextValue | null>(null);

interface RoomProviderProps {
  children: ReactNode;
  room: Room;
  players: PlayerPublic[];
  currentPlayerId: string;
  isOwner: boolean;
}

export function RoomProvider({
  children,
  room,
  players,
  currentPlayerId,
  isOwner,
}: RoomProviderProps) {
  return (
    <RoomContext.Provider value={{ room, players, currentPlayerId, isOwner }}>
      {children}
    </RoomContext.Provider>
  );
}

export function useRoomContext(): RoomContextValue {
  const context = useContext(RoomContext);
  if (!context) {
    throw new Error('useRoomContext must be used within RoomProvider');
  }
  return context;
}
