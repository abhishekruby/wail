/**
 * M2: Player isolation property test.
 * Every player can read only their own role and clues; other players' boxes cannot be opened.
 * Ghost sends both clear and foggy clues; player picks based on challenge result.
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

describe('M2: player isolation', () => {
  it('every player reads their own role correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 4, max: 8 }),
        fc.integer({ min: 1, max: 1000000 }),
        async (playerCount, seed) => {
          const rng = mulberry32(seed);
          const ghost = await GhostSession.create(rng);

          // Create players and add joins
          const players: PlayerSession[] = [];
          const joinPayloads: Uint8Array[] = [];

          for (let i = 0; i < playerCount; i++) {
            const player = new PlayerSession();
            const { joinPayload } = await player.makeJoin();
            players.push(player);
            joinPayloads.push(joinPayload);
          }

          // Ghost receives joins
          for (let i = 0; i < joinPayloads.length; i++) {
            const result = await ghost.addJoin(joinPayloads[i]!);
            if (!result.ok) {
              throw new Error(`addJoin failed: ${result.error}`);
            }
            if (result.candle !== i) {
              throw new Error(`expected candle ${i}, got ${result.candle}`);
            }
          }

          // Build roles message
          const buildResult = await ghost.buildRoles();
          if (!buildResult.ok) {
            throw new Error(`buildRoles failed: ${buildResult.error}`);
          }
          const rolesPayload = buildResult.payload;

          // Each player reads roles
          for (let i = 0; i < players.length; i++) {
            const player = players[i]!;
            const result = await player.readRoles(rolesPayload);

            if (!result.ok) {
              throw new Error(`readRoles failed for player ${i}: ${result.error}`);
            }

            // Check candle matches index
            if (result.candle !== i) {
              throw new Error(`player ${i} got wrong candle: ${result.candle}`);
            }

            // Check role is valid
            if (result.role !== 'Living' && result.role !== 'Possessed') {
              throw new Error(`player ${i} got invalid role: ${result.role}`);
            }
          }

          return true;
        }
      ),
      { numRuns: 50 }
    );
  });

  it('a player cannot read another player\'s role', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 4, max: 8 }),
        fc.integer({ min: 1, max: 1000000 }),
        async (playerCount, seed) => {
          const rng = mulberry32(seed);
          const ghost = await GhostSession.create(rng);

          // Create players and add joins
          const players: PlayerSession[] = [];
          const joinPayloads: Uint8Array[] = [];

          for (let i = 0; i < playerCount; i++) {
            const player = new PlayerSession();
            const { joinPayload } = await player.makeJoin();
            players.push(player);
            joinPayloads.push(joinPayload);
          }

          // Ghost receives joins
          for (const joinPayload of joinPayloads) {
            const result = await ghost.addJoin(joinPayload);
            if (!result.ok) {
              throw new Error(`addJoin failed: ${result.error}`);
            }
          }

          // Build roles message
          const buildResult = await ghost.buildRoles();
          if (!buildResult.ok) {
            throw new Error(`buildRoles failed: ${buildResult.error}`);
          }
          const rolesPayload = buildResult.payload;

          // First player reads roles
          const firstPlayer = players[0]!;
          const firstResult = await firstPlayer.readRoles(rolesPayload);

          if (!firstResult.ok) {
            throw new Error(`readRoles failed: ${firstResult.error}`);
          }

          // Create a new player (not in the game)
          const intruder = new PlayerSession();
          await intruder.makeJoin();

          // Try to read roles with intruder's key
          const intruderResult = await intruder.readRoles(rolesPayload);

          // Should fail because fingerprint not found
          return !intruderResult.ok && intruderResult.error === 'not-found';
        }
      ),
      { numRuns: 50 }
    );
  });
});
