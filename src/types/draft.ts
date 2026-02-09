export type DraftStatus = 'pending' | 'active' | 'paused' | 'completed';
export type PickType = 'manual' | 'auto' | 'cancelled';

export interface Draft {
  id: string;
  room_id: string;
  status: DraftStatus;
  total_rounds: number;
  current_round: number;
  current_pick_number: number;
  current_player_id: string | null;
  draft_order: string[];
  pick_deadline: string | null;
  timer_seconds: number;
  pick_lock_token: string | null;
  pick_lock_expires: string | null;
  created_at: string;
  updated_at: string;
}

export interface DraftPick {
  id: string;
  draft_id: string;
  player_id: string;
  team_number: number;
  round_number: number;
  pick_number: number;
  pick_type: PickType;
  created_at: string;
}

export interface DraftState {
  draft: Draft;
  picks: DraftPick[];
  availableTeams: number[];
}
