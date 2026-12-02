/**
 * HUSH multiplayer sessions: Ghost and Player state machines.
 * Pure logic, stateful classes, all crypto via src/pipeline/keyx.ts.
 */

import type { Role, Event, NextPhase, HushClue, GameState, RNG } from './types.js';
import { assignRoles, banish } from './rules.js';
import { makeClues } from './clues.js';
import {
  encodeJoin,
  encodeRoles,
  encodeHush,
  encodeClue,
  encodeReveal,
  encodeEnd,
  decodeJoin,
  decodeRoles,
  decodeClue,
  encodeClueBox,
  decodeClueBox,
} from './messages.js';
import {
  createKeyPair,
  exportPublicKey,
  importPublicKey,
  fingerprint,
  deriveSharedKey,
  seal,
  open,
  ivFor,
} from '../pipeline/keyx.js';

/**
 * Make a clue box for a single player (R33).
 * Shared by Ghost session (multiplayer) and play-alone controller (spec 06).
 *
 * @param state - Current game state
 * @param seat - Candle index (0-based)
 * @param event - Event for this round, or null
 * @param blackoutTarget - Candle index of blackout target, or null
 * @param rng - Random number generator
 * @returns Clue box with clear and foggy arrays
 *
 * @example
 * const box = makeClueBox(state, 2, null, null, Math.random);
 * // { clear: [{ kind: 'human', a: 5 }], foggy: [{ kind: 'same-side', a: 1, b: 3 }] }
 *
 * const boxDouble = makeClueBox(state, 2, 'double', null, Math.random);
 * // { clear: [clue1, clue2], foggy: [clue3] }
 *
 * const boxBlackout = makeClueBox(state, 4, 'blackout', 4, Math.random);
 * // { clear: [], foggy: [] }
 */
export function makeClueBox(
  state: GameState,
  seat: number,
  event: Event | null,
  blackoutTarget: number | null,
  rng: RNG
): { clear: HushClue[]; foggy: HushClue[] } {
  // Blackout target gets no clues
  if (seat === blackoutTarget) {
    return { clear: [], foggy: [] };
  }

  // Double event: two different clear clues, one foggy clue
  if (event === 'double') {
    const first = makeClues(state, seat, rng);
    const second = makeClues(state, seat, rng);
    return { clear: [first.clear, second.clear], foggy: [first.foggy] };
  }

  // Normal: one clear, one foggy
  const { clear, foggy } = makeClues(state, seat, rng);
  return { clear: [clear], foggy: [foggy] };
}

/**
 * Ghost session: manages multiplayer game state and broadcasts.
 * Async constructor generates gameId and key pair.
 *
 * @example
 * const ghost = await GhostSession.create(Math.random);
 * const result = await ghost.addJoin(joinPayload);
 * if (result.ok) {
 *   const rolesPayload = await ghost.buildRoles();
 *   // broadcast rolesPayload
 * }
 */
export class GhostSession {
  private gameId: Uint8Array;
  private keyPair: CryptoKeyPair;
  private joins: Map<string, { candle: number; publicKey: Uint8Array; sharedKey: CryptoKey }>;
  private roles: readonly Role[];
  private state: GameState | null;
  private voteCount: number;
  private round: number;
  private rng: RNG;

  private constructor(gameId: Uint8Array, keyPair: CryptoKeyPair, rng: RNG) {
    this.gameId = gameId;
    this.keyPair = keyPair;
    this.joins = new Map();
    this.roles = [];
    this.state = null;
    this.voteCount = 0;
    this.round = 0;
    this.rng = rng;
  }

  /**
   * Create a new Ghost session.
   *
   * @param rng - Random number generator
   * @returns New Ghost session
   */
  static async create(rng: RNG): Promise<GhostSession> {
    const gameId = new Uint8Array(4);
    for (let i = 0; i < 4; i++) {
      gameId[i] = Math.floor(rng() * 256);
    }
    const keyPair = await createKeyPair();
    return new GhostSession(gameId, keyPair, rng);
  }

