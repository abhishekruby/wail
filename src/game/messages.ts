/**
 * HUSH multiplayer messages: encode and decode.
 * Each message starts with a type byte, then fixed fields and length-prefixed arrays.
 * Never throws; returns { ok: false, error } on any failure.
 */

import type {
  JoinMessage,
  RolesMessage,
  HushMessage,
  ClueMessage,
  RevealMessage,
  EndMessage,
  DecodeResult,
  Role,
  Event,
  NextPhase,
  HushClue,
} from './types.js';
import {
  MESSAGE_TYPE_JOIN,
  MESSAGE_TYPE_ROLES,
  MESSAGE_TYPE_HUSH,
  MESSAGE_TYPE_CLUE,
  MESSAGE_TYPE_REVEAL,
  MESSAGE_TYPE_END,
} from './types.js';

/**
 * Encode a join message: type (1 B) + public key (65 B).
 * Total: 66 bytes (fits in 1 frame).
 *
 * @param publicKey - 65-byte raw ECDH P-256 public key (0x04 || x || y)
 * @returns Encoded message bytes
 *
 * @example
 * const keyPair = await createKeyPair();
 * const publicKey = await exportPublicKey(keyPair);
 * const joinPayload = encodeJoin(publicKey);
 */
export function encodeJoin(publicKey: Uint8Array): Uint8Array {
  const buffer = new Uint8Array(1 + 65);
  buffer[0] = MESSAGE_TYPE_JOIN;
  buffer.set(publicKey, 1);
  return buffer;
}

/**
 * Decode a join message.
 *
 * @param bytes - Message bytes
 * @returns Decoded join message or error
 *
 * @example
 * const result = decodeJoin(receivedBytes);
 * if (result.ok) {
 *   const { publicKey } = result.message;
 *   // process join
 * }
 */
export function decodeJoin(bytes: Uint8Array): DecodeResult<JoinMessage> {
  if (bytes.length < 66) {
    return { ok: false, error: 'malformed' };
  }
  if (bytes[0] !== MESSAGE_TYPE_JOIN) {
    return { ok: false, error: 'malformed' };
  }
  const publicKey = bytes.slice(1, 66);
  if (publicKey.length !== 65 || publicKey[0] !== 0x04) {
    return { ok: false, error: 'malformed' };
  }
  return { ok: true, message: { publicKey } };
}

/**
 * Encode a roles message: type (1 B) + game id (4 B) + Ghost's public key (65 B) + player count (1 B) +
 * for each player: fingerprint (4 B) + sealed role length (1 B) + sealed role.
 *
 * For 8 players with 17 B sealed roles each: 1 + 4 + 65 + 1 + 8 * (4 + 1 + 17) = 247 bytes (fits in 3 frames).
 *
 * @param gameId - 4-byte game identifier
 * @param ghostPublicKey - 65-byte Ghost's raw public key
 * @param players - Array of { fingerprint: 4 B, sealedRole: Uint8Array }
 * @returns Encoded message bytes
 *
 * @example
 * const gameId = crypto.getRandomValues(new Uint8Array(4));
 * const ghostPublicKey = await exportPublicKey(ghostKeyPair);
 * const players = [...]; // sealed roles per player
 * const rolesPayload = encodeRoles(gameId, ghostPublicKey, players);
 */
export function encodeRoles(
  gameId: Uint8Array,
  ghostPublicKey: Uint8Array,
  players: Array<{ fingerprint: Uint8Array; sealedRole: Uint8Array }>
): Uint8Array {
  let totalLength = 1 + 4 + 65 + 1; // type + gameId + ghostPublicKey + count
  for (const player of players) {
    totalLength += 4 + 1 + player.sealedRole.length;
  }

  const buffer = new Uint8Array(totalLength);
  let offset = 0;

  buffer[offset++] = MESSAGE_TYPE_ROLES;
  buffer.set(gameId, offset);
  offset += 4;
  buffer.set(ghostPublicKey, offset);
  offset += 65;
  buffer[offset++] = players.length;

  for (const player of players) {
    buffer.set(player.fingerprint, offset);
    offset += 4;
    buffer[offset++] = player.sealedRole.length;
    buffer.set(player.sealedRole, offset);
    offset += player.sealedRole.length;
  }

  return buffer;
}

/**
 * Decode a roles message.
 *
 * @param bytes - Message bytes
 * @returns Decoded roles message or error
 *
 * @example
 * const result = decodeRoles(receivedBytes);
 * if (result.ok) {
 *   const { gameId, ghostPublicKey, players } = result.message;
 *   // find own box by fingerprint
 * }
 */
