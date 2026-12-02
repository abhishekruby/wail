import type { GameResult, PlayerStats } from './types.js';

/**
 * Calculate XP earned from a game result (R32).
 *
 * Formula:
 * - 50 XP for playing
 * - +120 XP for winning
 * - +40 XP per challenge won
 * - +60 XP per correct vote
 *
 * @param result - game result
 * @returns total XP earned
 *
 * @example
 * scoreGame({ won: true, challengesWon: 2, votesCorrect: 1 })
 * // 50 + 120 + 80 + 60 = 310
 *
 * @example
 * scoreGame({ won: false, challengesWon: 1, votesCorrect: 0 })
 * // 50 + 0 + 40 + 0 = 90
 */
export function scoreGame(result: GameResult): number {
  let xp = 50; // Base XP for playing
  if (result.won) {
    xp += 120;
  }
  xp += result.challengesWon * 40;
  xp += result.votesCorrect * 60;
  return xp;
}

/**
 * Calculate level from total XP (R32).
 *
 * 300 XP per level: level = floor(xp / 300) + 1.
 *
 * @param xp - total XP accumulated
 * @returns current level (1-based)
 *
 * @example
 * levelFor(0)   // 1
 * levelFor(299) // 1
 * levelFor(300) // 2
 * levelFor(599) // 2
 * levelFor(600) // 3
 */
export function levelFor(xp: number): number {
  return Math.floor(xp / 300) + 1;
}

/**
 * Check if player has earned "first-win" badge.
 *
 * Requirements: won at least 1 game.
 *
 * @param stats - player statistics
 * @returns true if badge is earned
 */
export function checkFirstWin(stats: PlayerStats): boolean {
  return stats.gamesWon >= 1;
}

/**
 * Check if player has earned "sharp-eye" badge.
 *
 * Requirements: 5 consecutive correct votes.
 *
 * @param stats - player statistics
 * @returns true if badge is earned
 */
export function checkSharpEye(stats: PlayerStats): boolean {
  return stats.consecutiveCorrectVotes >= 5;
}

/**
 * Check if player has earned "master-liar" badge.
 *
 * Requirements: won 3 games as Possessed.
 *
 * @param stats - player statistics
 * @returns true if badge is earned
 */
export function checkMasterLiar(stats: PlayerStats): boolean {
  return stats.gamesWonAsPossessed >= 3;
}

/**
 * Check if player has earned "perfect-memory" badge.
 *
 * Requirements: won 10 song challenges.
 *
 * @param stats - player statistics
 * @returns true if badge is earned
 */
export function checkPerfectMemory(stats: PlayerStats): boolean {
  return stats.songChallengesWon >= 10;
}

/**
 * Check if player has earned "ghost-friend" badge.
 *
 * Requirements: played 20 games.
 *
 * @param stats - player statistics
 * @returns true if badge is earned
 */
export function checkGhostFriend(stats: PlayerStats): boolean {
  return stats.gamesPlayed >= 20;
}
