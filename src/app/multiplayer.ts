/**
 * HUSH multiplayer controllers: GhostController and PlayerController.
 * Pure logic, no DOM, testable in Node with in-memory audio simulation.
 */

import type { Role, Event, HushClue, RNG } from '../game/types.js';
import { GhostSession, PlayerSession } from '../game/session.js';
import {
  encodeJoin,
  decodeJoin,
  decodeHush,
  decodeRoles,
  decodeClue,
  decodeReveal,
  decodeEnd,
} from '../game/messages.js';
import { winner } from '../game/rules.js';
import { pickEvent } from '../game/events.js';
import { GgwaveModem } from '../modem/index.js';
import {
  splitPayload,
  resaltFrame,
  decodeFrame,
  createReassembler,
} from '../protocol/index.js';
import { broadcast, type BroadcastController } from './broadcast.js';

/**
 * Options for GhostController and PlayerController.
 */
export interface ControllerOptions {
  /** Listen function: accepts onSamples callback, returns stop function. */
  listen: (onSamples: (samples: Float32Array) => void) => Promise<() => void>;
  /** Play audio function: queues samples for playback. */
  play: (samples: Float32Array) => Promise<void>;
  /** Wait function for delays. */
  wait: (ms: number) => Promise<void>;
  /** RNG for salts and game logic. */
  rng: RNG;
  /** Sample rate for the modem. */
  sampleRate: number;
}

/**
 * Typed event map for GhostController.
 */
export interface GhostControllerEvents {
  'join': { candle: number; fingerprint: string };
  'roles-sent': Record<string, never>;
  'round-start': { round: number; event: Event | null };
  'clue-sent': { round: number };
  'talk-start': { duration: number };
  'awaiting-banish': { round: number; alive: number[] };
  'reveal-sent': { candle: number; role: Role };
  'end': { winner: 'living' | 'possessed'; isDawn: boolean; roles: readonly Role[] };
  'error': { kind: 'mic-blocked' | 'mic-busy' };
}

/**
 * Typed event map for PlayerController.
 */
export interface PlayerControllerEvents {
  'joined': Record<string, never>;
  'hush': { round: number; next: 'roles' | 'clue' | 'reveal' | 'end' };
  'role': { role: Role; candle: number; otherPossessed?: number };
  'clue': { round: number; clear: HushClue[]; foggy: HushClue[] };
  'cursed': { round: number };
  'reveal': { candle: number; role: Role };
  'end': { winner: 'living' | 'possessed'; roles: readonly Role[]; isDawn: boolean };
  'error': { kind: 'no-roles' | 'mic-blocked' | 'mic-busy' };
}

/**
 * GhostController: manages the Ghost's session and broadcasts.
 * No DOM imports.
 */
export class GhostController {
  private options: ControllerOptions;
  private ghostSession: GhostSession | null;
  private modem: GgwaveModem | null;
  private reassembler: ReturnType<typeof createReassembler> | null;
  private stopListen: (() => void) | null;
  private emitter: EventTarget;
  private round: number;
  private voteCount: number;
  private seenFingerprints: Set<string>;
  private banishPromise: { resolve: (candle: number) => void } | null;
  private earlyBanishTap: number | null;
  private previousEvent: Event | null;
  private broadcastController: BroadcastController | null;
  private disposed: boolean;

  constructor(options: ControllerOptions) {
    this.options = options;
    this.ghostSession = null;
    this.modem = null;
    this.reassembler = null;
    this.stopListen = null;
    this.emitter = new EventTarget();
    this.round = 0;
    this.voteCount = 0;
    this.seenFingerprints = new Set();
    this.banishPromise = null;
    this.earlyBanishTap = null;
    this.previousEvent = null;
    this.broadcastController = null;
    this.disposed = false;
  }

  /**
   * Wrapped play function that respects disposed flag.
   */
  private async play(samples: Float32Array): Promise<void> {
    if (this.disposed) {
      return;
    }
    return this.options.play(samples);
  }