export function decodeRoles(bytes: Uint8Array): DecodeResult<RolesMessage> {
  if (bytes.length < 71) {
    // min: type + gameId + ghostPublicKey + count=0
    return { ok: false, error: 'malformed' };
  }
  if (bytes[0] !== MESSAGE_TYPE_ROLES) {
    return { ok: false, error: 'malformed' };
  }

  let offset = 1;
  const gameId = bytes.slice(offset, offset + 4);
  offset += 4;
  const ghostPublicKey = bytes.slice(offset, offset + 65);
  offset += 65;

  const playerCount = bytes[offset++]!;
  if (playerCount < 4 || playerCount > 8) {
    return { ok: false, error: 'malformed' };
  }

  const players: Array<{ fingerprint: Uint8Array; sealedRole: Uint8Array }> = [];
  for (let i = 0; i < playerCount; i++) {
    if (offset + 5 > bytes.length) {
      return { ok: false, error: 'malformed' };
    }
    const fingerprint = bytes.slice(offset, offset + 4);
    offset += 4;
    const sealedLength = bytes[offset++]!;
    if (offset + sealedLength > bytes.length) {
      return { ok: false, error: 'malformed' };
    }
    const sealedRole = bytes.slice(offset, offset + sealedLength);
    offset += sealedLength;
    players.push({ fingerprint, sealedRole });
  }

  return { ok: true, message: { gameId, ghostPublicKey, players } };
}

/**
 * Encode a hush message: type (1 B) + round (1 B) + next phase (1 B).
 * Total: 3 bytes (fits in 1 frame).
 *
 * This is THE hush (R35) the Ghost sends before every other message.
 *
 * @param round - Round number (1-based)
 * @param next - What comes next: 'roles' | 'clue' | 'reveal' | 'end'
 * @returns Encoded message bytes
 *
 * @example
 * const hushPayload = encodeHush(1, 'roles');
 */
export function encodeHush(round: number, next: NextPhase): Uint8Array {
  const buffer = new Uint8Array(3);
  buffer[0] = MESSAGE_TYPE_HUSH;
  buffer[1] = round;
  buffer[2] = nextPhaseToCode(next);
  return buffer;
}

/**
 * Decode a hush message.
 *
 * @param bytes - Message bytes
 * @returns Decoded hush message or error
 *
 * @example
 * const result = decodeHush(receivedBytes);
 * if (result.ok) {
 *   const { round, next } = result.message;
 *   // show HUSH screen
 * }
 */
export function decodeHush(bytes: Uint8Array): DecodeResult<HushMessage> {
  if (bytes.length < 3) {
    return { ok: false, error: 'malformed' };
  }
  if (bytes[0] !== MESSAGE_TYPE_HUSH) {
    return { ok: false, error: 'malformed' };
  }
  const round = bytes[1]!;
  const nextCode = bytes[2]!;
  const next = codeToNextPhase(nextCode);
  if (next === null) {
    return { ok: false, error: 'malformed' };
  }
  return { ok: true, message: { round, next } };
}

/**
 * Encode a clue message: type (1 B) + round (1 B) + event (1 B) + player count (1 B) +
 * for each player: fingerprint (4 B) + sealed clues length (1 B) + sealed clues.
 *
 * For 8 players with 36 B sealed clues each: 1 + 1 + 1 + 1 + 8 * (4 + 1 + 36) = 332 bytes (fits in 3 frames).
 *
 * @param round - Round number (1-based)
 * @param event - Event for this round, or null
 * @param players - Array of { fingerprint: 4 B, sealedClues: Uint8Array }
 * @returns Encoded message bytes
 *
 * @example
 * const cluePayload = encodeClue(2, 'truth', players);
 */
export function encodeClue(
  round: number,
  event: Event | null,
  players: Array<{ fingerprint: Uint8Array; sealedClues: Uint8Array }>
): Uint8Array {
  let totalLength = 1 + 1 + 1 + 1; // type + round + event + count
  for (const player of players) {
    totalLength += 4 + 1 + player.sealedClues.length;
  }

  const buffer = new Uint8Array(totalLength);
  let offset = 0;

  buffer[offset++] = MESSAGE_TYPE_CLUE;
  buffer[offset++] = round;
  buffer[offset++] = eventToCode(event);
  buffer[offset++] = players.length;

  for (const player of players) {
    buffer.set(player.fingerprint, offset);
    offset += 4;
    buffer[offset++] = player.sealedClues.length;
    buffer.set(player.sealedClues, offset);
    offset += player.sealedClues.length;
  }

  return buffer;
}

