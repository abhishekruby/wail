import { describe, it, expect } from 'vitest';
import { Bots } from '../../src/game/bots.js';
import type { Role, HushClue } from '../../src/game/types.js';

/**
 * Seeded RNG for deterministic testing.
 */
function seededRandom(seed: number): () => number {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('R44.4: Bot reasoning for 2-seat one-of clues', () => {
  it('Bot with 2-seat one-of [2, 3] votes for 2 or 3 in at least 80% of runs', () => {
    // Test over 50 different seeds that a bot with a 2-seat one-of clue [2, 3]
    // votes for seat 2 or 3 at least 80% of the time.
    const roles: Role[] = ['Living', 'Living', 'Living', 'Living', 'Living'];
    const bots = [1, 2, 3, 4];
    const alive = new Set([0, 1, 2, 3, 4]);
    const clue: HushClue = { kind: 'one-of', ids: [2, 3] };

    let correctVotes = 0;
    const trials = 50;

    for (let seed = 0; seed < trials; seed++) {
      const rng = seededRandom(seed);
      const botAI = new Bots(roles, bots, rng);
      botAI.readClue(1, clue);

      const vote = botAI.vote(1, alive);
      if (vote === 2 || vote === 3) {
        correctVotes++;
      }
    }

    const successRate = correctVotes / trials;
    expect(successRate).toBeGreaterThanOrEqual(0.8); // At least 80%
  });

  it('Bot with 3-seat one-of [2, 3, 4] votes for 2, 3, or 4 in at least 60% of runs', () => {
    // Test over 50 different seeds that a bot with a 3-seat one-of clue [2, 3, 4]
    // votes for one of [2, 3, 4] at least 60% of the time.
    const roles: Role[] = ['Living', 'Living', 'Living', 'Living', 'Living'];
    const bots = [1, 2, 3, 4];
    const alive = new Set([0, 1, 2, 3, 4]);
    const clue: HushClue = { kind: 'one-of', ids: [2, 3, 4] };

    let correctVotes = 0;
    const trials = 50;

    for (let seed = 0; seed < trials; seed++) {
      const rng = seededRandom(seed);
      const botAI = new Bots(roles, bots, rng);
      botAI.readClue(1, clue);

      const vote = botAI.vote(1, alive);
      if (vote === 2 || vote === 3 || vote === 4) {
        correctVotes++;
      }
    }

    const successRate = correctVotes / trials;
    expect(successRate).toBeGreaterThanOrEqual(0.6); // At least 60%
  });

  it('2-seat one-of makes both seats top suspects (higher weight than 3-seat)', () => {
    // Compare voting patterns: bot 1 with 2-seat one-of [2, 3] should vote for 2 or 3
    // more often than bot 2 with 3-seat one-of [2, 3, 4] votes for any single seat.
    const roles: Role[] = ['Living', 'Living', 'Living', 'Living', 'Living'];
    const bots = [1, 2, 3, 4];
    const alive = new Set([0, 1, 2, 3, 4]);
    const clue2seat: HushClue = { kind: 'one-of', ids: [2, 3] };
    const clue3seat: HushClue = { kind: 'one-of', ids: [2, 3, 4] };

    let votes2seat = 0;
    let votes3seat = 0;
    const trials = 50;

    for (let seed = 0; seed < trials; seed++) {
      const rng1 = seededRandom(seed);
      const botAI1 = new Bots(roles, bots, rng1);
      botAI1.readClue(1, clue2seat);
      const vote1 = botAI1.vote(1, alive);
      if (vote1 === 2 || vote1 === 3) {
        votes2seat++;
      }

      const rng2 = seededRandom(seed);
      const botAI2 = new Bots(roles, bots, rng2);
      botAI2.readClue(2, clue3seat);
      const vote2 = botAI2.vote(2, alive);
      if (vote2 === 2 || vote2 === 3 || vote2 === 4) {
        votes3seat++;
      }
    }

    // 2-seat one-of should produce higher success rate than 3-seat one-of
    expect(votes2seat).toBeGreaterThan(votes3seat);
  });
});
