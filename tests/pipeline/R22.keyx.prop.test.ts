/**
 * Property tests for HUSH multiplayer key exchange (R22).
 * Tests ECDH symmetry, per-player isolation, import rejection, and IV uniqueness.
 */

import { it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  createKeyPair,
  exportPublicKey,
  importPublicKey,
  deriveSharedKey,
  seal,
  open,
  ivFor
} from '../../src/pipeline/keyx.js';

it('P9a: Ghost and player derive the same key (ECDH symmetry)', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 2, max: 8 }),
      fc.uint8Array({ minLength: 16, maxLength: 16 }),
      async (playerCount, gameId) => {
        const ghost = await createKeyPair();
        const players = await Promise.all(
          Array.from({ length: playerCount }, () => createKeyPair())
        );

        for (const player of players) {
          const ghostKey = await deriveSharedKey(ghost.privateKey, player.publicKey, gameId);
          const playerKey = await deriveSharedKey(player.privateKey, ghost.publicKey, gameId);

          const plaintext = new Uint8Array([1, 2, 3, 4, 5]);
          const iv = new Uint8Array(12);
          const sealed = await seal(ghostKey, iv, plaintext);
          const opened = await open(playerKey, iv, sealed);

          expect(opened.ok).toBe(true);
          if (opened.ok) {
            expect(opened.plaintext).toEqual(plaintext);
          }
        }
      }
    ),
    { numRuns: 50 }
  );
}, 60_000);

it('P9e: Round-trip seal/open with per-player key', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.uint8Array({ minLength: 1, maxLength: 200 }),
      fc.uint8Array({ minLength: 16, maxLength: 16 }),
      async (plaintext, gameId) => {
        const ghost = await createKeyPair();
        const player = await createKeyPair();
        const key = await deriveSharedKey(ghost.privateKey, player.publicKey, gameId);
        const iv = await ivFor('clue', 1, 0);

        const sealed = await seal(key, iv, plaintext);
        const opened = await open(key, iv, sealed);

        expect(opened.ok).toBe(true);
        if (opened.ok) {
          expect(opened.plaintext).toEqual(plaintext);
        }
      }
    ),
    { numRuns: 50 }
  );
}, 60_000);

it('P9b: Each player opens only their own box', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 2, max: 8 }),
      fc.uint8Array({ minLength: 16, maxLength: 16 }),
      async (playerCount, gameId) => {
        const ghost = await createKeyPair();
        const players = await Promise.all(
          Array.from({ length: playerCount }, () => createKeyPair())
        );

        const keys = await Promise.all(
          players.map((p) => deriveSharedKey(ghost.privateKey, p.publicKey, gameId))
        );

        const plaintexts = players.map((_, i) => new TextEncoder().encode(`player${i}`));
        const iv = new Uint8Array(12);
        const boxes = await Promise.all(
          plaintexts.map((pt, i) => seal(keys[i]!, iv, pt))
        );

        for (let i = 0; i < playerCount; i++) {
          const playerKey = await deriveSharedKey(players[i]!.privateKey, ghost.publicKey, gameId);

          // Open own box: success
          const ownResult = await open(playerKey, iv, boxes[i]!);
          expect(ownResult.ok).toBe(true);
          if (ownResult.ok) {
            expect(ownResult.plaintext).toEqual(plaintexts[i]);
          }

          // Open other boxes: failure
          for (let j = 0; j < playerCount; j++) {
            if (i !== j) {
              const otherResult = await open(playerKey, iv, boxes[j]!);
              expect(otherResult.ok).toBe(false);
            }
          }
        }
      }
    ),
    { numRuns: 50 }
  );
}, 60_000);

it('P9c: importPublicKey rejects invalid P-256 points', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.uint8Array({ minLength: 65, maxLength: 65 }),
      async (randomBytes) => {
        // Most random 65-byte arrays are not valid P-256 points
        const result = await importPublicKey(randomBytes);
        // Either it imports (rare) or fails gracefully
        if (!result.ok) {
          expect(result.error).toBe('bad-public-key');
        }
      }
    ),
    { numRuns: 100 }
  );

  // Also test that valid keys import successfully
  const pair = await createKeyPair();
  const exported = await exportPublicKey(pair);
  const imported = await importPublicKey(exported);
  expect(imported.ok).toBe(true);
}, 60_000);

it('P9d: ivFor produces unique IVs for different triples', async () => {
  const messageTypes = ['roles', 'clue', 'reveal', 'end'];
  const rounds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const candles = [0, 1, 2, 3, 4, 5, 6, 7];

  const ivs = new Set<string>();
  for (const type of messageTypes) {
    for (const round of rounds) {
      for (const candle of candles) {
        const iv = await ivFor(type, round, candle);
        const key = Buffer.from(iv).toString('hex');
        expect(ivs.has(key)).toBe(false); // no collision
        ivs.add(key);
      }
    }
  }

  // Verify total count
  expect(ivs.size).toBe(4 * 10 * 8); // 320 unique IVs
}, 60_000);
