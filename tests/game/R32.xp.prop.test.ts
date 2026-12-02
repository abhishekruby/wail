import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import type { GameResult } from '../../src/game/types.js';
import { scoreGame, levelFor } from '../../src/game/progress.js';

/**
 * Arbitrary for generating GameResult objects.
 */
const gameResultArb = fc.record({
  won: fc.boolean(),
  challengesWon: fc.integer({ min: 0, max: 10 }),
  votesCorrect: fc.integer({ min: 0, max: 10 }),
});

describe('R32: XP and levels', () => {
  it('Property 1: Formula is exact (for a known result, the XP matches the formula)', () => {
    fc.assert(
      fc.property(gameResultArb, (result) => {
        const xp = scoreGame(result);
        const expected =
          50 + (result.won ? 120 : 0) + 40 * result.challengesWon + 60 * result.votesCorrect;
        return xp === expected;
      }),
      { numRuns: 300 }
    );
  });

  it('Property 2: Level never goes down as XP grows (for XP1 < XP2, levelFor(XP1) <= levelFor(XP2))', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10000 }),
        fc.integer({ min: 0, max: 10000 }),
        (xp1, xp2) => {
          if (xp1 === xp2) {
            return levelFor(xp1) === levelFor(xp2);
          }

          const lower = Math.min(xp1, xp2);
          const higher = Math.max(xp1, xp2);

          return levelFor(lower) <= levelFor(higher);
        }
      ),
      { numRuns: 300 }
    );
  });

  it('Property 3: Level boundaries are correct', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10000 }), (xp) => {
        const level = levelFor(xp);
        const expected = Math.floor(xp / 300) + 1;
        return level === expected;
      }),
      { numRuns: 300 }
    );
  });

  it('Property 3 (specific cases): Level boundaries are correct at known values', () => {
    // Test specific boundary cases mentioned in the requirements.
    const cases: Array<[number, number]> = [
      [0, 1],
      [299, 1],
      [300, 2],
      [599, 2],
      [600, 3],
      [899, 3],
      [900, 4],
    ];

    for (const [xp, expectedLevel] of cases) {
      const level = levelFor(xp);
      if (level !== expectedLevel) {
        return false;
      }
    }

    return true;
  });
});