  /**
   * Start the Ghost: create session, modem, listen for joins.
   */
  async start(): Promise<void> {
    // Create Ghost session
    this.ghostSession = await GhostSession.create(this.options.rng);

    // Create modem
    this.modem = await GgwaveModem.create({
      sampleRate: this.options.sampleRate,
      speed: 'fast',
      volume: 10,
    });

    // Create reassembler
    this.reassembler = createReassembler();

    // Start listening
    try {
      this.stopListen = await this.options.listen((samples: Float32Array) => {
        this.onSamples(samples);
      });
    } catch (error) {
      // Mic error: check if it's a MicError with code property
      let kind: 'mic-blocked' | 'mic-busy' = 'mic-blocked';
      if (error && typeof error === 'object' && 'code' in error) {
        const code = (error as { code: string }).code;
        if (code === 'busy') {
          kind = 'mic-busy';
        }
      }
      this.emit('error', { kind });
    }
  }

  /**
   * Begin the night: broadcast roles, then run the game loop.
   */
  async begin(): Promise<void> {
    if (!this.ghostSession || !this.modem) {
      throw new Error('begin called before start');
    }

    // Stop listening for joins
    if (this.stopListen) {
      this.stopListen();
      this.stopListen = null;
    }

    // Broadcast roles
    const hushRoles = this.ghostSession.buildHush(0, 'roles');
    const rolesResult = await this.ghostSession.buildRoles();
    if (!rolesResult.ok) {
      throw new Error(rolesResult.error);
    }

    this.broadcastController = broadcast(rolesResult.payload, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      cycles: 3,
      gapMs: 300,
      rng: this.options.rng,
      wait: this.options.wait,
      modem: this.modem,
      playAudio: (samples) => this.play(samples),
      hush: hushRoles,
    });

    try {
      await this.broadcastController.done;
    } catch (error) {
      // If disposed during broadcast, return quietly
      if (this.disposed) return;
      throw error;
    }
    if (this.disposed) return;

    this.emit('roles-sent', {});

