import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import type { GameState, Role } from '../../src/game/types.js';
import { assignRoles, banish, winner, isDawn } from '../../src/game/rules.js';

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
 * Arbitrary for generating a 5-player game state.
 */
const fivePlayerStateArb = fc.integer({ min: 1, max: 1000000 }).map((seed) => {
  const rng = seededRandom(seed);
  const result = assignRoles(5, rng);
  if (!result.ok) {
    throw new Error('Failed to assign roles');
  }
  return result.state;
});

describe('R30: Dawn rule', () => {
  it('Property 1: With 5 players, after the second vote with a Possessed still in, winner returns possessed', () => {
    fc.assert(
      fc.property(fivePlayerStateArb, (initialState) => {
        // Simulate banishing 2 Living players.
        // Find 2 Living players to banish.
        const livingIndices: number[] = [];
        for (let i = 0; i < initialState.playerCount; i += 1) {
          if (initialState.roles[i] === 'Living') {
            livingIndices.push(i);
          }
        }

        // If we don't have 2 Living players, skip this test case.
        if (livingIndices.length < 2) {
          return true;
        }

        // Banish the first two Living players.
        let state = initialState;
        const result1 = banish(state, livingIndices[0]!);
        if (!result1.ok) {
          return true;
        }
        state = result1.state;

        const result2 = banish(state, livingIndices[1]!);
        if (!result2.ok) {
          return true;
        }
        state = result2.state;

        // Now we have done 2 votes and the Possessed is still in.
        // Check winner with voteCount = 2.
        const w = winner(state, 2);

        // Should return 'possessed' due to dawn.
        return w === 'possessed';
      }),
      { numRuns: 300 }
    );
  });

  it('Property 2: When dawn happens, isDawn returns true', () => {
    fc.assert(
      fc.property(fivePlayerStateArb, (initialState) => {
        // Simulate banishing 2 Living players.
        const livingIndices: number[] = [];
        for (let i = 0; i < initialState.playerCount; i += 1) {
          if (initialState.roles[i] === 'Living') {
            livingIndices.push(i);
          }
        }

        if (livingIndices.length < 2) {
          return true;
        }

        let state = initialState;
        const result1 = banish(state, livingIndices[0]!);
        if (!result1.ok) {
          return true;
        }
        state = result1.state;

        const result2 = banish(state, livingIndices[1]!);
        if (!result2.ok) {
          return true;
        }
        state = result2.state;

        // Check isDawn with voteCount = 2.
        return isDawn(state, 2) === true;
      }),
      { numRuns: 300 }
    );
  });

  it('Property 3: Dawn does not happen before the second vote, or if no Possessed remain', () => {
    fc.assert(
      fc.property(fivePlayerStateArb, (initialState) => {
        // Test with 0 votes: isDawn should be false.
        if (isDawn(initialState, 0)) {
          return false;
        }

        // Test with 1 vote: isDawn should be false.
        if (isDawn(initialState, 1)) {
          return false;
        }

        // Test after banishing all Possessed.
        const possessedIndices: number[] = [];
        for (let i = 0; i < initialState.playerCount; i += 1) {
          if (initialState.roles[i] === 'Possessed') {
            possessedIndices.push(i);
          }
        }

        let state = initialState;
        for (const idx of possessedIndices) {
          const result = banish(state, idx);
          if (!result.ok) {
            return true;
          }
          state = result.state;
        }

        // Now no Possessed remain, so isDawn should be false even with 2+ votes.
        if (isDawn(state, 2)) {
          return false;
        }
        if (isDawn(state, 10)) {
          return false;
        }

        return true;
      }),
      { numRuns: 300 }
    );
  });

  it('Property 4: Calls with one argument behave exactly as before (no dawn rule applied)', () => {
    fc.assert(
      fc.property(fivePlayerStateArb, (initialState) => {
        // Simulate banishing 2 Living players.
        const livingIndices: number[] = [];
        for (let i = 0; i < initialState.playerCount; i += 1) {
          if (initialState.roles[i] === 'Living') {
            livingIndices.push(i);
          }
        }

        if (livingIndices.length < 2) {
          return true;
        }

        let state = initialState;
        const result1 = banish(state, livingIndices[0]!);
        if (!result1.ok) {
          return true;
        }
        state = result1.state;

        const result2 = banish(state, livingIndices[1]!);
        if (!result2.ok) {
          return true;
        }
        state = result2.state;

        // Count living Possessed and Living.
        let possessedCount = 0;
        let livingCount = 0;
        for (let i = 0; i < state.playerCount; i += 1) {
          if (!state.banished.has(i)) {
            if (state.roles[i] === 'Possessed') {
              possessedCount += 1;
            } else {
              livingCount += 1;
            }
          }
        }

        // Call winner with one argument (no dawn rule).
        const w = winner(state);

        // Check the result matches the old rules.
        if (possessedCount === 0) {
          return w === 'living';
        } else if (possessedCount >= livingCount) {
          return w === 'possessed';
        } else {
          return w === null;
        }
      }),
      { numRuns: 300 }
    );
  });

  it('Property 5: Dawn does not happen with 6-8 players', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 6, max: 8 }),
        fc.integer({ min: 1, max: 1000000 }),
        (playerCount, seed) => {
          const rng = seededRandom(seed);
          const result = assignRoles(playerCount, rng);
          if (!result.ok) {
            return true;
          }

          let state = result.state;

          // Banish some Living players to simulate votes.
          const livingIndices: number[] = [];
          for (let i = 0; i < state.playerCount; i += 1) {
            if (state.roles[i] === 'Living') {
              livingIndices.push(i);
            }
          }

          // Banish up to 2 Living players.
          for (let i = 0; i < Math.min(2, livingIndices.length); i += 1) {
            const banishResult = banish(state, livingIndices[i]!);
            if (!banishResult.ok) {
              return true;
            }
            state = banishResult.state;
          }

          // isDawn should always be false for 6-8 players.
          if (isDawn(state, 2)) {
            return false;
          }

          // winner(state, 2) should not return 'possessed' due to dawn.
          // It should follow the >= rule or return null.
          const w = winner(state, 2);

          // Count living players.
          let possessedCount = 0;
          let livingCount = 0;
          for (let i = 0; i < state.playerCount; i += 1) {
            if (!state.banished.has(i)) {
              if (state.roles[i] === 'Possessed') {
                possessedCount += 1;
              } else {
                livingCount += 1;
              }
            }
          }

          // Check winner follows the standard rules.
          if (possessedCount === 0) {
            return w === 'living';
          } else if (possessedCount >= livingCount) {
            return w === 'possessed';
          } else {
            return w === null;
          }
        }
      ),
      { numRuns: 300 }
    );
  });
});