/**
 * Decode a clue message.
 *
 * @param bytes - Message bytes
 * @returns Decoded clue message or error
 *
 * @example
 * const result = decodeClue(receivedBytes);
 * if (result.ok) {
 *   const { round, event, players } = result.message;
 *   // find own box by fingerprint
 * }
 */
export function decodeClue(bytes: Uint8Array): DecodeResult<ClueMessage> {
  if (bytes.length < 4) {
    return { ok: false, error: 'malformed' };
  }
  if (bytes[0] !== MESSAGE_TYPE_CLUE) {
    return { ok: false, error: 'malformed' };
  }

  let offset = 1;
  const round = bytes[offset++]!;
  const eventCode = bytes[offset++]!;
  const event = codeToEvent(eventCode);
  const playerCount = bytes[offset++]!;

  if (playerCount > 8) {
    return { ok: false, error: 'malformed' };
  }

  const players: Array<{ fingerprint: Uint8Array; sealedClues: Uint8Array }> = [];
  for (let i = 0; i < playerCount; i++) {
    if (offset + 5 > bytes.length) {
      return { ok: false, error: 'malformed' };
    }
    const fingerprint = bytes.slice(offset, offset + 4);
    offset += 4;
    const sealedLength = bytes[offset++]!;
    if (offset + sealedLength > bytes.length) {
      return { ok: false, error: 'malformed' };
    }
    const sealedClues = bytes.slice(offset, offset + sealedLength);
    offset += sealedLength;
    players.push({ fingerprint, sealedClues });
  }

  return { ok: true, message: { round, event, players } };
}

/**
 * Encode a reveal message: type (1 B) + candle (1 B) + role (1 B).
 * Total: 3 bytes (fits in 1 frame).
 *
 * @param candle - 0-based candle index
 * @param role - 'Living' | 'Possessed'
 * @returns Encoded message bytes
 *
 * @example
 * const revealPayload = encodeReveal(2, 'Possessed');
 */
export function encodeReveal(candle: number, role: Role): Uint8Array {
  const buffer = new Uint8Array(3);
  buffer[0] = MESSAGE_TYPE_REVEAL;
  buffer[1] = candle;
  buffer[2] = roleToCode(role);
  return buffer;
}

/**
 * Decode a reveal message.
 *
 * @param bytes - Message bytes
 * @returns Decoded reveal message or error
 *
 * @example
 * const result = decodeReveal(receivedBytes);
 * if (result.ok) {
 *   const { candle, role } = result.message;
 *   // show reveal screen
 * }
 */
export function decodeReveal(bytes: Uint8Array): DecodeResult<RevealMessage> {
  if (bytes.length < 3) {
    return { ok: false, error: 'malformed' };
  }
  if (bytes[0] !== MESSAGE_TYPE_REVEAL) {
    return { ok: false, error: 'malformed' };
  }
  const candle = bytes[1]!;
  const roleCode = bytes[2]!;
  const role = codeToRole(roleCode);
  if (role === null) {
    return { ok: false, error: 'malformed' };
  }
  return { ok: true, message: { candle, role } };
}

/**
 * Encode an end message: type (1 B) + winner (1 B) + isDawn (1 B) + role count (1 B) + roles.
 * Total for 8 players: 1 + 1 + 1 + 1 + 8 = 12 bytes (fits in 1 frame).
 *
 * @param winner - 'living' | 'possessed'
 * @param roles - Array of all roles
 * @param isDawn - Whether the game ended by dawn
 * @returns Encoded message bytes
 *
 * @example
 * const endPayload = encodeEnd('living', roles, false);
 */
export function encodeEnd(
  winner: 'living' | 'possessed',
  roles: Role[],
  isDawn: boolean
): Uint8Array {
  const buffer = new Uint8Array(4 + roles.length);
  let offset = 0;
  buffer[offset++] = MESSAGE_TYPE_END;
  buffer[offset++] = winner === 'living' ? 0 : 1;
  buffer[offset++] = isDawn ? 1 : 0;
  buffer[offset++] = roles.length;
  for (const role of roles) {
    buffer[offset++] = roleToCode(role);
  }
  return buffer;
}

/**
 * Decode an end message.
 *
 * @param bytes - Message bytes
 * @returns Decoded end message or error
 *
 * @example
 * const result = decodeEnd(receivedBytes);
 * if (result.ok) {
 *   const { winner, roles, isDawn } = result.message;
 *   // show end screen
 * }
 */
