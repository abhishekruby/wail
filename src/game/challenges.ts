import type { ChallengeType, RNG } from './types.js';

// Re-export ChallengeType for convenience.
export type { ChallengeType };

/**
 * List of all challenge types.
 */
export const CHALLENGES: ChallengeType[] = ['song', 'knocks', 'catch'];

/**
 * Data for the song challenge.
 * The sequence is 4 rune indices (0-3).
 */
export type SongData = {
  sequence: number[];
};

/**
 * Data for the knocks challenge.
 * The count is a random number between 4 and 8 inclusive.
 */
export type KnocksData = {
  count: number;
};

/**
 * Data for the catch challenge.
 * The targets count is always 4.
 */
export type CatchData = {
  targets: number;
};

/**
 * Union of all challenge data types.
 */
export type ChallengeData = SongData | KnocksData | CatchData;

/**
 * Generate a song challenge: 4 random rune indices (0-3).
 *
 * @param rng - injected RNG function
 * @returns SongData with a 4-element sequence
 *
 * @example
 * const rng = seededRNG(42);
 * const data = generateSong(rng);
 * // data.sequence === [1, 3, 0, 2]
 */
export function generateSong(rng: RNG): SongData {
  const sequence: number[] = [];
  for (let i = 0; i < 4; i++) {
    sequence.push(Math.floor(rng() * 4));
  }
  return { sequence };
}

/**
 * Check if a player's input matches the Ghost's song pattern exactly.
 *
 * @param data - the Ghost's song data
 * @param input - the player's input sequence
 * @returns true if the input matches the sequence exactly, false otherwise
 *
 * @example
 * checkSong({ sequence: [1, 2, 0, 3] }, [1, 2, 0, 3]) // true
 * checkSong({ sequence: [1, 2, 0, 3] }, [1, 2, 0]) // false (incomplete)
 * checkSong({ sequence: [1, 2, 0, 3] }, [1, 2, 1, 3]) // false (mismatch at index 2)
 */
export function checkSong(data: SongData, input: number[]): boolean {
  if (input.length !== data.sequence.length) {
    return false;
  }
  for (let i = 0; i < data.sequence.length; i++) {
    if (input[i] !== data.sequence[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Generate a knocks challenge: random count between 4 and 8 inclusive.
 *
 * @param rng - injected RNG function
 * @returns KnocksData with a count in [4, 8]
 *
 * @example
 * const rng = seededRNG(42);
 * const data = generateKnocks(rng);
 * // data.count in [4, 5, 6, 7, 8]
 */
export function generateKnocks(rng: RNG): KnocksData {
  const count = 4 + Math.floor(rng() * 5); // 4, 5, 6, 7, or 8
  return { count };
}

/**
 * Check if a player's knock count matches the Ghost's knocks exactly.
 *
 * @param data - the Ghost's knocks data
 * @param input - the player's counted knocks
 * @returns true if the input matches the count exactly, false otherwise
 *
 * @example
 * checkKnocks({ count: 5 }, 5) // true
 * checkKnocks({ count: 5 }, 6) // false
 */
export function checkKnocks(data: KnocksData, input: number): boolean {
  return input === data.count;
}

/**
 * Generate a catch challenge: always 4 targets.
 *
 * @param rng - injected RNG function (unused, included for consistency)
 * @returns CatchData with targets = 4
 *
 * @example
 * const data = generateCatch(Math.random);
 * // data.targets === 4
 */
export function generateCatch(rng: RNG): CatchData {
  return { targets: 4 };
}

/**
 * Check if a player caught enough spirits (at least 3 out of 4).
 *
 * @param data - the Ghost's catch data
 * @param caught - the number of spirits the player caught
 * @returns true if caught >= 3, false otherwise
 *
 * @example
 * checkCatch({ targets: 4 }, 3) // true
 * checkCatch({ targets: 4 }, 4) // true
 * checkCatch({ targets: 4 }, 2) // false
 */
export function checkCatch(data: CatchData, caught: number): boolean {
  return caught >= 3;
}
