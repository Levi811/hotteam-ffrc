import { createServerClient } from '@/lib/supabase/server';
import { getMichiganTeams, getMichiganEvents } from './client';
import { getMichiganTeamYears } from '@/lib/statbotics/client';

export async function syncMichiganTeams(year: number): Promise<{ synced: number }> {
  const supabase = createServerClient();

  // Fetch teams from TBA
  const tbaTeams = await getMichiganTeams(year);

  // Fetch stats from Statbotics
  let statboticsTeams: Awaited<ReturnType<typeof getMichiganTeamYears>> = [];
  try {
    statboticsTeams = await getMichiganTeamYears(year);
  } catch {
    // Statbotics may not have data for current year yet
    console.warn(`Statbotics data not available for ${year}, using TBA data only`);
  }

  // Build lookup map for statbotics data
  const statsMap = new Map(statboticsTeams.map((t) => [t.team, t]));

  // Upsert teams
  const upsertData = tbaTeams.map((team) => {
    const stats = statsMap.get(team.team_number);
    return {
      team_number: team.team_number,
      team_key: team.key,
      nickname: team.nickname,
      city: team.city,
      state_prov: team.state_prov,
      season_year: year,
      event_wins: stats?.record.season.wins ?? 0,
      event_losses: stats?.record.season.losses ?? 0,
      event_ties: stats?.record.season.ties ?? 0,
      total_matches_played: stats?.record.season.count ?? 0,
      win_percentage: stats?.record.season.winrate ?? 0,
      epa_total: stats?.epa.total_points.mean ?? null,
      epa_recent: stats?.epa.recent ?? null,
      last_synced_at: new Date().toISOString(),
    };
  });

  // Batch upsert in chunks of 100
  const chunkSize = 100;
  for (let i = 0; i < upsertData.length; i += chunkSize) {
    const chunk = upsertData.slice(i, i + chunkSize);
    const { error } = await supabase
      .from('teams_cache')
      .upsert(chunk, { onConflict: 'team_number,season_year' });

    if (error) {
      throw new Error(`Failed to upsert teams chunk ${i}: ${error.message}`);
    }
  }

  return { synced: upsertData.length };
}

export async function syncEvents(year: number): Promise<{ synced: number }> {
  const supabase = createServerClient();

  const events = await getMichiganEvents(year);

  const upsertData = events.map((event) => ({
    event_key: event.key,
    season_year: event.year,
    name: event.name,
    week: event.week,
    start_date: event.start_date,
    end_date: event.end_date,
    district_key: event.district?.key ?? null,
    event_type: event.event_type,
    city: event.city,
    state_prov: event.state_prov,
    last_synced_at: new Date().toISOString(),
  }));

  const { error } = await supabase
    .from('events_cache')
    .upsert(upsertData, { onConflict: 'event_key' });

  if (error) {
    throw new Error(`Failed to upsert events: ${error.message}`);
  }

  return { synced: upsertData.length };
}

export async function generateWeekSchedule(
  roomId: string,
  year: number
): Promise<{ weeks: number }> {
  const supabase = createServerClient();

  // Get events for this year, ordered by week
  const { data: events, error } = await supabase
    .from('events_cache')
    .select('*')
    .eq('season_year', year)
    .not('week', 'is', null)
    .order('week', { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch events: ${error.message}`);
  }

  if (!events || events.length === 0) {
    throw new Error(`No events found for ${year}. Run syncEvents first.`);
  }

  // Group events by FRC week
  const weekMap = new Map<number, { start: string; end: string; names: string[] }>();

  for (const event of events) {
    const week = event.week as number;
    const existing = weekMap.get(week);

    if (!existing) {
      weekMap.set(week, {
        start: event.start_date as string,
        end: event.end_date as string,
        names: [event.name as string],
      });
    } else {
      // Expand date range if needed
      if (event.start_date < existing.start) existing.start = event.start_date as string;
      if (event.end_date > existing.end) existing.end = event.end_date as string;
      existing.names.push(event.name as string);
    }
  }

  // Create week schedule entries
  const sortedWeeks = Array.from(weekMap.entries()).sort(([a], [b]) => a - b);
  const weekRows = sortedWeeks.map(([frcWeek, data], index) => {
    // Picks deadline: day before event start, 11:59 PM ET
    const startDate = new Date(data.start);
    const deadline = new Date(startDate);
    deadline.setDate(deadline.getDate() - 1);
    deadline.setHours(23, 59, 0, 0);

    return {
      room_id: roomId,
      week_number: index + 1,
      frc_week: frcWeek,
      label: `Week ${frcWeek}`,
      start_date: data.start,
      end_date: data.end,
      picks_deadline: deadline.toISOString(),
      status: 'upcoming' as const,
    };
  });

  // Delete existing week schedule for this room and insert new
  await supabase.from('week_schedule').delete().eq('room_id', roomId);

  const { error: insertError } = await supabase.from('week_schedule').insert(weekRows);

  if (insertError) {
    throw new Error(`Failed to insert week schedule: ${insertError.message}`);
  }

  return { weeks: weekRows.length };
}
