/**
 * Snake Draft Engine
 *
 * In a snake draft, the order reverses each round:
 * Round 1: 1, 2, 3, 4
 * Round 2: 4, 3, 2, 1
 * Round 3: 1, 2, 3, 4
 * etc.
 */

/**
 * Fisher-Yates shuffle to generate random draft order
 */
export function generateDraftOrder(playerIds: string[]): string[] {
  const shuffled = [...playerIds];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Get which player should pick for a given pick number (1-indexed)
 * Uses snake draft logic: odd rounds go forward, even rounds go reverse
 */
export function getPlayerForPick(
  draftOrder: string[],
  pickNumber: number
): { playerId: string; round: number; positionInRound: number } {
  const totalPlayers = draftOrder.length;
  const round = Math.ceil(pickNumber / totalPlayers);
  const positionInRound = ((pickNumber - 1) % totalPlayers);

  // Odd rounds go forward (0, 1, 2, ...), even rounds go reverse (..., 2, 1, 0)
  const isReversed = round % 2 === 0;
  const index = isReversed ? (totalPlayers - 1 - positionInRound) : positionInRound;

  return {
    playerId: draftOrder[index],
    round,
    positionInRound: positionInRound + 1,
  };
}

/**
 * Get total picks in a draft
 */
export function getTotalPicks(totalPlayers: number, totalRounds: number): number {
  return totalPlayers * totalRounds;
}

/**
 * Check if draft is complete
 */
export function isDraftComplete(
  currentPickNumber: number,
  totalPlayers: number,
  totalRounds: number
): boolean {
  return currentPickNumber > getTotalPicks(totalPlayers, totalRounds);
}

/**
 * Get the next pick number after the current one
 */
export function getNextPickNumber(currentPickNumber: number): number {
  return currentPickNumber + 1;
}

/**
 * Get round number for a given pick
 */
export function getRoundForPick(pickNumber: number, totalPlayers: number): number {
  return Math.ceil(pickNumber / totalPlayers);
}

/**
 * Generate the full draft board showing all picks in order
 * Useful for displaying the draft board UI
 */
export function generateDraftBoard(
  draftOrder: string[],
  totalRounds: number
): Array<{ pickNumber: number; round: number; playerId: string }> {
  const totalPicks = getTotalPicks(draftOrder.length, totalRounds);
  const board: Array<{ pickNumber: number; round: number; playerId: string }> = [];

  for (let pick = 1; pick <= totalPicks; pick++) {
    const { playerId, round } = getPlayerForPick(draftOrder, pick);
    board.push({ pickNumber: pick, round, playerId });
  }

  return board;
}

/**
 * Validate that a draft can start
 */
export function validateDraftStart(
  playerCount: number,
  teamsPerPlayer: number,
  availableTeamCount: number
): { valid: boolean; error?: string } {
  const totalPicks = playerCount * teamsPerPlayer;

  if (playerCount < 2) {
    return { valid: false, error: 'Need at least 2 players to start draft' };
  }

  if (totalPicks > availableTeamCount) {
    return {
      valid: false,
      error: `Not enough teams. ${playerCount} players × ${teamsPerPlayer} teams = ${totalPicks} picks, but only ${availableTeamCount} teams available`,
    };
  }

  return { valid: true };
}
