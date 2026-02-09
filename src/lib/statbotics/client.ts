import type { StatboticsTeamYear } from './types';

const STATBOTICS_BASE_URL = process.env.STATBOTICS_API_BASE_URL || 'https://api.statbotics.io/v3';

async function statboticsGet<T>(path: string): Promise<T> {
  const response = await fetch(`${STATBOTICS_BASE_URL}${path}`, {
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    throw new Error(`Statbotics API error: ${response.status} ${response.statusText} for ${path}`);
  }

  return response.json() as Promise<T>;
}

export async function getMichiganTeamYears(year: number): Promise<StatboticsTeamYear[]> {
  const teams: StatboticsTeamYear[] = [];
  let offset = 0;
  const limit = 100;

  // Paginate through all Michigan (FIM) district teams
  while (true) {
    const batch = await statboticsGet<StatboticsTeamYear[]>(
      `/team_years?year=${year}&district=fim&limit=${limit}&offset=${offset}`
    );

    teams.push(...batch);

    if (batch.length < limit) {
      break;
    }
    offset += limit;
  }

  return teams;
}

export async function getTeamYear(teamNumber: number, year: number): Promise<StatboticsTeamYear> {
  return statboticsGet<StatboticsTeamYear>(`/team_year/${teamNumber}/${year}`);
}
