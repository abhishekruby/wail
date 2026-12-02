import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import type { Event } from '../../src/game/types.js';
import { pickEvent } from '../../src/game/events.js';

/**
 * Seeded RNG for deterministic testing.
 * Uses mulberry32 algorithm.
 */
function seededRandom(seed: number): () => number {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Arbitrary for Event | null.
 */
const eventOrNullArb = fc.oneof(
  fc.constant(null),
  fc.constantFrom<Event>('blackout', 'truth', 'double', 'silence')
);

describe('R31: Events', () => {
  it('Property 1: None in round 1 (always returns null when round === 1)', () => {
    fc.assert(
      fc.property(eventOrNullArb, fc.integer({ min: 1, max: 1000000 }), (previousEvent, seed) => {
        const rng = seededRandom(seed);
        const event = pickEvent(1, previousEvent, rng);
        return event === null;
      }),
      { numRuns: 300 }
    );
  });

  it('Property 2: At most one per round (always returns Event | null, never an array)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        eventOrNullArb,
        fc.integer({ min: 1, max: 1000000 }),
        (round, previousEvent, seed) => {
          const rng = seededRandom(seed);
          const event = pickEvent(round, previousEvent, rng);

          // Check that the result is either null or one of the valid events.
          if (event === null) {
            return true;
          }

          // Check it's a valid event.
          return (
            event === 'blackout' ||
            event === 'truth' ||
            event === 'double' ||
            event === 'silence'
          );
        }
      ),
      { numRuns: 300 }
    );
  });

  it('Property 3: Never the same as previous (if previousEvent is not null, the returned event must be different or null)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 10 }),
        fc.constantFrom<Event>('blackout', 'truth', 'double', 'silence'),
        fc.integer({ min: 1, max: 1000000 }),
        (round, previousEvent, seed) => {
          const rng = seededRandom(seed);
          const event = pickEvent(round, previousEvent, rng);

          // If an event was returned, it must be different from previousEvent.
          if (event !== null && event === previousEvent) {
            return false;
          }

          return true;
        }
      ),
      { numRuns: 300 }
    );
  });

  it('Property 4: All returned events are valid', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        eventOrNullArb,
        fc.integer({ min: 1, max: 1000000 }),
        (round, previousEvent, seed) => {
          const rng = seededRandom(seed);
          const event = pickEvent(round, previousEvent, rng);

          // Check that the result is null or a valid event.
          return (
            event === null ||
            event === 'blackout' ||
            event === 'truth' ||
            event === 'double' ||
            event === 'silence'
          );
        }
      ),
      { numRuns: 300 }
    );
  });
});
