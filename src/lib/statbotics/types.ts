export interface StatboticsTeamYear {
  team: number;
  year: number;
  epa: {
    total_points: {
      mean: number;
      sd: number;
    };
    recent: number;
    unitless: number;
    norm: number;
  };
  record: {
    season: {
      wins: number;
      losses: number;
      ties: number;
      count: number;
      winrate: number;
    };
  };
  district: string | null;
  country: string | null;
  state: string | null;
  offseason: boolean;
}

export interface StatboticsTeamYearResponse {
  team: number;
  year: number;
  epa: {
    total_points: {
      mean: number;
      sd: number;
    };
    recent: number;
    unitless: number;
    norm: number;
  };
  record: {
    season: {
      wins: number;
      losses: number;
      ties: number;
      count: number;
      winrate: number;
    };
  };
}