  /**
   * Add a join from a player.
   *
   * @param joinPayload - Encoded join message
   * @returns Candle index on success, or error
   */
  async addJoin(
    joinPayload: Uint8Array
  ): Promise<{ ok: true; candle: number } | { ok: false; error: 'full' | 'duplicate' | 'malformed' }> {
    const decoded = decodeJoin(joinPayload);
    if (!decoded.ok) {
      return { ok: false, error: 'malformed' };
    }

    const { publicKey } = decoded.message;
    const fp = await fingerprint(publicKey);
    const fpHex = Array.from(fp)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    if (this.joins.has(fpHex)) {
      return { ok: false, error: 'duplicate' };
    }

    if (this.joins.size >= 8) {
      return { ok: false, error: 'full' };
    }

    // Import the public key
    const importResult = await importPublicKey(publicKey);
    if (!importResult.ok) {
      return { ok: false, error: 'malformed' };
    }

    // Derive shared key
    const sharedKey = await deriveSharedKey(
      this.keyPair.privateKey,
      importResult.publicKey,
      this.gameId
    );

    const candle = this.joins.size;
    this.joins.set(fpHex, { candle, publicKey, sharedKey });
    return { ok: true, candle };
  }

  /**
   * Build roles message after all players have joined.
   *
   * @returns Encoded roles message or error
   */
  async buildRoles(): Promise<{ ok: true; payload: Uint8Array } | { ok: false; error: string }> {
    const playerCount = this.joins.size;
    const result = assignRoles(playerCount, this.rng);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    this.roles = result.state.roles;
    this.state = result.state;

    // Find the other Possessed candle(s)
    const possessedCandles: number[] = [];
    for (let i = 0; i < this.roles.length; i++) {
      if (this.roles[i] === 'Possessed') {
        possessedCandles.push(i);
      }
    }

    const ghostPublicKey = await exportPublicKey(this.keyPair);

    const players: Array<{ fingerprint: Uint8Array; sealedRole: Uint8Array }> = [];
    for (const [fpHex, { candle, sharedKey }] of this.joins.entries()) {
      const role = this.roles[candle]!;
      const roleCode = role === 'Living' ? 0 : 1;

      // If Possessed, include the other Possessed candle
      let plaintext: Uint8Array;
      if (role === 'Possessed' && possessedCandles.length > 1) {
        const otherPossessed = possessedCandles.find((c) => c !== candle);
        if (otherPossessed !== undefined) {
          plaintext = new Uint8Array([roleCode, otherPossessed]);
        } else {
          plaintext = new Uint8Array([roleCode]);
        }
      } else {
        plaintext = new Uint8Array([roleCode]);
      }

      const iv = await ivFor('roles', 0, candle);
      const sealedRole = await seal(sharedKey, iv, plaintext);

      const fp = new Uint8Array(
        fpHex.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16))
      );
      players.push({ fingerprint: fp, sealedRole });
    }

    return { ok: true, payload: encodeRoles(this.gameId, ghostPublicKey, players) };
  }

  /**
   * Build hush message.
   * This is THE hush (R35) the Ghost sends before every other message; spec 05-broadcast will send this encoded message.
   *
   * @param round - Round number (1-based)
   * @param next - What comes next: 'roles' | 'clue' | 'reveal' | 'end'
   * @returns Encoded hush message
   */
  buildHush(round: number, next: NextPhase): Uint8Array {
    return encodeHush(round, next);
  }

  /**
   * Build clue message for a round.
   * Each sealed box holds binary-encoded { clear: HushClue[], foggy: HushClue[] } via encodeClueBox (R33):
   * - Normally: one clear clue, one foggy clue
   * - On 'double': two different clear clues, one foggy clue
   * - For the blackout target: both arrays empty
   *
   * @param round - Round number (1-based)
   * @param event - Event for this round, or null
   * @returns Encoded clue message
   */
  async buildClue(
    round: number,
    event: Event | null
  ): Promise<Uint8Array> {
    if (!this.state) {
      throw new Error('buildClue called before buildRoles');
    }

    this.round = round;

    // Pick blackout target (one random alive player)
    let blackoutTarget: number | null = null;
    if (event === 'blackout') {
      const alive: number[] = [];
      for (let i = 0; i < this.state.playerCount; i++) {
        if (!this.state.banished.has(i)) {
          alive.push(i);
        }
      }
      if (alive.length > 0) {
        blackoutTarget = alive[Math.floor(this.rng() * alive.length)]!;
      }
    }

    const players: Array<{ fingerprint: Uint8Array; sealedClues: Uint8Array }> = [];

    for (const [fpHex, { candle, sharedKey }] of this.joins.entries()) {
      // Skip banished players
      if (this.state.banished.has(candle)) {
        continue;
      }

      // Use makeClueBox to get the box
      const box = makeClueBox(this.state, candle, event, blackoutTarget, this.rng);
      
      // Encode box as compact binary (R33)
      const plaintext = encodeClueBox(box);
      
      const iv = await ivFor('clue', round, candle);
      const sealedClues = await seal(sharedKey, iv, plaintext);

      const fp = new Uint8Array(
        fpHex.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16))
      );
      players.push({ fingerprint: fp, sealedClues });
    }

    return encodeClue(round, event, players);
  }

  /**
   * Build reveal message.
   *
   * @param candle - 0-based candle index
   * @returns Encoded reveal message
   */
  buildReveal(candle: number): Uint8Array {
    if (!this.state) {
      throw new Error('buildReveal called before buildRoles');
    }

    const result = banish(this.state, candle);
    if (!result.ok) {
      throw new Error(`banish failed: ${result.error}`);
    }

    this.state = result.state;
    this.voteCount++;

    return encodeReveal(candle, result.role);
  }

  /**
   * Build end message.
   *
   * @param winner - 'living' | 'possessed'
   * @param isDawn - Whether the game ended by dawn
   * @returns Encoded end message
   */
  buildEnd(winner: 'living' | 'possessed', isDawn: boolean): Uint8Array {
    if (!this.state) {
      throw new Error('buildEnd called before buildRoles');
    }

    return encodeEnd(winner, Array.from(this.roles), isDawn);
  }
}

