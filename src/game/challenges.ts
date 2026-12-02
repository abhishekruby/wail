import type { ChallengeType } from './types.js';

// Re-export ChallengeType for convenience.
export type { ChallengeType };

/**
 * Check if a player's input matches the Ghost's song pattern.
 *
 * STUB: Always returns true for now. Full logic will be implemented
 * when designing the UI and challenge screens.
 *
 * @param pattern - the Ghost's song pattern
 * @param input - the player's input
 * @returns true if the input matches the pattern, false otherwise
 */
export function checkSong(
  pattern: unknown,
  input: unknown
): boolean {
  // Stub implementation.
  return true;
}

/**
 * Check if a player's knock count matches the Ghost's knocks.
 *
 * STUB: Always returns true for now. Full logic will be implemented
 * when designing the UI and challenge screens.
 *
 * @param count - the Ghost's knock count
 * @param input - the player's counted knocks
 * @returns true if the input matches the count, false otherwise
 */
export function checkKnocks(
  count: unknown,
  input: unknown
): boolean {
  // Stub implementation.
  return true;
}

/**
 * Check if a player caught the spirit at the right moment.
 *
 * STUB: Always returns true for now. Full logic will be implemented
 * when designing the UI and challenge screens.
 *
 * @param timing - the correct timing to catch the spirit
 * @param input - the player's tap timing
 * @returns true if the input is within the allowed window, false otherwise
 */
export function checkCatch(
  timing: unknown,
  input: unknown
): boolean {
  // Stub implementation.
  return true;
}
