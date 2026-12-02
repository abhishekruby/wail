/**
 * M4: Curse detection property test.
 * A player who misses a clue can detect it was cursed.
 */

import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { GhostSession, PlayerSession } from '../../src/game/session.js';

// Seeded RNG for deterministic tests
function mulberry32(seed: number): () => number {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('M4: curse detection', () => {
  it('detects a cursed round when a clue was skipped', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 1000000 }),
        fc.integer({ min: 4, max: 8 }), // player count (4-8)
        async (seed, playerCount) => {
          const rng = mulberry32(seed);
          const ghost = await GhostSession.create(rng);

          // Create players
          const players: PlayerSession[] = [];
          for (let i = 0; i < playerCount; i++) {
            const player = new PlayerSession();
            const { joinPayload } = await player.makeJoin();
            players.push(player);

            // Ghost receives join
            const joinResult = await ghost.addJoin(joinPayload);
            if (!joinResult.ok) {
              throw new Error(`addJoin failed: ${joinResult.error}`);
            }
          }

          // Pick a target player to test curse detection
          const targetIndex = seed % playerCount;
          const targetPlayer = players[targetIndex]!;

          // Build roles message
          const buildResult = await ghost.buildRoles();
          if (!buildResult.ok) {
            throw new Error(`buildRoles failed: ${buildResult.error}`);
          }
          const rolesPayload = buildResult.payload;

          // Target player reads roles
          const readResult = await targetPlayer.readRoles(rolesPayload);
          if (!readResult.ok) {
            throw new Error(`readRoles failed: ${readResult.error}`);
          }

          // Build clue messages for rounds 1 and 3, but skip round 2
          const challengeResults = new Map();
          for (let i = 0; i < playerCount; i++) {
            challengeResults.set(i, true);
          }

          // Round 1
          const clue1Payload = await ghost.buildClue(1, null, challengeResults);
          const clue1Result = await targetPlayer.readClue(clue1Payload, true, 1);
          if (!clue1Result.ok) {
            throw new Error(`readClue round 1 failed: ${clue1Result.error}`);
          }

          // Skip round 2 (simulate curse: player never receives or processes this clue)

          // Round 3
          const clue3Payload = await ghost.buildClue(3, null, challengeResults);
          const clue3Result = await targetPlayer.readClue(clue3Payload, true, 3);
          if (!clue3Result.ok) {
            throw new Error(`readClue round 3 failed: ${clue3Result.error}`);
          }

          // Check cursed rounds
          const round1Cursed = targetPlayer.checkCursed(1);
          const round2Cursed = targetPlayer.checkCursed(2);
          const round3Cursed = targetPlayer.checkCursed(3);

          // Round 2 should be detected as cursed
          // Rounds 1 and 3 should not be cursed
          return !round1Cursed && round2Cursed && !round3Cursed;
        }
      ),
      { numRuns: 50 }
    );
  });

  it('does not detect curse when all clues are received', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 1000000 }),
        fc.integer({ min: 4, max: 8 }), // player count (4-8)
        async (seed, playerCount) => {
          const rng = mulberry32(seed);
          const ghost = await GhostSession.create(rng);

          // Create players
          const players: PlayerSession[] = [];
          for (let i = 0; i < playerCount; i++) {
            const player = new PlayerSession();
            const { joinPayload } = await player.makeJoin();
            players.push(player);

            // Ghost receives join
            const joinResult = await ghost.addJoin(joinPayload);
            if (!joinResult.ok) {
              throw new Error(`addJoin failed: ${joinResult.error}`);
            }
          }

          // Pick a target player to test curse detection
          const targetIndex = seed % playerCount;
          const targetPlayer = players[targetIndex]!;

          // Build roles message
          const buildResult = await ghost.buildRoles();
          if (!buildResult.ok) {
            throw new Error(`buildRoles failed: ${buildResult.error}`);
          }
          const rolesPayload = buildResult.payload;

          // Target player reads roles
          const readResult = await targetPlayer.readRoles(rolesPayload);
          if (!readResult.ok) {
            throw new Error(`readRoles failed: ${readResult.error}`);
          }

          // Build clue messages for rounds 1, 2, 3
          const challengeResults = new Map();
          for (let i = 0; i < playerCount; i++) {
            challengeResults.set(i, true);
          }

          for (let round = 1; round <= 3; round++) {
            const cluePayload = await ghost.buildClue(round, null, challengeResults);
            const clueResult = await targetPlayer.readClue(cluePayload, true, round);
            if (!clueResult.ok) {
              throw new Error(`readClue round ${round} failed: ${clueResult.error}`);
            }
          }

          // Check cursed rounds - none should be cursed
          const round1Cursed = targetPlayer.checkCursed(1);
          const round2Cursed = targetPlayer.checkCursed(2);
          const round3Cursed = targetPlayer.checkCursed(3);

          return !round1Cursed && !round2Cursed && !round3Cursed;
        }
      ),
      { numRuns: 50 }
    );
  });

  it('checkCursed is idempotent', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 1000000 }),
        fc.integer({ min: 4, max: 8 }), // player count (4-8)
        async (seed, playerCount) => {
          const rng = mulberry32(seed);
          const ghost = await GhostSession.create(rng);

          // Create players
          const players: PlayerSession[] = [];
          for (let i = 0; i < playerCount; i++) {
            const player = new PlayerSession();
            const { joinPayload } = await player.makeJoin();
            players.push(player);

            // Ghost receives join
            const joinResult = await ghost.addJoin(joinPayload);
            if (!joinResult.ok) {
              throw new Error(`addJoin failed: ${joinResult.error}`);
            }
          }

          // Pick a target player to test curse detection
          const targetIndex = seed % playerCount;
          const targetPlayer = players[targetIndex]!;

          // Build roles message
          const buildResult = await ghost.buildRoles();
          if (!buildResult.ok) {
            throw new Error(`buildRoles failed: ${buildResult.error}`);
          }
          const rolesPayload = buildResult.payload;

          // Target player reads roles
          const readResult = await targetPlayer.readRoles(rolesPayload);
          if (!readResult.ok) {
            throw new Error(`readRoles failed: ${readResult.error}`);
          }

          // Build clue messages for rounds 1 and 3, skip round 2
          const challengeResults = new Map();
          for (let i = 0; i < playerCount; i++) {
            challengeResults.set(i, true);
          }

          const clue1Payload = await ghost.buildClue(1, null, challengeResults);
          await targetPlayer.readClue(clue1Payload, true, 1);

          const clue3Payload = await ghost.buildClue(3, null, challengeResults);
          await targetPlayer.readClue(clue3Payload, true, 3);

          // Check round 2 multiple times
          const first = targetPlayer.checkCursed(2);
          const second = targetPlayer.checkCursed(2);
          const third = targetPlayer.checkCursed(2);

          // All should return true and be consistent
          return first && second && third;
        }
      ),
      { numRuns: 50 }
    );
  });
});
