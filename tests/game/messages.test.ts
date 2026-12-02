/**
 * Unit tests for message frame size validation.
 * Ensures messages fit within frame limits from protocol.md.
 */

import { describe, it, expect } from 'vitest';
import {
  encodeJoin,
  encodeRoles,
  encodeHush,
  encodeClue,
  encodeReveal,
  encodeEnd,
} from '../../src/game/messages.js';
import type { Role } from '../../src/game/types.js';

describe('message frame size validation', () => {
  it('join fits in 1 frame (66 B ≤ 120 B)', () => {
    const publicKey = new Uint8Array(65);
    publicKey[0] = 0x04; // valid P-256 public key format

    const encoded = encodeJoin(publicKey);

    // 1 B type + 65 B public key = 66 B
    expect(encoded.length).toBe(66);
    expect(encoded.length).toBeLessThanOrEqual(120);
  });

  it('roles for 8 players fits in 3 frames (≤ 360 B)', () => {
    const gameId = new Uint8Array(4);
    const ghostPublicKey = new Uint8Array(65);
    ghostPublicKey[0] = 0x04;

    // Realistic sealed role: 1 B role + 16 B tag = 17 B
    const players: Array<{ fingerprint: Uint8Array; sealedRole: Uint8Array }> = [];
    for (let i = 0; i < 8; i++) {
      players.push({
        fingerprint: new Uint8Array(4),
        sealedRole: new Uint8Array(17),
      });
    }

    const encoded = encodeRoles(gameId, ghostPublicKey, players);

    // 1 B type + 4 B gameId + 65 B ghostPublicKey + 1 B count + 8 * (4 B fingerprint + 1 B length + 17 B sealed) = 247 B
    expect(encoded.length).toBe(247);
    expect(encoded.length).toBeLessThanOrEqual(360); // 3 frames × 120 B usable
  });

  it('hush fits in 1 frame (3 B ≤ 120 B)', () => {
    const encoded = encodeHush(1, 'roles');

    // 1 B type + 1 B round + 1 B next = 3 B
    expect(encoded.length).toBe(3);
    expect(encoded.length).toBeLessThanOrEqual(120);
  });

  it('clue for 8 players with realistic sealed boxes fits in 3 frames (≤ 360 B)', () => {
    // Realistic sealed clues: JSON array of 2 clues, each ~10 B, plus 16 B tag = ~36 B
    const players: Array<{ fingerprint: Uint8Array; sealedClues: Uint8Array }> = [];
    for (let i = 0; i < 8; i++) {
      players.push({
        fingerprint: new Uint8Array(4),
        sealedClues: new Uint8Array(36),
      });
    }

    const encoded = encodeClue(2, 'truth', players);

    // 1 B type + 1 B round + 1 B event + 1 B count + 8 * (4 B fingerprint + 1 B length + 36 B sealed) = 332 B
    expect(encoded.length).toBe(332);
    expect(encoded.length).toBeLessThanOrEqual(360); // 3 frames × 120 B usable
  });

  it('reveal fits in 1 frame (3 B ≤ 120 B)', () => {
    const encoded = encodeReveal(2, 'Possessed');

    // 1 B type + 1 B candle + 1 B role = 3 B
    expect(encoded.length).toBe(3);
    expect(encoded.length).toBeLessThanOrEqual(120);
  });

  it('end for 8 players fits in 1 frame (12 B ≤ 120 B)', () => {
    const roles: Role[] = ['Living', 'Living', 'Possessed', 'Living', 'Living', 'Possessed', 'Living', 'Living'];

    const encoded = encodeEnd('living', roles, false);

    // 1 B type + 1 B winner + 1 B isDawn + 1 B count + 8 B roles = 12 B
    expect(encoded.length).toBe(12);
    expect(encoded.length).toBeLessThanOrEqual(120);
  });
});
