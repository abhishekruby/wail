/**
 * M1: Message round-trip property test.
 * Every message type can be encoded and decoded exactly.
 * Ghost sends both clear and foggy clues; player picks based on challenge result.
 */

import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import {
  encodeJoin,
  decodeJoin,
  encodeRoles,
  decodeRoles,
  encodeHush,
  decodeHush,
  encodeClue,
  decodeClue,
  encodeReveal,
  decodeReveal,
  encodeEnd,
  decodeEnd,
} from '../../src/game/messages.js';
import type { Role, Event, NextPhase } from '../../src/game/types.js';

describe('M1: message round-trip', () => {
  it('join: encode then decode returns the same public key', () => {
    fc.assert(
      fc.property(
        fc.uint8Array({ minLength: 65, maxLength: 65 }),
        (publicKey) => {
          // Ensure valid P-256 public key format
          publicKey[0] = 0x04;

          const encoded = encodeJoin(publicKey);
          const decoded = decodeJoin(encoded);

          if (!decoded.ok) {
            throw new Error(`decode failed: ${decoded.error}`);
          }

          // Check equality
          return (
            decoded.message.publicKey.length === publicKey.length &&
            decoded.message.publicKey.every((byte, i) => byte === publicKey[i])
          );
        }
      ),
      { numRuns: 50 }
    );
  });

  it('roles: encode then decode returns the same data', () => {
    fc.assert(
      fc.property(
        fc.uint8Array({ minLength: 4, maxLength: 4 }),
        fc.uint8Array({ minLength: 65, maxLength: 65 }),
        fc.integer({ min: 4, max: 8 }),
        (gameId, ghostPublicKey, playerCount) => {
          // Ensure valid P-256 public key format
          ghostPublicKey[0] = 0x04;

          // Generate players
          const players: Array<{ fingerprint: Uint8Array; sealedRole: Uint8Array }> = [];
          for (let i = 0; i < playerCount; i++) {
            const fingerprint = new Uint8Array(4);
            for (let j = 0; j < 4; j++) {
              fingerprint[j] = Math.floor(Math.random() * 256);
            }
            const sealedRole = new Uint8Array(17); // typical sealed role size
            for (let j = 0; j < 17; j++) {
              sealedRole[j] = Math.floor(Math.random() * 256);
            }
            players.push({ fingerprint, sealedRole });
          }

          const encoded = encodeRoles(gameId, ghostPublicKey, players);
          const decoded = decodeRoles(encoded);

          if (!decoded.ok) {
            throw new Error(`decode failed: ${decoded.error}`);
          }

          // Check gameId
          if (
            decoded.message.gameId.length !== gameId.length ||
            !decoded.message.gameId.every((byte, i) => byte === gameId[i])
          ) {
            return false;
          }

          // Check ghostPublicKey
          if (
            decoded.message.ghostPublicKey.length !== ghostPublicKey.length ||
            !decoded.message.ghostPublicKey.every((byte, i) => byte === ghostPublicKey[i])
          ) {
            return false;
          }

          // Check players count
          if (decoded.message.players.length !== players.length) {
            return false;
          }

          // Check each player
          for (let i = 0; i < players.length; i++) {
            const original = players[i]!;
            const result = decoded.message.players[i]!;

            if (
              original.fingerprint.length !== result.fingerprint.length ||
              !original.fingerprint.every((byte, j) => byte === result.fingerprint[j])
            ) {
              return false;
            }

            if (
              original.sealedRole.length !== result.sealedRole.length ||
              !original.sealedRole.every((byte, j) => byte === result.sealedRole[j])
            ) {
              return false;
            }
          }

          return true;
        }
      ),
      { numRuns: 50 }
    );
  });

  it('hush: encode then decode returns the same data', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        fc.oneof(
          fc.constant<NextPhase>('roles'),
          fc.constant<NextPhase>('clue'),
          fc.constant<NextPhase>('reveal'),
          fc.constant<NextPhase>('end')
        ),
        (round, next) => {
          const encoded = encodeHush(round, next);
          const decoded = decodeHush(encoded);

          if (!decoded.ok) {
            throw new Error(`decode failed: ${decoded.error}`);
          }

          return decoded.message.round === round && decoded.message.next === next;
        }
      ),
      { numRuns: 50 }
    );
  });

  it('clue: encode then decode returns the same data', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        fc.oneof(
          fc.constant<Event | null>(null),
          fc.constant<Event>('blackout'),
          fc.constant<Event>('truth'),
          fc.constant<Event>('double'),
          fc.constant<Event>('silence')
        ),
        fc.integer({ min: 4, max: 8 }),
        (round, event, playerCount) => {
          // Generate players
          const players: Array<{ fingerprint: Uint8Array; sealedClues: Uint8Array }> = [];
          for (let i = 0; i < playerCount; i++) {
            const fingerprint = new Uint8Array(4);
            for (let j = 0; j < 4; j++) {
              fingerprint[j] = Math.floor(Math.random() * 256);
            }
            const sealedClues = new Uint8Array(36); // typical sealed clues size
            for (let j = 0; j < 36; j++) {
              sealedClues[j] = Math.floor(Math.random() * 256);
            }
            players.push({ fingerprint, sealedClues });
          }

          const encoded = encodeClue(round, event, players);
          const decoded = decodeClue(encoded);

          if (!decoded.ok) {
            throw new Error(`decode failed: ${decoded.error}`);
          }

          // Check round and event
          if (decoded.message.round !== round || decoded.message.event !== event) {
            return false;
          }

          // Check players count
          if (decoded.message.players.length !== players.length) {
            return false;
          }

          // Check each player
          for (let i = 0; i < players.length; i++) {
            const original = players[i]!;
            const result = decoded.message.players[i]!;

            if (
              original.fingerprint.length !== result.fingerprint.length ||
              !original.fingerprint.every((byte, j) => byte === result.fingerprint[j])
            ) {
              return false;
            }

            if (
              original.sealedClues.length !== result.sealedClues.length ||
              !original.sealedClues.every((byte, j) => byte === result.sealedClues[j])
            ) {
              return false;
            }
          }

          return true;
        }
      ),
      { numRuns: 50 }
    );
  });

  it('reveal: encode then decode returns the same data', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 7 }),
        fc.oneof(fc.constant<Role>('Living'), fc.constant<Role>('Possessed')),
        (candle, role) => {
          const encoded = encodeReveal(candle, role);
          const decoded = decodeReveal(encoded);

          if (!decoded.ok) {
            throw new Error(`decode failed: ${decoded.error}`);
          }

          return decoded.message.candle === candle && decoded.message.role === role;
        }
      ),
      { numRuns: 50 }
    );
  });

  it('end: encode then decode returns the same data', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.constant<'living' | 'possessed'>('living'), fc.constant<'living' | 'possessed'>('possessed')),
        fc.integer({ min: 4, max: 8 }),
        fc.boolean(),
        (winner, roleCount, isDawn) => {
          // Generate roles array
          const roles: Role[] = [];
          for (let i = 0; i < roleCount; i++) {
            roles.push(Math.random() < 0.5 ? 'Living' : 'Possessed');
          }

          const encoded = encodeEnd(winner, roles, isDawn);
          const decoded = decodeEnd(encoded);

          if (!decoded.ok) {
            throw new Error(`decode failed: ${decoded.error}`);
          }

          // Check winner and isDawn
          if (decoded.message.winner !== winner || decoded.message.isDawn !== isDawn) {
            return false;
          }

          // Check roles
          if (decoded.message.roles.length !== roles.length) {
            return false;
          }

          for (let i = 0; i < roles.length; i++) {
            if (decoded.message.roles[i] !== roles[i]) {
              return false;
            }
          }

          return true;
        }
      ),
      { numRuns: 50 }
    );
  });
});
