export interface Player {
  id: string;
  room_id: string;
  display_name: string;
  session_token: string;
  is_owner: boolean;
  is_active: boolean;
  draft_position: number | null;
  wins: number;
  losses: number;
  draws: number;
  total_score: number;
  created_at: string;
  updated_at: string;
}

export interface PlayerPublic {
  id: string;
  room_id: string;
  display_name: string;
  is_owner: boolean;
  is_active: boolean;
  draft_position: number | null;
  wins: number;
  losses: number;
  draws: number;
  total_score: number;
}