/**
 * Player session: manages player state and decrypts broadcasts.
 * Async methods for crypto operations.
 *
 * @example
 * const player = new PlayerSession();
 * const { publicKey, joinPayload } = await player.makeJoin();
 * // send joinPayload
 * const rolesResult = await player.readRoles(rolesPayload);
 * if (rolesResult.ok) {
 *   const { role, candle } = rolesResult;
 *   // show role
 * }
 */
export class PlayerSession {
  private keyPair: CryptoKeyPair | null;
  private sharedKey: CryptoKey | null;
  private candle: number | null;
  private role: Role | null;
  private otherPossessed: number | null;
  private cluesByRound: Map<number, HushClue | null>;
  private cursedRounds: Set<number>;
  private lastMessageRound: number;

  constructor() {
    this.keyPair = null;
    this.sharedKey = null;
    this.candle = null;
    this.role = null;
    this.otherPossessed = null;
    this.cluesByRound = new Map();
    this.cursedRounds = new Set();
    this.lastMessageRound = 0;
  }

  /**
   * Make a join message.
   *
   * @returns Public key and encoded join message
   */
  async makeJoin(): Promise<{ publicKey: Uint8Array; joinPayload: Uint8Array }> {
    this.keyPair = await createKeyPair();
    const publicKey = await exportPublicKey(this.keyPair);
    const joinPayload = encodeJoin(publicKey);
    return { publicKey, joinPayload };
  }

  /**
   * Read roles message.
   * The roles message carries the Ghost's 65-byte public key right after the game id.
   *
   * @param rolesPayload - Encoded roles message
   * @returns Role, candle, and optionally other Possessed candle
   */
  async readRoles(
    rolesPayload: Uint8Array
  ): Promise<
    | { ok: true; role: Role; candle: number; otherPossessed?: number }
    | { ok: false; error: string }
  > {
    if (!this.keyPair) {
      return { ok: false, error: 'no-join' };
    }

    const decoded = decodeRoles(rolesPayload);
    if (!decoded.ok) {
      return { ok: false, error: decoded.error };
    }

    const { gameId, ghostPublicKey, players } = decoded.message;

    // Import Ghost's public key
    const ghostKeyResult = await importPublicKey(ghostPublicKey);
    if (!ghostKeyResult.ok) {
      return { ok: false, error: ghostKeyResult.error };
    }

    // Derive shared key
    this.sharedKey = await deriveSharedKey(
      this.keyPair.privateKey,
      ghostKeyResult.publicKey,
      gameId
    );

    // Find own box by fingerprint
    const myPublicKey = await exportPublicKey(this.keyPair);
    const myFingerprint = await fingerprint(myPublicKey);
    const myFpHex = Array.from(myFingerprint)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    for (let i = 0; i < players.length; i++) {
      const player = players[i]!;
      const fpHex = Array.from(player.fingerprint)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');

      if (fpHex === myFpHex) {
        // Found our box
        const iv = await ivFor('roles', 0, i);
        const openResult = await open(this.sharedKey, iv, player.sealedRole);
        if (!openResult.ok) {
          return { ok: false, error: openResult.error };
        }

        const plaintext = openResult.plaintext;
        if (plaintext.length < 1) {
          return { ok: false, error: 'malformed' };
        }

        const roleCode = plaintext[0]!;
        this.role = roleCode === 0 ? 'Living' : 'Possessed';
        this.candle = i;

        if (plaintext.length > 1) {
          this.otherPossessed = plaintext[1]!;
          return { ok: true, role: this.role, candle: this.candle, otherPossessed: this.otherPossessed };
        }

        return { ok: true, role: this.role, candle: this.candle };
      }
    }

    return { ok: false, error: 'not-found' };
  }

