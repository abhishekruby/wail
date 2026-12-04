import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import {
  generateSong,
  checkSong,
  generateKnocks,
  checkKnocks,
  generateWisps,
  checkWisps,
  pickRitual,
  CHALLENGES,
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

  it('wisps challenge: wins if pale >= target and no red tapped', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_000_000 }), (seed) => {
        const rng = seededRNG(seed);
        const data = generateWisps(1, rng);

        // Exact pale count with no red wins
        const winExact = checkWisps(data.pale, 0, data);
        if (!winExact) return false;

        // More pale than target with no red wins
        const winMore = checkWisps(data.pale + 1, 0, data);
        if (!winMore) return false;

        // Fewer pale than target loses
        const loseFewer = checkWisps(data.pale - 1, 0, data);
        if (loseFewer) return false;

        // Any red tapped loses
        const loseRed = checkWisps(data.pale, 1, data);
        if (loseRed) return false;

        return true;
      }),
      { numRuns: 300 }
    );
  });

  it('pickRitual avoids both entries in lastTwo when 3+ remain (Part F, R44.2, R44.3: rotation)', () => {
    // R44.3: rotation is riddle, sequence, spell, flame, lying, knocks (wisps, song, and sigil excluded)
    const rotation = ['riddle', 'sequence', 'spell', 'flame', 'lying', 'knocks'] as const;
    
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.integer({ min: 0, max: rotation.length - 1 }),
        fc.integer({ min: 0, max: rotation.length - 1 }),
        (seed, idx1, idx2) => {
          const rng = seededRNG(seed);
          const ritual1 = rotation[idx1]!;
          const ritual2 = rotation[idx2]!;
          const lastTwo = [ritual1, ritual2];
          
          const picked = pickRitual(1, lastTwo, rng);

          // If 3+ rituals remain after excluding both, picked should not match either
          if (rotation.length >= 3) {
            if (picked === ritual1 || picked === ritual2) return false;
          }

          // Picked must be in the rotation array
          if (!rotation.includes(picked as any)) return false;

          return true;
        }
      ),
      { numRuns: 300 }
    );
  });
});
