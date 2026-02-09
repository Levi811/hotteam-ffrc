export type MatchStatus = 'scheduled' | 'picks_locked' | 'scored' | 'final';
export type WeekStatus = 'upcoming' | 'picks_open' | 'locked' | 'scoring' | 'completed';

export interface Match {
  id: string;
  room_id: string;
  week_number: number;
  player1_id: string;
  player2_id: string | null;
  player1_team_numbers: number[];
  player2_team_numbers: number[];
  player1_score: number | null;
  player2_score: number | null;
  player1_epa_sum: number | null;
  player2_epa_sum: number | null;
  winner_id: string | null;
  status: MatchStatus;
  created_at: string;
  updated_at: string;
}

export interface WeeklyPick {
  id: string;
  room_id: string;
  player_id: string;
  week_number: number;
  team_numbers: number[];
  locked: boolean;
  created_at: string;
  updated_at: string;
}

export interface WeekSchedule {
  id: string;
  room_id: string;
  week_number: number;
  frc_week: number;
  label: string;
  start_date: string;
  end_date: string;
  picks_deadline: string;
  status: WeekStatus;
  created_at: string;
}

export interface Standing {
  player_id: string;
  display_name: string;
  wins: number;
  losses: number;
  draws: number;
  total_score: number;
  rank: number;
}