    // Game loop
    while (true) {
      if (this.disposed) return;

      this.round += 1;

      // Check for winner before round starts
      const state = (this.ghostSession as any).state; // Access private state for winner check
      const w = winner(state, this.voteCount);
      if (w !== null) {
        // Broadcast end
        const hushEnd = this.ghostSession.buildHush(this.round, 'end');
        const endPayload = this.ghostSession.buildEnd(w, this.voteCount >= 2 && state.playerCount === 5);
        this.broadcastController = broadcast(endPayload, {
          kind: 0,
          flags: { compressed: false, locked: false, broadcast: true },
          cycles: 3,
          gapMs: 300,
          rng: this.options.rng,
          wait: this.options.wait,
          modem: this.modem,
          playAudio: (samples) => this.play(samples),
          hush: hushEnd,
        });
        try {
          await this.broadcastController.done;
        } catch (error) {
          // If disposed during broadcast, return quietly
          if (this.disposed) return;
          throw error;
        }
        if (this.disposed) return;

        this.emit('end', {
          winner: w,
          isDawn: this.voteCount >= 2 && state.playerCount === 5,
          roles: state.roles,
        });
        break;
      }

      // Pick event
      const event = pickEvent(this.round, this.previousEvent, this.options.rng);
      this.previousEvent = event;

      this.emit('round-start', { round: this.round, event });
      if (this.disposed) return;

      // Broadcast clue
      const hushClue = this.ghostSession.buildHush(this.round, 'clue');
      const cluePayload = await this.ghostSession.buildClue(this.round, event);
      this.broadcastController = broadcast(cluePayload, {
        kind: 0,
        flags: { compressed: false, locked: false, broadcast: true },
        cycles: 3,
        gapMs: 300,
        rng: this.options.rng,
        wait: this.options.wait,
        modem: this.modem,
        playAudio: (samples) => this.play(samples),
        hush: hushClue,
      });
      try {
        await this.broadcastController.done;
      } catch (error) {
        // If disposed during broadcast, return quietly
        if (this.disposed) return;
        throw error;
      }
      if (this.disposed) return;

      this.emit('clue-sent', { round: this.round });

      // Talk phase
      this.emit('talk-start', { duration: 60000 });
      await this.options.wait(60000);
      if (this.disposed) return;

      // Collect alive candles
      const alive: number[] = [];
      for (let i = 0; i < state.playerCount; i++) {
        if (!state.banished.has(i)) {
          alive.push(i);
        }
      }

      // Emit awaiting-banish right before creating promise
      this.emit('awaiting-banish', { round: this.round, alive });

      // Wait for banish, using earlyBanishTap if available
      let candle: number;
      if (this.earlyBanishTap !== null && alive.includes(this.earlyBanishTap)) {
        candle = this.earlyBanishTap;
        this.earlyBanishTap = null;
      } else {
        candle = await new Promise<number>((resolve) => {
          this.banishPromise = { resolve };
        });
      }
      if (this.disposed) return;

      // Broadcast reveal
      const hushReveal = this.ghostSession.buildHush(this.round, 'reveal');
      const revealPayload = this.ghostSession.buildReveal(candle);
      this.broadcastController = broadcast(revealPayload, {
        kind: 0,
        flags: { compressed: false, locked: false, broadcast: true },
        cycles: 3,
        gapMs: 300,
        rng: this.options.rng,
        wait: this.options.wait,
        modem: this.modem,
        playAudio: (samples) => this.play(samples),
        hush: hushReveal,
      });
      try {
        await this.broadcastController.done;
      } catch (error) {
        // If disposed during broadcast, return quietly
        if (this.disposed) return;
        throw error;
      }
      if (this.disposed) return;

      const revealedRole = state.roles[candle]!;
      this.emit('reveal-sent', { candle, role: revealedRole });

      this.voteCount += 1;

      // Check for winner after vote
      const wAfter = winner(state, this.voteCount);
      if (wAfter !== null || this.voteCount >= 2) {
        // Broadcast end
        const hushEnd = this.ghostSession.buildHush(this.round, 'end');
        const endPayload = this.ghostSession.buildEnd(
          wAfter ?? 'possessed',
          this.voteCount >= 2 && state.playerCount === 5
        );
        this.broadcastController = broadcast(endPayload, {
          kind: 0,
          flags: { compressed: false, locked: false, broadcast: true },
          cycles: 3,
          gapMs: 300,
          rng: this.options.rng,
          wait: this.options.wait,
          modem: this.modem,
          playAudio: (samples) => this.play(samples),
          hush: hushEnd,
        });
        try {
          await this.broadcastController.done;
        } catch (error) {
          // If disposed during broadcast, return quietly
          if (this.disposed) return;
          throw error;
        }
        if (this.disposed) return;

        this.emit('end', {
          winner: wAfter ?? 'possessed',
          isDawn: this.voteCount >= 2 && state.playerCount === 5,
          roles: state.roles,
        });
        break;
      }
    }
  }

  /**
   * Banish a player (called by Ghost holder).
   */
  banish(candle: number): void {
    if (!this.ghostSession) {
      return; // No session yet
    }

    const state = (this.ghostSession as any).state;
    if (!state) {
      return; // No state yet
    }

    // Ignore banished or unknown candles
    if (candle < 0 || candle >= state.playerCount || state.banished.has(candle)) {
      return;
    }

    if (this.banishPromise) {
      this.banishPromise.resolve(candle);
      this.banishPromise = null;
      this.earlyBanishTap = null; // Clear any stored tap
    } else {
      // Store for later use
      this.earlyBanishTap = candle;
    }
  }

  /**
   * Dispose the controller: stop listening, cancel broadcast, settle pending promises, dispose modems.
   * Safe to call multiple times. Never throws.
   */
  dispose(): void {
    if (this.disposed) {
      return; // Already disposed
    }

    this.disposed = true;

    // Stop listening
    if (this.stopListen) {
      try {
        this.stopListen();
      } catch {
        // Ignore errors
      }
      this.stopListen = null;
    }

    // Cancel broadcast in progress
    if (this.broadcastController) {
      try {
        this.broadcastController.cancel();
      } catch {
        // Ignore errors
      }
      this.broadcastController = null;
    }

    // Settle pending banish promise
    if (this.banishPromise) {
      try {
        // Resolve with -1 (invalid candle) to avoid hanging
        this.banishPromise.resolve(-1);
      } catch {
        // Ignore errors
      }
      this.banishPromise = null;
    }

    // Dispose modem to free WASM memory
    if (this.modem) {
      try {
        this.modem.dispose();
      } catch {
        // Ignore errors
      }
      this.modem = null;
    }
  }

  /**
   * Subscribe to typed events.
   */
  on<K extends keyof GhostControllerEvents>(
    event: K,
    handler: (data: GhostControllerEvents[K]) => void
  ): void {
    this.emitter.addEventListener(event, ((e: CustomEvent<GhostControllerEvents[K]>) => {
      handler(e.detail);
    }) as EventListener);
  }

  /**
   * Emit a typed event.
   */
  private emit<K extends keyof GhostControllerEvents>(
    event: K,
    data: GhostControllerEvents[K]
  ): void {
    this.emitter.dispatchEvent(new CustomEvent(event, { detail: data }));
  }

  /**
   * Process incoming audio samples.
   */
  private onSamples(samples: Float32Array): void {
    if (!this.modem || !this.reassembler || !this.ghostSession) {
      return;
    }

    for (const bytes of this.modem.feed(samples)) {
      const frame = decodeFrame(bytes);
      if (!frame) {
        continue;
      }

      const result = this.reassembler.feed(frame);
      if (result?.status === 'complete') {
        // Try to decode as join
        const joinResult = decodeJoin(result.payload);
        if (joinResult.ok) {
          const { publicKey } = joinResult.message;

          // Compute fingerprint (8-char hex from first 4 bytes of SHA-256)
          crypto.subtle.digest('SHA-256', new Uint8Array(publicKey)).then((hash) => {
            const hashArray = new Uint8Array(hash);
            const fingerprint = Array.from(hashArray.slice(0, 4))
              .map((b) => b.toString(16).padStart(2, '0'))
              .join('');

            if (this.seenFingerprints.has(fingerprint)) {
              return; // Duplicate
            }

            this.seenFingerprints.add(fingerprint);

            this.ghostSession!.addJoin(result.payload).then((addResult) => {
              if (addResult.ok) {
                this.emit('join', { candle: addResult.candle, fingerprint });
              }
            });
          });
        }
      }
    }
  }
}

