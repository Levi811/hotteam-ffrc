export interface TeamCache {
  team_number: number;
  team_key: string;
  nickname: string;
  city: string | null;
  state_prov: string | null;
  season_year: number;
  event_wins: number;
  event_losses: number;
  event_ties: number;
  total_matches_played: number;
  win_percentage: number;
  epa_total: number | null;
  epa_recent: number | null;
  last_synced_at: string;
}

export interface PlayerTeam {
  id: string;
  player_id: string;
  room_id: string;
  team_number: number;
  acquired_via: 'draft' | 'trade' | 'reassign';
  created_at: string;
}
