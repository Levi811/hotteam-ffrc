import { createServerClient } from '@/lib/supabase/server';

interface TeamScore {
  teamNumber: number;
  winPercentage: number;
  epa: number | null;
}

interface MatchResult {
  matchId: string;
  player1Score: number;
  player2Score: number | null;
  player1EpaSum: number;
  player2EpaSum: number | null;
  winnerId: string | null;
  isDraw: boolean;
}

/**
 * Calculate a player's score for a match based on their picked teams' win percentages
 */
export function calculatePlayerScore(teams: TeamScore[]): number {
  return teams.reduce((sum, team) => sum + team.winPercentage, 0);
}

/**
 * Determine the winner of a match.
 * Tiebreaker: higher total EPA. If still tied, it's a draw.
 */
export function determineWinner(
  player1Id: string,
  player1Score: number,
  player1Epa: number,
  player2Id: string | null,
  player2Score: number | null,
  player2Epa: number | null
): { winnerId: string | null; isDraw: boolean } {
  // Bye match - player 1 auto-wins
  if (!player2Id || player2Score === null) {
    return { winnerId: player1Id, isDraw: false };
  }

  if (player1Score > player2Score) {
    return { winnerId: player1Id, isDraw: false };
  }

  if (player2Score > player1Score) {
    return { winnerId: player2Id, isDraw: false };
  }

  // Tiebreaker: EPA
  if (player2Epa !== null) {
    if (player1Epa > player2Epa) {
      return { winnerId: player1Id, isDraw: false };
    }
    if (player2Epa > player1Epa) {
      return { winnerId: player2Id, isDraw: false };
    }
  }

  // True draw
  return { winnerId: null, isDraw: true };
}

/**
 * Score all matches for a given week in a room.
 * Reads team stats from teams_cache, updates match records, and updates player standings.
 */
export async function scoreWeekMatches(
  roomId: string,
  weekNumber: number,
  seasonYear: number
): Promise<MatchResult[]> {
  const supabase = createServerClient();

  // Get all matches for this week
  const { data: matches, error: matchError } = await supabase
    .from('matches')
    .select('*')
    .eq('room_id', roomId)
    .eq('week_number', weekNumber)
    .in('status', ['picks_locked', 'scheduled']);

  if (matchError) throw new Error(`Failed to fetch matches: ${matchError.message}`);
  if (!matches || matches.length === 0) return [];

  // Get weekly picks for this week
  const { data: picks, error: picksError } = await supabase
    .from('weekly_picks')
    .select('*')
    .eq('room_id', roomId)
    .eq('week_number', weekNumber);

  if (picksError) throw new Error(`Failed to fetch picks: ${picksError.message}`);

  // Build picks map: playerId -> team_numbers
  const picksMap = new Map<string, number[]>();
  for (const pick of picks ?? []) {
    picksMap.set(pick.player_id as string, pick.team_numbers as number[]);
  }

  // Get all team numbers referenced in picks
  const allTeamNumbers = new Set<number>();
  for (const teamNums of picksMap.values()) {
    for (const tn of teamNums) allTeamNumbers.add(tn);
  }

  // Fetch team stats
  const { data: teams, error: teamsError } = await supabase
    .from('teams_cache')
    .select('team_number, win_percentage, epa_total')
    .eq('season_year', seasonYear)
    .in('team_number', Array.from(allTeamNumbers));

  if (teamsError) throw new Error(`Failed to fetch teams: ${teamsError.message}`);

  const teamStatsMap = new Map<number, TeamScore>();
  for (const team of teams ?? []) {
    teamStatsMap.set(team.team_number as number, {
      teamNumber: team.team_number as number,
      winPercentage: team.win_percentage as number,
      epa: team.epa_total as number | null,
    });
  }

  const results: MatchResult[] = [];

  for (const match of matches) {
    const player1Teams = (picksMap.get(match.player1_id as string) ?? [])
      .map((tn) => teamStatsMap.get(tn))
      .filter((t): t is TeamScore => t !== undefined);

    const player2Id = match.player2_id as string | null;
    const player2Teams = player2Id
      ? (picksMap.get(player2Id) ?? [])
          .map((tn) => teamStatsMap.get(tn))
          .filter((t): t is TeamScore => t !== undefined)
      : [];

    const player1Score = calculatePlayerScore(player1Teams);
    const player1Epa = player1Teams.reduce((sum, t) => sum + (t.epa ?? 0), 0);

    const player2Score = player2Id ? calculatePlayerScore(player2Teams) : null;
    const player2Epa = player2Id
      ? player2Teams.reduce((sum, t) => sum + (t.epa ?? 0), 0)
      : null;

    const { winnerId, isDraw } = determineWinner(
      match.player1_id as string,
      player1Score,
      player1Epa,
      player2Id,
      player2Score,
      player2Epa
    );

    // Update match record
    await supabase
      .from('matches')
      .update({
        player1_team_numbers: picksMap.get(match.player1_id as string) ?? [],
        player2_team_numbers: player2Id ? (picksMap.get(player2Id) ?? []) : [],
        player1_score: player1Score,
        player2_score: player2Score,
        player1_epa_sum: player1Epa,
        player2_epa_sum: player2Epa,
        winner_id: winnerId,
        status: 'final',
      })
      .eq('id', match.id);

    // Update player standings
    if (winnerId) {
      await supabase.rpc('', {}); // placeholder - update via direct queries below

      // Winner gets +1 win
      const { data: winner } = await supabase
        .from('players')
        .select('wins, total_score')
        .eq('id', winnerId)
        .single();

      if (winner) {
        await supabase
          .from('players')
          .update({
            wins: (winner.wins as number) + 1,
            total_score: (winner.total_score as number) + (winnerId === (match.player1_id as string) ? player1Score : (player2Score ?? 0)),
          })
          .eq('id', winnerId);
      }

      // Loser gets +1 loss
      const loserId = winnerId === (match.player1_id as string) ? player2Id : (match.player1_id as string);
      if (loserId) {
        const { data: loser } = await supabase
          .from('players')
          .select('losses, total_score')
          .eq('id', loserId)
          .single();

        if (loser) {
          await supabase
            .from('players')
            .update({
              losses: (loser.losses as number) + 1,
              total_score: (loser.total_score as number) + (loserId === (match.player1_id as string) ? player1Score : (player2Score ?? 0)),
            })
            .eq('id', loserId);
        }
      }
    } else if (isDraw) {
      // Both players get +1 draw
      for (const pid of [match.player1_id as string, player2Id].filter(Boolean) as string[]) {
        const { data: player } = await supabase
          .from('players')
          .select('draws, total_score')
          .eq('id', pid)
          .single();

        if (player) {
          const score = pid === (match.player1_id as string) ? player1Score : (player2Score ?? 0);
          await supabase
            .from('players')
            .update({
              draws: (player.draws as number) + 1,
              total_score: (player.total_score as number) + score,
            })
            .eq('id', pid);
        }
      }
    }

    results.push({
      matchId: match.id as string,
      player1Score,
      player2Score,
      player1EpaSum: player1Epa,
      player2EpaSum: player2Epa,
      winnerId,
      isDraw,
    });
  }

  return results;
}