/**
 * PlayerController: manages the player's session and receives broadcasts.
 * No DOM imports.
 */
export class PlayerController {
  private options: ControllerOptions;
  private playerSession: PlayerSession;
  private modem: GgwaveModem | null;
  private reassembler: ReturnType<typeof createReassembler> | null;
  private stopListen: (() => void) | null;
  private emitter: EventTarget;
  private round: number;
  private cluePhaseActive: boolean;
  private curseUsed: boolean;
  private cursePromise: Promise<void> | null;
  private challengeResult: Map<number, boolean>;
  private rolesTimeout: ReturnType<typeof setTimeout> | null;
  private disposed: boolean;

  constructor(options: ControllerOptions) {
    this.options = options;
    this.playerSession = new PlayerSession();
    this.modem = null;
    this.reassembler = null;
    this.stopListen = null;
    this.emitter = new EventTarget();
    this.round = 0;
    this.cluePhaseActive = false;
    this.curseUsed = false;
    this.cursePromise = null;
    this.challengeResult = new Map();
    this.rolesTimeout = null;
    this.disposed = false;
  }

  /**
   * Wrapped play function that respects disposed flag.
   */
  private async play(samples: Float32Array): Promise<void> {
    if (this.disposed) {
      return;
    }
    return this.options.play(samples);
  }

