import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { Bots } from '../../src/game/bots.js';
import { seededRNG } from '../../src/game/rng.js';
import type { Role } from '../../src/game/types.js';

describe('Bots property tests', () => {
  it('accusations from same speaker about same target counted once per round', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_000_000 }), (seed) => {
        const rng = seededRNG(seed);
        const roles: Role[] = ['Living', 'Possessed', 'Living', 'Living', 'Living'];
        const bots = [1, 2, 3, 4];
        const ai = new Bots(roles, bots, rng);

        // Bot 1 accuses bot 2 three times in one round.
        ai.hear(1, { kind: 'accuse', target: 2 });
        const suspicionAfterFirst = ai.heat(2);

        ai.hear(1, { kind: 'accuse', target: 2 });
        const suspicionAfterSecond = ai.heat(2);

        ai.hear(1, { kind: 'accuse', target: 2 });
        const suspicionAfterThird = ai.heat(2);

        // Suspicion should not increase after the first accusation.
        if (suspicionAfterSecond !== suspicionAfterFirst) return false;
        if (suspicionAfterThird !== suspicionAfterFirst) return false;

        // Start a new round.
        ai.newRound();

        // Same accusation now counts again.
        ai.hear(1, { kind: 'accuse', target: 2 });
        const suspicionAfterNewRound = ai.heat(2);

        // Suspicion should increase.
        return suspicionAfterNewRound > suspicionAfterThird;
      }),
      { numRuns: 300 }
    );
  });

  it('a bot never votes for itself', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1_000_000 }), (seed) => {
        const rng = seededRNG(seed);
        const roles: Role[] = ['Living', 'Possessed', 'Living', 'Living', 'Living'];
        const bots = [1, 2, 3, 4];
        const ai = new Bots(roles, bots, rng);

        const alive = new Set([0, 1, 2, 3, 4]);

        for (const bot of bots) {
          const vote = ai.vote(bot, alive);
          if (vote === bot) return false;
        }

        return true;
      }),
      { numRuns: 300 }
    );
  });

  it('cursed(seats, weight) raises suspicion of those seats', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.float({ min: Math.fround(0.1), max: Math.fround(2.0), noNaN: true }),
        (seed, weight) => {
          const rng = seededRNG(seed);
          const roles: Role[] = ['Living', 'Possessed', 'Living', 'Living', 'Living'];
          const bots = [1, 2, 3, 4];
          const ai = new Bots(roles, bots, rng);

          const cursedSeats = [2, 3];
          const beforeHeat2 = ai.heat(2);
          const beforeHeat3 = ai.heat(3);

          ai.cursed(cursedSeats, weight);

          const afterHeat2 = ai.heat(2);
          const afterHeat3 = ai.heat(3);

          // Suspicion should increase for cursed seats.
          return afterHeat2 > beforeHeat2 && afterHeat3 > beforeHeat3;
        }
      ),
      { numRuns: 300 }
    );
  });
});