export function decodeEnd(bytes: Uint8Array): DecodeResult<EndMessage> {
  if (bytes.length < 4) {
    return { ok: false, error: 'malformed' };
  }
  if (bytes[0] !== MESSAGE_TYPE_END) {
    return { ok: false, error: 'malformed' };
  }

  let offset = 1;
  const winnerCode = bytes[offset++]!;
  const winner = winnerCode === 0 ? 'living' : 'possessed';
  const isDawnCode = bytes[offset++]!;
  const isDawn = isDawnCode === 1;
  const roleCount = bytes[offset++]!;

  if (roleCount < 4 || roleCount > 8) {
    return { ok: false, error: 'malformed' };
  }

  if (offset + roleCount > bytes.length) {
    return { ok: false, error: 'malformed' };
  }

  const roles: Role[] = [];
  for (let i = 0; i < roleCount; i++) {
    const roleCode = bytes[offset++]!;
    const role = codeToRole(roleCode);
    if (role === null) {
      return { ok: false, error: 'malformed' };
    }
    roles.push(role);
  }

  return { ok: true, message: { winner, roles, isDawn } };
}

// Helper functions for encoding/decoding enums

function roleToCode(role: Role): number {
  return role === 'Living' ? 0 : 1;
}

function codeToRole(code: number): Role | null {
  if (code === 0) return 'Living';
  if (code === 1) return 'Possessed';
  return null;
}

function eventToCode(event: Event | null): number {
  if (event === null) return 0;
  if (event === 'blackout') return 1;
  if (event === 'truth') return 2;
  if (event === 'double') return 3;
  if (event === 'silence') return 4;
  return 0;
}

function codeToEvent(code: number): Event | null {
  if (code === 0) return null;
  if (code === 1) return 'blackout';
  if (code === 2) return 'truth';
  if (code === 3) return 'double';
  if (code === 4) return 'silence';
  return null;
}

function nextPhaseToCode(next: NextPhase): number {
  if (next === 'roles') return 1;
  if (next === 'clue') return 2;
  if (next === 'reveal') return 3;
  if (next === 'end') return 4;
  return 0;
}

function codeToNextPhase(code: number): NextPhase | null {
  if (code === 1) return 'roles';
  if (code === 2) return 'clue';
  if (code === 3) return 'reveal';
  if (code === 4) return 'end';
  return null;
}

/**
 * Encode a clue box to compact binary format (R33).
 * Each clue is encoded as 2 bytes (16-bit big-endian):
 * - Kind in bits 15-14 (top 2 bits)
 * - human (kind 0): bits 15-14 = 00, bits 13-11 = 0, bits 10-8 = seat a
 * - one-of (kind 1): bits 15-14 = 01, bits 13-11 = count (2 or 3), bits 10-8 = id[0], bits 7-5 = id[1], bits 4-2 = id[2] (zero if count=2)
 * - next-to (kind 2): bits 15-14 = 10, bits 13-11 = 0, bits 10-8 = seat a
 * - same-side (kind 3): bits 15-14 = 11, bits 13-11 = 0, bits 10-8 = seat a, bits 7-5 = seat b
 *
 * Format: 1 byte clear count, 2 bytes per clear clue, 1 byte foggy count, 2 bytes per foggy clue.
 *
 * @param box - Clue box with clear and foggy arrays
 * @returns Compact binary representation
 *
 * @example
 * const box = { clear: [{ kind: 'human', a: 3 }], foggy: [{ kind: 'same-side', a: 1, b: 5 }] };
 * const bytes = encodeClueBox(box);
 * // bytes: [1, 0x00, 0x18, 1, 0xC0, 0x68] (1 clear, human(3), 1 foggy, same-side(1,5))
 */
export function encodeClueBox(box: { clear: HushClue[]; foggy: HushClue[] }): Uint8Array {
  const encoded: number[] = [];
  
  // Clear count
  encoded.push(box.clear.length);
  
  // Encode clear clues
  for (const clue of box.clear) {
    const value = encodeClue16(clue);
    encoded.push((value >> 8) & 0xff); // high byte
    encoded.push(value & 0xff); // low byte
  }
  
  // Foggy count
  encoded.push(box.foggy.length);
  
  // Encode foggy clues
  for (const clue of box.foggy) {
    const value = encodeClue16(clue);
    encoded.push((value >> 8) & 0xff); // high byte
    encoded.push(value & 0xff); // low byte
  }
  
  return new Uint8Array(encoded);
}

