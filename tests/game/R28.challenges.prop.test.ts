import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import {
  generateSong,
  checkSong,
  generateKnocks,
  checkKnocks,
  generateCatch,
  checkCatch,
} from '../../src/game/challenges.js';
import { seededRNG } from '../../src/game/rng.js';

describe('R28: challenge validation', () => {
  it('song challenge: wins only if input matches exactly', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_000_000 }), (seed) => {
        const rng = seededRNG(seed);
        const data = generateSong(rng);

        // Exact match wins
        const exactMatch = checkSong(data, data.sequence);
        if (!exactMatch) return false;

        // Wrong length loses
        const shortInput = data.sequence.slice(0, 3);
        const shortMatch = checkSong(data, shortInput);
        if (shortMatch) return false;

        // Mismatch at any position loses
        for (let i = 0; i < data.sequence.length; i++) {
          const wrongInput = [...data.sequence];
          wrongInput[i] = (wrongInput[i]! + 1) % 4;
          const wrongMatch = checkSong(data, wrongInput);
          if (wrongMatch) return false;
        }

        return true;
      }),
      { numRuns: 300 }
    );
  });

  it('knocks challenge: wins only if input equals count', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_000_000 }), (seed) => {
        const rng = seededRNG(seed);
        const data = generateKnocks(rng);

        // Exact match wins
        const exactMatch = checkKnocks(data, data.count);
        if (!exactMatch) return false;

        // Off by one loses
        const tooLow = checkKnocks(data, data.count - 1);
        const tooHigh = checkKnocks(data, data.count + 1);
        if (tooLow || tooHigh) return false;

        return true;
      }),
      { numRuns: 300 }
    );
  });

  it('catch challenge: wins if caught >= 3', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_000_000 }), (seed) => {
        const rng = seededRNG(seed);
        const data = generateCatch(rng);

        // Catching 3 or 4 wins
        const win3 = checkCatch(data, 3);
        const win4 = checkCatch(data, 4);
        if (!win3 || !win4) return false;

        // Catching 2 or fewer loses
        const lose2 = checkCatch(data, 2);
        const lose1 = checkCatch(data, 1);
        const lose0 = checkCatch(data, 0);
        if (lose2 || lose1 || lose0) return false;

        return true;
      }),
      { numRuns: 300 }
    );
  });
});
