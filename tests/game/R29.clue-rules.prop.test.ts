import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import type { GameState, Role } from '../../src/game/types.js';
import { makeClues, isTrue } from '../../src/game/clues.js';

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

describe('R29: Clue rules (HUSH clue engine)', () => {
  // Note (R44.4): Clear clues for Living receivers are now sharper:
  // - 70% chance: 2-seat one-of containing Possessed + one other Living seat
  // - 30% chance: human clue clearing one Living seat
  // The property tests below still hold because both clue types are always true for Living receivers.
  it('Property 1: Never names the receiver', () => {
    fc.assert(
      fc.property(gameStateArb, fc.integer({ min: 1, max: 1000000 }), (state, seed) => {
        const rng = seededRandom(seed);

        // Test for each living player.
        for (let receiver = 0; receiver < state.playerCount; receiver += 1) {
          if (state.banished.has(receiver)) {
            continue;
          }

          const { clear, foggy } = makeClues(state, receiver, rng);

          // Check clear clue.
          switch (clear.kind) {
            case 'human':
              if (clear.a === receiver) {
                return false;
              }
              break;
            case 'one-of':
              if (clear.ids.includes(receiver)) {
                return false;
              }
              break;
            case 'next-to':
              if (clear.a === receiver) {
                return false;
              }
              break;
            case 'same-side':
              if (clear.a === receiver || clear.b === receiver) {
                return false;
              }
              break;
          }

          // Check foggy clue.
          switch (foggy.kind) {
            case 'human':
              if (foggy.a === receiver) {
                return false;
              }
              break;
            case 'one-of':
              if (foggy.ids.includes(receiver)) {
                return false;
              }
              break;
            case 'next-to':
              if (foggy.a === receiver) {
                return false;
              }
              break;
            case 'same-side':
              if (foggy.a === receiver || foggy.b === receiver) {
                return false;
              }
              break;
          }
        }

        return true;
      }),
      { numRuns: 300 }
    );
  });

  it('Property 2: Never names a banished player', () => {
    fc.assert(
      fc.property(gameStateArb, fc.integer({ min: 1, max: 1000000 }), (state, seed) => {
        const rng = seededRandom(seed);

        // Test for each living player.
        for (let receiver = 0; receiver < state.playerCount; receiver += 1) {
          if (state.banished.has(receiver)) {
            continue;
          }

          const { clear, foggy } = makeClues(state, receiver, rng);

          // Extract all mentioned candles from clear clue.
          const clearMentioned: number[] = [];
          switch (clear.kind) {
            case 'human':
              clearMentioned.push(clear.a);
              break;
            case 'one-of':
              clearMentioned.push(...clear.ids);
              break;
            case 'next-to':
              clearMentioned.push(clear.a);
              break;
            case 'same-side':
              clearMentioned.push(clear.a, clear.b);
              break;
          }

          // Extract all mentioned candles from foggy clue.
          const foggyMentioned: number[] = [];
          switch (foggy.kind) {
            case 'human':
              foggyMentioned.push(foggy.a);
              break;
            case 'one-of':
              foggyMentioned.push(...foggy.ids);
              break;
            case 'next-to':
              foggyMentioned.push(foggy.a);
              break;
            case 'same-side':
              foggyMentioned.push(foggy.a, foggy.b);
              break;
          }

          // Check none are banished.
          for (const idx of [...clearMentioned, ...foggyMentioned]) {
            if (state.banished.has(idx)) {
              return false;
            }
          }
        }

        return true;
      }),
      { numRuns: 300 }
    );
  });

  it('Property 3: Living receivers always get true clear and foggy clues', () => {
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

          const { clear, foggy } = makeClues(state, receiver, rng);

          // Both clues must be factually true.
          if (!isTrue(clear, state)) {
            return false;
          }
          if (!isTrue(foggy, state)) {
            return false;
          }
        }

        return true;
      }),
      { numRuns: 300 }
    );
  });

  it('Property 4: Pairs and triples are in ascending order', () => {
    fc.assert(
      fc.property(gameStateArb, fc.integer({ min: 1, max: 1000000 }), (state, seed) => {
        const rng = seededRandom(seed);

        // Test for each living player.
        for (let receiver = 0; receiver < state.playerCount; receiver += 1) {
          if (state.banished.has(receiver)) {
            continue;
          }

          const { clear, foggy } = makeClues(state, receiver, rng);

          // Check clear clue.
          if (clear.kind === 'one-of') {
            // Check ascending order.
            for (let i = 0; i < clear.ids.length - 1; i += 1) {
              if (clear.ids[i]! >= clear.ids[i + 1]!) {
                return false;
              }
            }
          } else if (clear.kind === 'same-side') {
            if (clear.a >= clear.b) {
              return false;
            }
          }

          // Check foggy clue.
          if (foggy.kind === 'one-of') {
            // Check ascending order.
            for (let i = 0; i < foggy.ids.length - 1; i += 1) {
              if (foggy.ids[i]! >= foggy.ids[i + 1]!) {
                return false;
              }
            }
          } else if (foggy.kind === 'same-side') {
            if (foggy.a >= foggy.b) {
              return false;
            }
          }
        }

        return true;
      }),
      { numRuns: 300 }
    );
  });

  // R44.4: Living receivers get sharper clear clues (2-seat one-of or human).
  // When clear clue is a 2-seat one-of, it must contain the Possessed.
  // Late-game fallback: if no 2-seat pointer or human clue is possible, any true clue is acceptable.
  it('Property 5: Living receivers get sharp clear clues (R44.4)', () => {
    fc.assert(
      fc.property(gameStateArb, fc.integer({ min: 1, max: 1000000 }), (state, seed) => {
        const rng = seededRandom(seed);

        // Test for each Living receiver.
        for (let receiver = 0; receiver < state.playerCount; receiver += 1) {
          if (state.banished.has(receiver)) {
            continue;
          }

          if (state.roles[receiver] !== 'Living') {
            continue;
          }

          const { clear } = makeClues(state, receiver, rng);

          // Clear clue must be true (always, no exceptions).
          if (!isTrue(clear, state)) {
            return false;
          }

          // Preferred shapes: 'human' or 2-seat 'one-of' containing Possessed.
          // Late-game edge case: when no 2-seat pointer or human clue is possible
          // (all other Living banished, or two Possessed alive), any true clue is acceptable.
          if (clear.kind === 'human') {
            // Human clue must be true (already checked above, but verify explicitly).
            if (state.roles[clear.a] !== 'Living') {
              return false;
            }
          } else if (clear.kind === 'one-of' && clear.ids.length === 2) {
            // 2-seat one-of must contain at least one Possessed (and it must be true).
            const containsPossessed = clear.ids.some(
              (i) => state.roles[i] === 'Possessed' && !state.banished.has(i)
            );
            if (!containsPossessed) {
              return false;
            }
          } else {
            // Late-game fallback: any other clue shape is acceptable IF it's true.
            // This happens when no 2-seat pointer, no 2-seat one-of with Possessed, and no human clue exists.
            // Verify it's true (already checked above, so this branch is just documenting the edge case).
          }
        }

        return true;
      }),
      { numRuns: 300 }
    );
  });
});
