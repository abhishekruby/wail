/**
 * M3: Tamper detection property test.
 * Any bit flip in a sealed box causes decryption to fail.
 */

import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { GhostSession, PlayerSession } from '../../src/game/session.js';
import { decodeRoles } from '../../src/game/messages.js';
import { exportPublicKey, fingerprint, deriveSharedKey, importPublicKey, open, ivFor } from '../../src/pipeline/keyx.js';

// Seeded RNG for deterministic tests
function mulberry32(seed: number): () => number {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('M3: tamper detection', () => {
  it('a flipped bit in a sealed box causes open to fail', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 1000000 }),
        fc.integer({ min: 4, max: 8 }), // player count (4-8)
        fc.integer({ min: 0, max: 1000 }), // bit position will be modulo sealed box length * 8
        async (seed, playerCount, bitOffset) => {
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

          // Pick a random player to tamper with
          const targetIndex = seed % playerCount;
          const targetPlayer = players[targetIndex]!;

          // Build roles message
          const buildResult = await ghost.buildRoles();
          if (!buildResult.ok) {
            throw new Error(`buildRoles failed: ${buildResult.error}`);
          }
          const rolesPayload = buildResult.payload;

          // Decode to get the sealed box
          const decoded = decodeRoles(rolesPayload);
          if (!decoded.ok) {
            throw new Error(`decodeRoles failed: ${decoded.error}`);
          }

          const { gameId, ghostPublicKey, players: playerBoxes } = decoded.message;
          if (playerBoxes.length !== playerCount) {
            throw new Error(`expected ${playerCount} players, got ${playerBoxes.length}`);
          }

          const sealedRole = playerBoxes[targetIndex]!.sealedRole;

          // Flip a random bit
          const bitPosition = bitOffset % (sealedRole.length * 8);
          const byteIndex = Math.floor(bitPosition / 8);
          const bitIndex = bitPosition % 8;

          const tamperedBox = new Uint8Array(sealedRole);
          tamperedBox[byteIndex] = tamperedBox[byteIndex]! ^ (1 << bitIndex);

          // Try to open the tampered box with the correct key
          // We need to get the player's key pair and derive the shared key
          const playerPublicKey = await exportPublicKey((targetPlayer as any).keyPair);
          const playerFingerprint = await fingerprint(playerPublicKey);

          // Import ghost public key
          const ghostKeyResult = await importPublicKey(ghostPublicKey);
          if (!ghostKeyResult.ok) {
            throw new Error(`importPublicKey failed: ${ghostKeyResult.error}`);
          }

          // Derive shared key
          const sharedKey = await deriveSharedKey(
            (targetPlayer as any).keyPair.privateKey,
            ghostKeyResult.publicKey,
            gameId
          );

          // Try to open tampered box
          const iv = await ivFor('roles', 0, targetIndex);
          const openResult = await open(sharedKey, iv, tamperedBox);

          // Should fail
          return !openResult.ok && openResult.error === 'wrong-key';
        }
      ),
      { numRuns: 50 }
    );
  });

  it('the original sealed box opens successfully', async () => {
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

          // Build roles message
          const buildResult = await ghost.buildRoles();
          if (!buildResult.ok) {
            throw new Error(`buildRoles failed: ${buildResult.error}`);
          }
          const rolesPayload = buildResult.payload;

          // Every player reads roles (should succeed)
          for (let i = 0; i < players.length; i++) {
            const readResult = await players[i]!.readRoles(rolesPayload);
            if (!readResult.ok) {
              throw new Error(`readRoles failed for player ${i}: ${readResult.error}`);
            }
            if (readResult.role !== 'Living' && readResult.role !== 'Possessed') {
              throw new Error(`invalid role for player ${i}: ${readResult.role}`);
            }
          }

          return true;
        }
      ),
      { numRuns: 50 }
    );
  });
});