  /**
   * Read clue message.
   * Opens the sealed box and returns clear clues if challengeWon, else foggy clues (an array, possibly empty).
   *
   * @param cluePayload - Encoded clue message
   * @param challengeWon - Whether the player won the challenge
   * @param round - Round number (1-based)
   * @returns Array of clues (possibly empty for blackout)
   */
  async readClue(
    cluePayload: Uint8Array,
    challengeWon: boolean,
    round: number
  ): Promise<{ ok: true; clues: HushClue[] } | { ok: false; error: string }> {
    if (!this.keyPair || !this.sharedKey || this.candle === null) {
      return { ok: false, error: 'no-roles' };
    }

    // Update last message round
    this.lastMessageRound = Math.max(this.lastMessageRound, round);

    const decoded = decodeClue(cluePayload);
    if (!decoded.ok) {
      return { ok: false, error: decoded.error };
    }

    const { players } = decoded.message;

    // Find own box by fingerprint
    const myPublicKey = await exportPublicKey(this.keyPair);
    const myFingerprint = await fingerprint(myPublicKey);
    const myFpHex = Array.from(myFingerprint)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    for (const player of players) {
      const fpHex = Array.from(player.fingerprint)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');

      if (fpHex === myFpHex) {
        // Found our box
        const iv = await ivFor('clue', round, this.candle);
        const openResult = await open(this.sharedKey, iv, player.sealedClues);
        if (!openResult.ok) {
          return { ok: false, error: openResult.error };
        }

        // Decode binary clue box (R33)
        const boxResult = decodeClueBox(openResult.plaintext);
        if (!boxResult.ok) {
          return { ok: false, error: boxResult.error };
        }

        const box = boxResult.box;

        // Pick clear if won, foggy if lost
        const clues = challengeWon ? box.clear : box.foggy;

        // Store first clue (or null if empty) for curse detection
        this.cluesByRound.set(round, clues.length > 0 ? clues[0]! : null);

        return { ok: true, clues };
      }
    }

    return { ok: false, error: 'not-found' };
  }

  /**
   * Open clue message and return BOTH clear and foggy arrays.
   * The UI chooses which to show based on challenge result.
   *
   * @param cluePayload - Encoded clue message
   * @param round - Round number (1-based)
   * @returns Both clear and foggy clue arrays, or error
   */
  async openClue(
    cluePayload: Uint8Array,
    round: number
  ): Promise<{ ok: true; clear: HushClue[]; foggy: HushClue[] } | { ok: false; error: string }> {
    if (!this.keyPair || !this.sharedKey || this.candle === null) {
      return { ok: false, error: 'no-roles' };
    }

    // Update last message round
    this.lastMessageRound = Math.max(this.lastMessageRound, round);

    const decoded = decodeClue(cluePayload);
    if (!decoded.ok) {
      return { ok: false, error: decoded.error };
    }

    const { players } = decoded.message;

    // Find own box by fingerprint
    const myPublicKey = await exportPublicKey(this.keyPair);
    const myFingerprint = await fingerprint(myPublicKey);
    const myFpHex = Array.from(myFingerprint)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    for (const player of players) {
      const fpHex = Array.from(player.fingerprint)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');

      if (fpHex === myFpHex) {
        // Found our box
        const iv = await ivFor('clue', round, this.candle);
        const openResult = await open(this.sharedKey, iv, player.sealedClues);
        if (!openResult.ok) {
          return { ok: false, error: openResult.error };
        }

        // Decode binary clue box (R33)
        const boxResult = decodeClueBox(openResult.plaintext);
        if (!boxResult.ok) {
          return { ok: false, error: boxResult.error };
        }

        const box = boxResult.box;

        // Store first clear clue (or null if empty) for curse detection
        const firstClue = box.clear.length > 0 ? box.clear[0]! : (box.foggy.length > 0 ? box.foggy[0]! : null);
        this.cluesByRound.set(round, firstClue);

        return { ok: true, clear: box.clear, foggy: box.foggy };
      }
    }

    return { ok: false, error: 'not-found' };
  }

  /**
   * Check if a round was cursed.
   * If `lastMessageRound > round` and no clue was stored for `round`, mark round as cursed and return true.
   *
   * @param round - Round number to check
   * @returns True if the round was cursed
   */
  checkCursed(round: number): boolean {
    if (this.cursedRounds.has(round)) {
      return true;
    }

    if (this.lastMessageRound > round && !this.cluesByRound.has(round)) {
      this.cursedRounds.add(round);
      return true;
    }

    return false;
  }
}
