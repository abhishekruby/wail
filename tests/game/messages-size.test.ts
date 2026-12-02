/**
 * Message size test: verify that clue messages fit within frame limits.
 * Uses real GhostSession and PlayerSession to build actual messages.
 */

import { describe, it } from 'vitest';
import { GhostSession, PlayerSession } from '../../src/game/session.js';

/**
 * Seeded random number generator (mulberry32).
 */
function seededRandom(seed: number): () => number {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Message size tests', () => {
  it('clue message for 8 players fits in 240 bytes (2 frames)', async () => {
    const rng = seededRandom(42);
    const ghost = await GhostSession.create(rng);

    // Add 8 players
    const players: PlayerSession[] = [];
    for (let i = 0; i < 8; i++) {
      const player = new PlayerSession();
      const { joinPayload } = await player.makeJoin();
      const addResult = await ghost.addJoin(joinPayload);
      if (!addResult.ok) {
        throw new Error(`failed to add player ${i}: ${addResult.error}`);
      }
      players.push(player);
    }

    // Build roles
    const rolesResult = await ghost.buildRoles();
    if (!rolesResult.ok) {
      throw new Error(`buildRoles failed: ${rolesResult.error}`);
    }

    // Build normal clue message (no event)
    const cluePayload = await ghost.buildClue(1, null);

    if (cluePayload.length > 240) {
      throw new Error(
        `clue message for 8 players exceeds 240 bytes: ${cluePayload.length} bytes (target: <= 240)`
      );
    }

    console.log(`✓ 8 players, normal clue: ${cluePayload.length} bytes (target: <= 240)`);
  });

  it('clue message for 8 players with double event fits in 240 bytes', async () => {
    const rng = seededRandom(43);
    const ghost = await GhostSession.create(rng);

    // Add 8 players
    const players: PlayerSession[] = [];
    for (let i = 0; i < 8; i++) {
      const player = new PlayerSession();
      const { joinPayload } = await player.makeJoin();
      const addResult = await ghost.addJoin(joinPayload);
      if (!addResult.ok) {
        throw new Error(`failed to add player ${i}: ${addResult.error}`);
      }
      players.push(player);
    }

    // Build roles
    const rolesResult = await ghost.buildRoles();
    if (!rolesResult.ok) {
      throw new Error(`buildRoles failed: ${rolesResult.error}`);
    }

    // Build clue message with double event
    const cluePayload = await ghost.buildClue(1, 'double');

    if (cluePayload.length > 240) {
      throw new Error(
        `clue message (double) for 8 players exceeds 240 bytes: ${cluePayload.length} bytes (target: <= 240)`
      );
    }

    console.log(`✓ 8 players, double clue: ${cluePayload.length} bytes (target: <= 240)`);
  });

  it('clue message for 5 players fits in 160 bytes (1.5 frames)', async () => {
    const rng = seededRandom(44);
    const ghost = await GhostSession.create(rng);

    // Add 5 players
    const players: PlayerSession[] = [];
    for (let i = 0; i < 5; i++) {
      const player = new PlayerSession();
      const { joinPayload } = await player.makeJoin();
      const addResult = await ghost.addJoin(joinPayload);
      if (!addResult.ok) {
        throw new Error(`failed to add player ${i}: ${addResult.error}`);
      }
      players.push(player);
    }

    // Build roles
    const rolesResult = await ghost.buildRoles();
    if (!rolesResult.ok) {
      throw new Error(`buildRoles failed: ${rolesResult.error}`);
    }

    // Build normal clue message (no event)
    const cluePayload = await ghost.buildClue(1, null);

    if (cluePayload.length > 160) {
      throw new Error(
        `clue message for 5 players exceeds 160 bytes: ${cluePayload.length} bytes (target: <= 160)`
      );
    }

    console.log(`✓ 5 players, normal clue: ${cluePayload.length} bytes (target: <= 160)`);
  });

  it('roles message for 8 players fits in 360 bytes (3 frames)', async () => {
    const rng = seededRandom(45);
    const ghost = await GhostSession.create(rng);

    // Add 8 players
    const players: PlayerSession[] = [];
    for (let i = 0; i < 8; i++) {
      const player = new PlayerSession();
      const { joinPayload } = await player.makeJoin();
      const addResult = await ghost.addJoin(joinPayload);
      if (!addResult.ok) {
        throw new Error(`failed to add player ${i}: ${addResult.error}`);
      }
      players.push(player);
    }

    // Build roles
    const rolesResult = await ghost.buildRoles();
    if (!rolesResult.ok) {
      throw new Error(`buildRoles failed: ${rolesResult.error}`);
    }

    // Roles message for 8 players is ~249 bytes; fits in 3 frames (360 bytes).
    // Roles are sent once per game, so the extra frame is acceptable.
    if (rolesResult.payload.length > 360) {
      throw new Error(
        `roles message for 8 players exceeds 360 bytes: ${rolesResult.payload.length} bytes (target: <= 360)`
      );
    }

    console.log(`✓ 8 players, roles: ${rolesResult.payload.length} bytes (target: <= 360)`);
  });

  it('join message fits in 120 bytes (1 frame)', async () => {
    const player = new PlayerSession();
    const { joinPayload } = await player.makeJoin();

    if (joinPayload.length > 120) {
      throw new Error(
        `join message exceeds 120 bytes: ${joinPayload.length} bytes (target: <= 120)`
      );
    }

    console.log(`✓ join: ${joinPayload.length} bytes (target: <= 120)`);
  });
});
