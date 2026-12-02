import type { Event, RNG } from './types.js';

/**
 * Pick a random event for a round (R31).
 *
 * Rules:
 * - No event in round 1 (always returns null).
 * - At most one event per round.
 * - Never the same event as the previous round.
 * - 60% chance of an event occurring (if round > 1).
 *
 * @param round - current round number (1-based)
 * @param previousEvent - the event from the previous round (if any)
 * @param rng - injected RNG function returning [0, 1)
 * @returns An event or null
 *
 * @example
 * // Round 1: always null
 * pickEvent(1, null, Math.random) // null
 *
 * @example
 * // Round 2: might return an event
 * pickEvent(2, null, Math.random) // 'blackout' | 'truth' | 'double' | 'silence' | null
 *
 * @example
 * // Never the same as previous
 * pickEvent(3, 'truth', Math.random) // 'blackout' | 'double' | 'silence' | null (never 'truth')
 */
export function pickEvent(
  round: number,
  previousEvent: Event | null,
  rng: RNG
): Event | null {
  // No event in round 1.
  if (round === 1) {
    return null;
  }

  // 60% chance of an event.
  if (rng() >= 0.6) {
    return null;
  }

  // Build list of possible events, excluding the previous one.
  const allEvents: Event[] = ['blackout', 'truth', 'double', 'silence'];
  const possibleEvents = allEvents.filter((e) => e !== previousEvent);

  // Pick one randomly.
  const idx = Math.floor(rng() * possibleEvents.length);
  return possibleEvents[idx]!; // eslint-disable-line @typescript-eslint/no-non-null-assertion
}
