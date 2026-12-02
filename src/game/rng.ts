import type { RNG } from './types.js';

/**
 * Create a deterministic pseudo-random number generator using the mulberry32 algorithm.
 *
 * Mulberry32 is a simple, fast PRNG with good statistical properties for game use.
 * Returns a function that produces values in [0, 1), like Math.random().
 *
 * Same seed always produces the same sequence of numbers, making game logic
 * deterministic and testable.
 *
 * @param seed - 32-bit integer seed
 * @returns RNG function that returns pseudo-random values in [0, 1)
 *
 * @example
 * const rng = seededRNG(42);
 * const a = rng(); // always 0.07386088278144598
 * const b = rng(); // always 0.9872386232018471
 */
export function seededRNG(seed: number): RNG {
  let state = seed >>> 0; // ensure unsigned 32-bit integer

  return (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
