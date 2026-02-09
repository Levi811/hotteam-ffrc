export type RoomStatus = 'lobby' | 'drafting' | 'active' | 'completed' | 'archived';

export interface RoomSettings {
  maxPlayers: number;
  teamsPerPlayer: number;
  draftTimerSeconds: number;
  allowTrades: boolean;
  matchesPerWeek: number;
  picksPerWeek: number;
}

export interface Room {
  id: string;
  code: string;
  name: string;
  owner_player_id: string;
  season_year: number;
  status: RoomStatus;
  settings: RoomSettings;
  created_at: string;
  updated_at: string;
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  maxPlayers: 12,
  teamsPerPlayer: 5,
  draftTimerSeconds: 60,
  allowTrades: true,
  matchesPerWeek: 1,
  picksPerWeek: 2,
};
