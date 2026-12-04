import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { GameState, Role } from '../../src/game/types.js';
import { makeClues, isClueTrue } from '../../src/game/clues.js';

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
 * Arbitrary for generating a GameState with known roles and banished players.
 */
const gameStateArb = fc
  .record({
    playerCount: fc.integer({ min: 4, max: 8 }),
    seed: fc.integer({ min: 1, max: 1000000 }),
    banishCount: fc.integer({ min: 0, max: 3 }),
  })
  .chain(({ playerCount, seed, banishCount }) => {
    const rng = seededRandom(seed);

    // Generate roles: 1 Possessed for 4-5 players, 2 for 6-8.
    const possessedCount = playerCount <= 5 ? 1 : 2;
    const roles: Role[] = [];
    for (let i = 0; i < possessedCount; i += 1) {
      roles.push('Possessed');
    }
    for (let i = 0; i < playerCount - possessedCount; i += 1) {
      roles.push('Living');
    }

    // Fisher-Yates shuffle.
    for (let i = roles.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const temp = roles[i]!;
      roles[i] = roles[j]!;
      roles[j] = temp;
    }

    // Randomly banish some players, but keep at least 3 alive.
    const maxBanish = Math.min(banishCount, playerCount - 3);
    const banished = new Set<number>();
    while (banished.size < maxBanish) {
      const idx = Math.floor(rng() * playerCount);
      banished.add(idx);
    }

    return fc.constant({
      roles: roles as readonly Role[],
      banished: banished as ReadonlySet<number>,
      playerCount,
    });
  });

describe('R44.4: Sharper clear clues (2-seat one-of pointers)', () => {
  it('Property 1: Living receivers get true clear clues', () => {
    fc.assert(
      fc.property(gameStateArb, fc.integer({ min: 1, max: 1000000 }), (state, seed) => {
        const rng = seededRandom(seed);

        // Test for each living player.
        for (let receiver = 0; receiver < state.playerCount; receiver += 1) {
          if (state.banished.has(receiver)) {
            continue;
          }

          if (state.roles[receiver] !== 'Living') {
            continue;
          }

          const { clear } = makeClues(state, receiver, rng);

          // Clear clue must be factually true.
          if (!isClueTrue(clear, state.roles)) {
            return false;
          }
        }

        return true;
      }),
      { numRuns: 300 }
    );
  });

  it('Property 2: Living receivers with 2-seat one-of clear clues contain the Possessed', () => {
    fc.assert(
      fc.property(gameStateArb, fc.integer({ min: 1, max: 1000000 }), (state, seed) => {
        const rng = seededRandom(seed);

        // Test for each living player.
        for (let receiver = 0; receiver < state.playerCount; receiver += 1) {
          if (state.banished.has(receiver)) {
            continue;
          }

          if (state.roles[receiver] !== 'Living') {
            continue;
          }

          const { clear } = makeClues(state, receiver, rng);

          // If the clear clue is a 2-seat one-of, it must contain at least one Possessed.
          if (clear.kind === 'one-of' && clear.ids.length === 2) {
            const hasPossessed = clear.ids.some(
              (id) => state.roles[id] === 'Possessed'
            );
            if (!hasPossessed) {
              return false;
            }

            // Part G defect 2 fix: State the real rule.
            // The other seat is Living whenever any other Living seat is alive (not banished, not receiver).
            // Late-game edge case: when all other Living are banished, the code correctly falls back to
            // a 2-seat one-of of two Possessed (both alive). This is factually true (at least one Possessed
            // is in the clue) and doesn't name the receiver.
            const otherLivingAlive = Array.from({ length: state.playerCount }, (_, i) => i).some(
              (i) => i !== receiver && !state.banished.has(i) && state.roles[i] === 'Living'
            );

            if (otherLivingAlive) {
              // If any other Living is alive, the other seat in the one-of must be Living.
              const otherSeat = clear.ids.find((id) => state.roles[id] !== 'Possessed');
              if (otherSeat === undefined || state.roles[otherSeat] !== 'Living') {
                return false;
              }
            }
            // Otherwise (late game: no other Living alive), the other seat may be Possessed.
            // This is correct: the clue is still true (at least one Possessed) and doesn't name receiver.

            // The receiver must not be named.
            if (clear.ids.includes(receiver)) {
              return false;
            }
          }
          
          // Late-game fallback: if clear clue is not 2-seat one-of, it must be 'human' or (edge case) a true foggy shape.
          // This happens when no 2-seat pointer, no 2-seat one-of with Possessed, and no human clue exists.
          // We already checked in Property 1 that the clear clue is always true for Living receivers.
        }

        return true;
      }),
      { numRuns: 300 }
    );
  });

  it('Property 3: Clear clue distribution (70% 2-seat one-of, 30% human)', () => {
    // Generate 1000 clear clues for Living receivers and check the distribution.
    const counts = { 'one-of-2': 0, human: 0, other: 0 };
    const rng = seededRandom(42);

    for (let i = 0; i < 1000; i += 1) {
      // Create a simple 5-player game state: 1 Possessed, 4 Living.
      const state: GameState = {
        roles: ['Living', 'Possessed', 'Living', 'Living', 'Living'],
        banished: new Set(),
        playerCount: 5,
      };

      const receiver = 0; // Living receiver
      const { clear } = makeClues(state, receiver, rng);

      if (clear.kind === 'one-of' && clear.ids.length === 2) {
        counts['one-of-2'] += 1;
      } else if (clear.kind === 'human') {
        counts.human += 1;
      } else {
        counts.other += 1;
      }
    }

    // Check that the distribution is roughly 70% 2-seat one-of, 30% human.
    // Allow a 10% margin of error (630-770 for 2-seat, 230-370 for human).
    expect(counts['one-of-2']).toBeGreaterThan(630);
    expect(counts['one-of-2']).toBeLessThan(770);
    expect(counts.human).toBeGreaterThan(230);
    expect(counts.human).toBeLessThan(370);
    expect(counts.other).toBe(0); // No other clue types should appear.
  });

  it('Unit test: Example game with Possessed at seat 1', () => {
    // Create a 5-player game: seat 1 is Possessed, others are Living.
    const state: GameState = {
      roles: ['Living', 'Possessed', 'Living', 'Living', 'Living'],
      banished: new Set(),
      playerCount: 5,
    };

    const rng = seededRandom(123);
    const receiver = 0; // Living receiver

    const { clear } = makeClues(state, receiver, rng);

    // The clear clue should be either:
    // 1. A 2-seat one-of containing seat 1 (Possessed) and another Living seat (not 0).
    // 2. A 'human' clue clearing a Living seat (not 0).
    if (clear.kind === 'one-of' && clear.ids.length === 2) {
      expect(clear.ids).toContain(1); // Possessed seat
      expect(clear.ids).not.toContain(0); // Not the receiver
      const otherSeat = clear.ids.find((id) => id !== 1);
      expect(otherSeat).toBeDefined();
      expect(state.roles[otherSeat!]).toBe('Living'); // Other seat is Living
    } else if (clear.kind === 'human') {
      expect(clear.a).not.toBe(0); // Not the receiver
      expect(state.roles[clear.a]).toBe('Living'); // Clears a Living seat
    } else {
      throw new Error(`Unexpected clear clue kind: ${clear.kind}`);
    }

    // The clear clue must be true.
    expect(isClueTrue(clear, state.roles)).toBe(true);
  });
});
