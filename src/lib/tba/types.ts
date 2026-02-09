export interface TBATeamSimple {
  key: string;
  team_number: number;
  nickname: string;
  name: string;
  city: string | null;
  state_prov: string | null;
  country: string | null;
}

export interface TBAEvent {
  key: string;
  name: string;
  event_code: string;
  event_type: number;
  district: { key: string; abbreviation: string } | null;
  city: string | null;
  state_prov: string | null;
  start_date: string;
  end_date: string;
  year: number;
  week: number | null;
}

export interface TBAMatchSimple {
  key: string;
  comp_level: string;
  set_number: number;
  match_number: number;
  alliances: {
    red: TBAAlliance;
    blue: TBAAlliance;
  };
  winning_alliance: string;
  event_key: string;
  time: number | null;
}

export interface TBAAlliance {
  score: number;
  team_keys: string[];
  surrogate_team_keys: string[];
  dq_team_keys: string[];
}

export interface TBATeamRecord {
  wins: number;
  losses: number;
  ties: number;
}

export interface TBATeamEventStatus {
  qual: {
    ranking: {
      record: TBATeamRecord;
    } | null;
  } | null;
  overall_status_str: string | null;
}
