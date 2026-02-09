/**
 * Round-Robin Match Scheduler
 *
 * Uses the circle method to generate a balanced round-robin schedule.
 * Fix player 0 in position, rotate all others.
 */

interface MatchPairing {
  player1Id: string;
  player2Id: string | null; // null = bye
}

/**
 * Generate all round-robin pairings for a set of players.
 * Returns rounds, each containing match pairings.
 */
export function generateRoundRobin(playerIds: string[]): MatchPairing[][] {
  const players = [...playerIds];
  const isOdd = players.length % 2 !== 0;

  // Add a "bye" player if odd number
  if (isOdd) {
    players.push('BYE');
  }

  const n = players.length;
  const rounds: MatchPairing[][] = [];
  const totalRounds = n - 1;

  for (let round = 0; round < totalRounds; round++) {
    const roundPairings: MatchPairing[] = [];

    for (let i = 0; i < n / 2; i++) {
      const home = i === 0 ? 0 : ((round + i - 1) % (n - 1)) + 1;
      const away = ((round + (n - 1) - i - 1) % (n - 1)) + 1;

      const homePlayer = players[home];
      const awayPlayer = players[away];

      // Skip byes but track them
      if (homePlayer === 'BYE') {
        roundPairings.push({ player1Id: awayPlayer, player2Id: null });
      } else if (awayPlayer === 'BYE') {
        roundPairings.push({ player1Id: homePlayer, player2Id: null });
      } else {
        roundPairings.push({ player1Id: homePlayer, player2Id: awayPlayer });
      }
    }

    rounds.push(roundPairings);
  }

  return rounds;
}

/**
 * Distribute round-robin rounds across fantasy weeks.
 * If there are more weeks than unique rounds, wrap around.
 */
export function distributeMatchesToWeeks(
  rounds: MatchPairing[][],
  totalWeeks: number,
  matchesPerWeek: number
): Map<number, MatchPairing[]> {
  const weekMatches = new Map<number, MatchPairing[]>();
  let roundIndex = 0;

  for (let week = 1; week <= totalWeeks; week++) {
    const weekPairings: MatchPairing[] = [];

    for (let m = 0; m < matchesPerWeek; m++) {
      // Wrap around if we've used all rounds
      const round = rounds[roundIndex % rounds.length];
      weekPairings.push(...round);
      roundIndex++;
    }

    weekMatches.set(week, weekPairings);
  }

  return weekMatches;
}

/**
 * Generate matches for a specific week of a room
 */
export function generateWeekMatches(
  playerIds: string[],
  weekNumber: number,
  matchesPerWeek: number,
  totalWeeks: number
): MatchPairing[] {
  const rounds = generateRoundRobin(playerIds);
  const weekMap = distributeMatchesToWeeks(rounds, totalWeeks, matchesPerWeek);
  return weekMap.get(weekNumber) ?? [];
}