  /**
   * Start the player: make join, chirp it, listen for broadcasts.
   */
  async start(): Promise<void> {
    // Make join
    const { joinPayload } = await this.playerSession.makeJoin();

    // Split join into frames
    const split = splitPayload(joinPayload, {
      kind: 1,
      flags: { compressed: false, locked: false, broadcast: false },
      rng: () => Math.floor(this.options.rng() * 256),
    });
    if (!split.ok) {
      throw new Error(split.error);
    }

    // Play join frames (3 salted passes)
    const tempModems: GgwaveModem[] = [];
    for (const frame of split.frames) {
      for (let pass = 0; pass < 3; pass++) {
        if (this.disposed) {
          // Dispose any temp modems created so far
          for (const m of tempModems) {
            m.dispose();
          }
          return;
        }
        const resalted = resaltFrame(frame, Math.floor(this.options.rng() * 256));
        const modem = await GgwaveModem.create({
          sampleRate: this.options.sampleRate,
          speed: 'fast',
          volume: 10,
        });
        tempModems.push(modem);
        const encoded = modem.encode(resalted);
        if (!encoded.ok) {
          // Dispose temp modems before throwing
          for (const m of tempModems) {
            m.dispose();
          }
          throw new Error(encoded.error);
        }
        await this.play(encoded.samples);
        if (this.disposed) {
          // Dispose any temp modems created so far
          for (const m of tempModems) {
            m.dispose();
          }
          return;
        }
        await this.options.wait(300);
      }
    }

    // Dispose all temporary modems after join is complete
    for (const m of tempModems) {
      m.dispose();
    }

    this.emit('joined', {});

    // Create modem
    this.modem = await GgwaveModem.create({
      sampleRate: this.options.sampleRate,
      speed: 'fast',
      volume: 10,
    });

    // Create reassembler
    this.reassembler = createReassembler();

    // Set roles timeout
    this.rolesTimeout = setTimeout(() => {
      this.emit('error', { kind: 'no-roles' });
    }, 20000);

    // Start listening
    try {
      this.stopListen = await this.options.listen((samples: Float32Array) => {
        this.onSamples(samples);
      });
    } catch (error) {
      // Mic error: check if it's a MicError with code property
      let kind: 'mic-blocked' | 'mic-busy' = 'mic-blocked';
      if (error && typeof error === 'object' && 'code' in error) {
        const code = (error as { code: string }).code;
        if (code === 'busy') {
          kind = 'mic-busy';
        }
      }
      this.emit('error', { kind });
    }
  }

  /**
   * Submit challenge result.
   */
  submitChallenge(won: boolean): void {
    this.challengeResult.set(this.round, won);
  }

  /**
   * Play curse (only if cluePhaseActive && !curseUsed && role === 'Possessed').
   */
  async playCurse(): Promise<void> {
    if (!this.cluePhaseActive || this.curseUsed || !this.modem || this.disposed) {
      return;
    }

    const role = (this.playerSession as any).role; // Access private field
    if (role !== 'Possessed') {
      return;
    }

    this.curseUsed = true;

    // Loop: encode 3 random frames and play until cluePhaseActive becomes false or disposed
    this.cursePromise = (async () => {
      while (this.cluePhaseActive && !this.disposed) {
        for (let i = 0; i < 3; i++) {
          if (this.disposed) return;
          const randomBytes = crypto.getRandomValues(new Uint8Array(16));
          const encoded = this.modem!.encode(randomBytes);
          if (encoded.ok) {
            await this.play(encoded.samples);
          } else if (this.disposed) {
            // If disposed, return quietly
            return;
          }
          if (this.disposed) return;
        }
        await this.options.wait(100); // Small delay between bursts
        if (this.disposed) return;
      }
    })();
  }

  /**
   * Check if curse is available.
   */
  canCurse(): boolean {
    const role = (this.playerSession as any).role; // Access private field
    return this.cluePhaseActive && !this.curseUsed && role === 'Possessed';
  }

