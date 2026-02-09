import type { TBATeamSimple, TBAEvent, TBAMatchSimple } from './types';

const TBA_BASE_URL = 'https://www.thebluealliance.com/api/v3';

async function tbaFetch<T>(path: string): Promise<T> {
  const apiKey = process.env.TBA_API_KEY;
  if (!apiKey) {
    throw new Error('TBA_API_KEY environment variable is not set');
  }

  const response = await fetch(`${TBA_BASE_URL}${path}`, {
    headers: {
      'X-TBA-Auth-Key': apiKey,
    },
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    throw new Error(`TBA API error: ${response.status} ${response.statusText} for ${path}`);
  }

  return response.json() as Promise<T>;
}

export async function getMichiganTeams(year: number): Promise<TBATeamSimple[]> {
  return tbaFetch<TBATeamSimple[]>(`/district/${year}fim/teams/simple`);
}

export async function getMichiganEvents(year: number): Promise<TBAEvent[]> {
  return tbaFetch<TBAEvent[]>(`/district/${year}fim/events`);
}

export async function getEventMatches(eventKey: string): Promise<TBAMatchSimple[]> {
  return tbaFetch<TBAMatchSimple[]>(`/event/${eventKey}/matches/simple`);
}

export async function getTeamEventsForYear(teamKey: string, year: number): Promise<TBAEvent[]> {
  return tbaFetch<TBAEvent[]>(`/team/${teamKey}/events/${year}`);
}