/**
 * Decode a clue box from compact binary format (R33).
 * Never throws; returns { ok: false, error } on bad bytes.
 *
 * @param bytes - Compact binary representation
 * @returns Decoded clue box or error
 *
 * @example
 * const result = decodeClueBox(bytes);
 * if (result.ok) {
 *   const { clear, foggy } = result.box;
 * }
 */
export function decodeClueBox(
  bytes: Uint8Array
): { ok: true; box: { clear: HushClue[]; foggy: HushClue[] } } | { ok: false; error: string } {
  if (bytes.length < 2) {
    return { ok: false, error: 'malformed' };
  }
  
  let offset = 0;
  
  // Clear count
  const clearCount = bytes[offset++]!;
  if (clearCount > 2) {
    return { ok: false, error: 'malformed' };
  }
  
  // Decode clear clues
  const clear: HushClue[] = [];
  for (let i = 0; i < clearCount; i++) {
    if (offset + 2 > bytes.length) {
      return { ok: false, error: 'malformed' };
    }
    const high = bytes[offset++]!;
    const low = bytes[offset++]!;
    const value = (high << 8) | low;
    const clue = decodeClue16(value);
    if (!clue) {
      return { ok: false, error: 'malformed' };
    }
    clear.push(clue);
  }
  
  // Foggy count
  if (offset >= bytes.length) {
    return { ok: false, error: 'malformed' };
  }
  const foggyCount = bytes[offset++]!;
  if (foggyCount > 1) {
    return { ok: false, error: 'malformed' };
  }
  
  // Decode foggy clues
  const foggy: HushClue[] = [];
  for (let i = 0; i < foggyCount; i++) {
    if (offset + 2 > bytes.length) {
      return { ok: false, error: 'malformed' };
    }
    const high = bytes[offset++]!;
    const low = bytes[offset++]!;
    const value = (high << 8) | low;
    const clue = decodeClue16(value);
    if (!clue) {
      return { ok: false, error: 'malformed' };
    }
    foggy.push(clue);
  }
  
  return { ok: true, box: { clear, foggy } };
}

/**
 * Encode a single HushClue as a 16-bit value (R33).
 */
function encodeClue16(clue: HushClue): number {
  if (clue.kind === 'human') {
    // bits 15-14 = 00, bits 13-11 = 0, bits 10-8 = seat a
    return (0 << 14) | (0 << 11) | (clue.a << 8);
  } else if (clue.kind === 'one-of') {
    // bits 15-14 = 01, bits 13-11 = count (2 or 3), bits 10-8 = id[0], bits 7-5 = id[1], bits 4-2 = id[2]
    const count = clue.ids.length;
    const id0 = clue.ids[0]!;
    const id1 = clue.ids[1]!;
    const id2 = clue.ids.length > 2 ? clue.ids[2]! : 0;
    return (1 << 14) | (count << 11) | (id0 << 8) | (id1 << 5) | (id2 << 2);
  } else if (clue.kind === 'next-to') {
    // bits 15-14 = 10, bits 13-11 = 0, bits 10-8 = seat a
    return (2 << 14) | (0 << 11) | (clue.a << 8);
  } else {
    // same-side: bits 15-14 = 11, bits 13-11 = 0, bits 10-8 = seat a, bits 7-5 = seat b
    return (3 << 14) | (0 << 11) | (clue.a << 8) | (clue.b << 5);
  }
}

/**
 * Decode a single HushClue from a 16-bit value (R33).
 * Returns null if the value is invalid.
 */
function decodeClue16(value: number): HushClue | null {
  const kind = (value >> 14) & 0x03;
  
  if (kind === 0) {
    // human
    const a = (value >> 8) & 0x07;
    return { kind: 'human', a };
  } else if (kind === 1) {
    // one-of
    const count = (value >> 11) & 0x07;
    if (count < 2 || count > 3) {
      return null;
    }
    const id0 = (value >> 8) & 0x07;
    const id1 = (value >> 5) & 0x07;
    const id2 = (value >> 2) & 0x07;
    
    if (count === 2) {
      return { kind: 'one-of', ids: [id0, id1] };
    } else {
      return { kind: 'one-of', ids: [id0, id1, id2] };
    }
  } else if (kind === 2) {
    // next-to
    const a = (value >> 8) & 0x07;
    return { kind: 'next-to', a };
  } else {
    // same-side (kind === 3)
    const a = (value >> 8) & 0x07;
    const b = (value >> 5) & 0x07;
    return { kind: 'same-side', a, b };
  }
}