  /**
   * Dispose the controller: stop listening, stop curse, clear timeout, dispose modems.
   * Safe to call multiple times. Never throws.
   */
  dispose(): void {
    if (this.disposed) {
      return; // Already disposed
    }

    this.disposed = true;

    // Stop listening
    if (this.stopListen) {
      try {
        this.stopListen();
      } catch {
        // Ignore errors
      }
      this.stopListen = null;
    }

    // Stop curse (set cluePhaseActive to false to terminate the loop)
    if (this.cursePromise) {
      this.cluePhaseActive = false;
      this.cursePromise = null;
    }

    // Clear roles timeout
    if (this.rolesTimeout) {
      try {
        clearTimeout(this.rolesTimeout);
      } catch {
        // Ignore errors
      }
      this.rolesTimeout = null;
    }

    // Dispose modem to free WASM memory
    if (this.modem) {
      try {
        this.modem.dispose();
      } catch {
        // Ignore errors
      }
      this.modem = null;
    }
  }

  /**
   * Subscribe to typed events.
   */
  on<K extends keyof PlayerControllerEvents>(
    event: K,
    handler: (data: PlayerControllerEvents[K]) => void
  ): void {
    this.emitter.addEventListener(event, ((e: CustomEvent<PlayerControllerEvents[K]>) => {
      handler(e.detail);
    }) as EventListener);
  }

  /**
   * Emit a typed event.
   */
  private emit<K extends keyof PlayerControllerEvents>(
    event: K,
    data: PlayerControllerEvents[K]
  ): void {
    this.emitter.dispatchEvent(new CustomEvent(event, { detail: data }));
  }

  /**
   * Process incoming audio samples.
   */
  private onSamples(samples: Float32Array): void {
    if (!this.modem || !this.reassembler) {
      return;
    }

    for (const bytes of this.modem.feed(samples)) {
      const frame = decodeFrame(bytes);
      if (!frame) {
        continue;
      }

      const result = this.reassembler.feed(frame);
      if (result?.status === 'complete') {
        // Try each decoder
        this.tryDecodeMessage(result.payload);
      }
    }
  }

  /**
   * Try to decode a message with all decoders.
   */
  private tryDecodeMessage(payload: Uint8Array): void {
    // Try hush
    const hushResult = decodeHush(payload);
    if (hushResult.ok) {
      const { round, next } = hushResult.message;
      this.emit('hush', { round, next });
      if (next === 'clue') {
        this.cluePhaseActive = true;
      }
      return;
    }

    // Try roles
    const rolesResult = decodeRoles(payload);
    if (rolesResult.ok) {
      if (this.rolesTimeout) {
        clearTimeout(this.rolesTimeout);
        this.rolesTimeout = null;
      }

      this.playerSession.readRoles(payload).then((readResult) => {
        if (readResult.ok) {
          this.emit('role', {
            role: readResult.role,
            candle: readResult.candle,
            otherPossessed: readResult.otherPossessed,
          });
        }
      });
      return;
    }

    // Try clue
    const clueResult = decodeClue(payload);
    if (clueResult.ok) {
      const { round } = clueResult.message;
      this.round = round;

      this.playerSession.openClue(payload, round).then((readResult) => {
        if (readResult.ok) {
          const { clear, foggy } = readResult;

          this.emit('clue', { round, clear, foggy });

          this.cluePhaseActive = false;

          // Check if cursed
          if (this.playerSession.checkCursed(round)) {
            this.emit('cursed', { round });
          }
        }
      });
      return;
    }

    // Try reveal
    const revealResult = decodeReveal(payload);
    if (revealResult.ok) {
      const { candle, role } = revealResult.message;
      this.emit('reveal', { candle, role });
      this.cluePhaseActive = false;
      return;
    }

    // Try end
    const endResult = decodeEnd(payload);
    if (endResult.ok) {
      const { winner, roles, isDawn } = endResult.message;
      this.emit('end', { winner, roles, isDawn });
      return;
    }
  }
}
