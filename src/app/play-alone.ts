import type { GameState, Role, HushClue, RNG, ChallengeType, Event, GameResult } from '../game/types.js';
import type { ChallengeData, SongData, KnocksData, SpellData, FlameData, SigilData, LyingCandleData, WispsData } from '../game/challenges.js';
import type { Line } from '../game/bots.js';
import { assignRoles, winner, banish } from '../game/rules.js';
import { makeClues } from '../game/clues.js';
import { Bots, BOT_NAMES } from '../game/bots.js';
import { 
  generateSong, 
  generateKnocks, 
  generateSpell, 
  generateFlame, 
  generateSigil, 
  generateLyingCandle, 
  generateWisps,
  pickRitual,
} from '../game/challenges.js';
import { pickEvent, nightToEvent } from '../game/events.js';
import { ghostGreeting } from '../game/greeting.js';
import { loadMemory, defaultMemory } from '../game/memory.js';
import { GgwaveModem } from '../modem/index.js';
import { splitPayload, resaltFrame, decodeFrame, createReassembler } from '../protocol/index.js';
import { encodeClueBox, decodeClueBox, encodeClue, decodeClue } from '../game/messages.js';
import { makeClueBox } from '../game/session.js';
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
 * Options for PlayAloneController.
 */
export interface PlayAloneOptions {
  rng: RNG;
  wait: (ms: number) => Promise<void>;
  fast: boolean;
  forceRole?: 'human' | 'possessed';
  forcedEvent?: Event | null; // R48: force first event
  night?: number; // R48: night number for guaranteed twist
  lang?: 'en' | 'hi'; // R41: language for greeting
}

/**
 * Per-round clue record for end screen.
 */
export interface RoundClueRecord {
  round: number;
  seat: number;
  clues: HushClue[];
  blackout: boolean;
  cursed: boolean;
}

/**
 * Typed event map for PlayAloneController.
 */
export interface PlayAloneEvents {
  'greeting': { line: string }; // R41: Ghost's greeting at start
  'roles-assigned': { myRole: Role; names: string[]; roles: Role[] };
  'event': { event: Event | null };
  'challenge-start': { kind: ChallengeType; data: ChallengeData };
  'challenge-result': { won: boolean }; // Bug 3 fix
  'hush-start': { samples: Float32Array; sampleRate: number; sliceLengths: number[]; totalFrames: number; framesPerPass: number }; // FR11.3: add frame metadata
  'frame-heard': { pass: number; index: number; total: number; ok: boolean }; // FR11.2
  'message-complete': Record<string, never>; // FR11.4: emitted when first CRC-32 passes
  'sealed-boxes': { boxes: Array<{ seat: number; name: string; hex: string }>; opened: boolean }; // FR12.5
  'hush-end': Record<string, never>;
  'clue-ready': { clues: HushClue[]; won: boolean; cursed: boolean; reason: 'blackout' | 'lost' | null }; // Bug 2: add reason
  'truth': { clue: HushClue };
  'silence': { ms: number };
  'you-are-out': Record<string, never>;
  'talk-start': { duration: number };
  'bot-line': { bot: number; line: Line };
  'vote-start': Record<string, never>;
  'vote-cast': { from: number; to: number };
  'votes-tally': { votes: Array<{ from: number; to: number }>; chosen: number; tied: number[] }; // Bug 2 fix: add chosen and tied
  'tie': { seats: number[] };
  'reveal': { seat: number; role: Role };
  'round-start': { round: number }; // Fix bug 5: emitted at start of each round
  'end': { 
    winner: 'living' | 'possessed'; 
    stats: GameResult; 
    roundClues: RoundClueRecord[];
    votes: Map<number, number>; // R43: seat → vote count
    myVote: number | null; // R43: seat I voted for (-1 = abstain, null = was banished)
    possessedSeat: number; // R43: seat of the Possessed
  };
}

/**
 * Sample rate for the modem (48 kHz).
 */
const SAMPLE_RATE = 48000;

/**
 * Controller for Play alone mode (single-device game with 4 bots).
 *
 * The human is always seat 0; bots are seats 1-4.
 * Clues are encoded as JSON bytes, sent through the real modem in memory, and decoded.
 * The game loop runs until a winner is determined or 2 votes occur (R30 dawn rule).
 */
export class PlayAloneController {
  private state!: GameState;
  private bots!: Bots;
  private voteCount: number = 0;
  private curseUsed: boolean = false;
  private curser: number = -1;
  private wasCursed: boolean = false;
  private txModem!: GgwaveModem;
  private rxModem!: GgwaveModem;
  private options: PlayAloneOptions;
  private emitter: EventTarget;
  private resolveChallenge?: (won: boolean) => void;
  private resolveVote?: (target: number) => void;
  private resolveAcknowledge?: () => void;
  private skipRequested: boolean = false;
  private myClues: HushClue[] = [];
  private round: number = 0;
  private previousEvent: Event | null = null;
  private challengesWon: number = 0;
  private votesCorrect: number = 0;
  private talkSchedule: Array<{ delay: number; bot: number }> = [];
  private talkAbort: boolean = false;
  private youAreOutEmitted: boolean = false;
  // FR12.1: Key pairs and game ID for sealed boxes
  private gameId!: Uint8Array;
  private ghostKeyPair!: CryptoKeyPair;
  private seatKeys!: Array<{ keyPair: CryptoKeyPair; sharedKey: CryptoKey }>;
  private names!: string[];
  // FR12.6: Per-round clue records for end screen
  private roundClues: RoundClueRecord[] = [];
  // R41: Store greeting for memory update
  private greetingShown: string = '';
  // R43: Track human's vote and final votes
  private myVote: number | null = null;
  private lastVotes: Map<number, number> = new Map();
  // R42.3: Track last two ritual types to avoid repeats
  private lastTwo: ChallengeType[] = [];
  private disposed: boolean = false;

  constructor(options: PlayAloneOptions) {
    this.options = options;
    this.emitter = new EventTarget();
  }

  /**
   * Run the full game loop.
   */
  async start(): Promise<void> {
    // Initialize modems.
    const config = { sampleRate: SAMPLE_RATE, speed: 'fast' as const, volume: 10 };
    this.txModem = await GgwaveModem.create(config);
    this.rxModem = await GgwaveModem.create(config);

    // FR12.1: Create Ghost key pair and game ID
    this.ghostKeyPair = await createKeyPair();
    this.gameId = globalThis.crypto.getRandomValues(new Uint8Array(16));

    // FR12.1: Create seat key pairs and derive shared keys
    this.seatKeys = [];
    const ghostPublicKey = await exportPublicKey(this.ghostKeyPair);
    const ghostPublicKeyImported = await importPublicKey(ghostPublicKey);
    if (!ghostPublicKeyImported.ok) {
      throw new Error('Failed to import Ghost public key');
    }

    for (let i = 0; i < 5; i++) {
      const keyPair = await createKeyPair();
      const seatPublicKey = await exportPublicKey(keyPair);
      const seatPublicKeyImported = await importPublicKey(seatPublicKey);
      if (!seatPublicKeyImported.ok) {
        throw new Error(`Failed to import seat ${i} public key`);
      }
      const sharedKey = await deriveSharedKey(
        keyPair.privateKey,
        ghostPublicKeyImported.publicKey,
        this.gameId
      );
      this.seatKeys.push({ keyPair, sharedKey });
    }

    if (this.disposed) return;

    // Assign roles: human is seat 0, bots are seats 1-4.
    const result = assignRoles(5, this.options.rng);
    if (!result.ok) {
      throw new Error(result.error);
    }
    this.state = result.state;

    // Apply forceRole if specified (FR9.1).
    // Swap seat 0's role with a seat that has the forced role, ensuring exactly one Possessed.
    if (this.options.forceRole) {
      const roles = [...this.state.roles];
      if (this.options.forceRole === 'possessed') {
        // Find a seat that is Possessed (may be seat 0 already).
        const possessedIdx = roles.findIndex((r) => r === 'Possessed');
        if (possessedIdx !== -1 && possessedIdx !== 0) {
          // Swap seat 0 with the Possessed seat.
          const temp = roles[0]!;
          roles[0] = roles[possessedIdx]!;
          roles[possessedIdx] = temp;
        }
      } else {
        // forceRole === 'human', so seat 0 must be Living.
        // Find a seat that is Living (may be seat 0 already).
        const livingIdx = roles.findIndex((r) => r === 'Living');
        if (livingIdx !== -1 && livingIdx !== 0) {
          // Swap seat 0 with the Living seat.
          const temp = roles[0]!;
          roles[0] = roles[livingIdx]!;
          roles[livingIdx] = temp;
        }
      }
      this.state = { ...this.state, roles };
    }

    // Identify curser (the Possessed player).
    this.curser = this.state.roles.findIndex((r) => r === 'Possessed');

    // Initialize bots.
    const botSeats = [1, 2, 3, 4];
    this.bots = new Bots(this.state.roles, botSeats, this.options.rng);

    // Generate names.
    this.names = ['You', ...BOT_NAMES.slice(0, 4)];

    // R41: Generate and emit greeting
    const memory = defaultMemory(); // Will be loaded from UI in practice
    const lang = this.options.lang ?? 'en';
    this.greetingShown = ghostGreeting(memory, this.names, this.options.rng, lang);
    this.emit('greeting', { line: this.greetingShown });

    // Emit roles-assigned.
    this.emit('roles-assigned', { myRole: this.state.roles[0]!, names: this.names, roles: Array.from(this.state.roles) });

    // Wait for UI to acknowledge (HoldToSee onDone).
    await new Promise<void>((resolve) => {
      this.resolveAcknowledge = resolve;
    });
    
    if (this.disposed) return;

    // Game loop: rounds until winner.
    while (true) {
      if (this.disposed) return;
      
      this.round += 1;
      this.bots.newRound();

      // Check for winner before round starts.
      const w = winner(this.state, this.voteCount);
      if (w !== null) {
        // R43: Find possessed seat for end event
        const possessedSeat = this.state.roles.findIndex((r) => r === 'Possessed');
        
        this.emit('end', {
          winner: w,
          stats: {
            won: (w === 'living' && this.state.roles[0] === 'Living') || (w === 'possessed' && this.state.roles[0] === 'Possessed'),
            challengesWon: this.challengesWon,
            votesCorrect: this.votesCorrect,
          },
          roundClues: this.roundClues,
          votes: this.lastVotes,
          myVote: this.myVote,
          possessedSeat: possessedSeat,
        });
        // Dispose modems after game ends
        this.dispose();
        break;
      }

      // Pick event.
      // R48: Use night-based events if night is provided
      let event: Event | null;
      if (this.round === 1 && this.options.forcedEvent !== undefined) {
        // Use forced event for round 1
        event = this.options.forcedEvent;
      } else if (this.options.night !== undefined) {
        // Map night to event using nightToEvent
        event = nightToEvent(this.options.night, this.round, this.previousEvent, this.options.rng);
      } else {
        event = pickEvent(this.round, this.previousEvent, this.options.rng);
      }
      this.previousEvent = event;

      // Fix bug 5: Emit round-start for UI to clear arrows and reset tags.
      this.emit('round-start', { round: this.round });
      this.emit('event', { event });
      
      if (this.disposed) return;

      // Fix bug 5: Clear bot round state at start of each round.
      this.bots.newRound();

      if (event === 'truth') {
        // Ghost tells everyone one player is human.
        const living = Array.from({ length: 5 }, (_, i) => i).filter(
          (i) => this.state.roles[i] === 'Living' && !this.state.banished.has(i)
        );
        if (living.length > 0) {
          const idx = Math.floor(this.options.rng() * living.length);
          const truthTarget = living[idx]!;
          const truthClue: HushClue = { kind: 'human', a: truthTarget };
          this.bots.everyoneLearns(truthClue);
          this.emit('truth', { clue: truthClue });
        }
      }

      // If human is banished, skip challenge and clue, emit you-are-out once.
      if (this.state.banished.has(0)) {
        if (!this.youAreOutEmitted) {
          this.emit('you-are-out', {});
          this.youAreOutEmitted = true;
        }
        // No challenge, no clue, no vote for banished human. Bots still play.
      } else {
        // Challenge phase.
        const night = this.options.night ?? 1;
        const challengeKind = pickRitual(night, this.lastTwo, this.options.rng);
        // Update lastTwo: push new kind, keep only last 2
        this.lastTwo.push(challengeKind);
        if (this.lastTwo.length > 2) {
          this.lastTwo.shift();
        }
        
        const won = await this.runChallenge(challengeKind, night);
        if (won) {
          this.challengesWon += 1;
        }

        // Bug 3 fix: Emit challenge-result and wait for UI acknowledgement (R43.1)
        this.emit('challenge-result', { won });
        await new Promise<void>((resolve) => {
          this.resolveAcknowledge = resolve;
        });
        
        if (this.disposed) return;

        // Hush phase: generate and transmit clues.
        await this.generateClues(won, event);
      }
      
      if (this.disposed) return;

      // Talk phase.
      await this.talkPhase();
      
      if (this.disposed) return;

      // Vote phase.
      const banished = await this.votingPhase();
      
      if (this.disposed) return;

      // Reveal.
      const revealResult = this.state.roles[banished]!;
      this.emit('reveal', { seat: banished, role: revealResult });

      // Fix bug 4: Wait for UI to acknowledge (RevealScreen onDone -> acknowledge()).
      // The cinematic plays for at least 3 s even with ?fast.
      await new Promise<void>((resolve) => {
        this.resolveAcknowledge = resolve;
      });
      
      if (this.disposed) return;

      // Check if vote was correct.
      if (revealResult === 'Possessed') {
        this.votesCorrect += 1;
      }

      // Update state using banish().
      const banishResult = banish(this.state, banished);
      if (banishResult.ok) {
        this.state = banishResult.state;
      }

      this.voteCount += 1;

      // Check for winner after vote.
      const wAfter = winner(this.state, this.voteCount);
      if (wAfter !== null) {
        // R43: Find the Possessed seat
        const possessedSeat = this.state.roles.findIndex((r) => r === 'Possessed');
        
        this.emit('end', {
          winner: wAfter,
          stats: {
            won: (wAfter === 'living' && this.state.roles[0] === 'Living') || (wAfter === 'possessed' && this.state.roles[0] === 'Possessed'),
            challengesWon: this.challengesWon,
            votesCorrect: this.votesCorrect,
          },
          roundClues: this.roundClues,
          votes: this.lastVotes,
          myVote: this.myVote,
          possessedSeat: possessedSeat !== -1 ? possessedSeat : 0, // Should always be found
        });
        // Dispose modems after game ends
        this.dispose();
        break;
      }
    }
  }

  /**
   * Human says a line; bots hear() it and may reply or agree.
   */
  say(line: Line): void {
    this.bots.hear(0, line);

    // Bots may reply.
    if (line.kind === 'accuse') {
      const accused = line.target;
      const reply = this.bots.reply(accused, 0, this.aliveSet());
      if (reply) {
        this.wait(800).then(() => {
          this.emit('bot-line', { bot: accused, line: reply });
          this.bots.hear(accused, reply);
        });
      }

      const agreer = this.bots.agreer(accused, 0, this.aliveSet());
      if (agreer !== null) {
        this.wait(1600).then(() => {
          const agreeLine: Line = { kind: 'accuse', target: accused };
          this.emit('bot-line', { bot: agreer, line: agreeLine });
          this.bots.hear(agreer, agreeLine);
        });
      }
    }
  }

  /**
   * Possessed human curses (only during hush-start, once per game).
   */
  curse(): void {
    if (this.curseUsed || this.state.roles[0] !== 'Possessed') {
      return;
    }
    this.curseUsed = true;
  }

  /**
   * Submit challenge result.
   */
  submitChallenge(won: boolean): void {
    if (this.resolveChallenge) {
      this.resolveChallenge(won);
      this.resolveChallenge = undefined;
    }
  }

  /**
   * Submit vote.
   */
  submitVote(target: number): void {
    if (this.resolveVote) {
      this.resolveVote(target);
      this.resolveVote = undefined;
    }
  }

  /**
   * Abstain from voting (timeout). Resolves with -1 so bots decide alone.
   */
  abstain(): void {
    if (this.resolveVote) {
      this.resolveVote(-1);
      this.resolveVote = undefined;
    }
  }

  /**
   * Skip to vote phase early.
   */
  skipToVote(): void {
    this.skipRequested = true;
  }

  /**
   * Acknowledge that the UI has finished showing a held reveal (role or clue).
   * Called by HoldToSee onDone.
   */
  acknowledge(): void {
    if (this.resolveAcknowledge) {
      this.resolveAcknowledge();
      this.resolveAcknowledge = undefined;
    }
  }

  /**
   * Subscribe to typed events.
   */
  on<K extends keyof PlayAloneEvents>(
    event: K,
    handler: (e: PlayAloneEvents[K]) => void
  ): void {
    this.emitter.addEventListener(event, ((e: CustomEvent<PlayAloneEvents[K]>) => {
      handler(e.detail);
    }) as EventListener);
  }

  /**
   * Clean up modems and listeners.
   * Safe to call multiple times. Resolves any pending promises so nothing hangs.
   */
  dispose(): void {
    if (this.disposed) {
      return; // Already disposed
    }
    
    this.disposed = true;
    
    // Resolve any pending promises so they don't hang
    if (this.resolveAcknowledge) {
      this.resolveAcknowledge();
      this.resolveAcknowledge = undefined;
    }
    if (this.resolveChallenge) {
      this.resolveChallenge(false);
      this.resolveChallenge = undefined;
    }
    if (this.resolveVote) {
      this.resolveVote(0);
      this.resolveVote = undefined;
    }
    
    // Dispose modems to free WASM memory
    if (this.txModem) {
      this.txModem.dispose();
    }
    if (this.rxModem) {
      this.rxModem.dispose();
    }
  }

  /**
   * Emit a typed event.
   */
  private emit<K extends keyof PlayAloneEvents>(
    event: K,
    data: PlayAloneEvents[K]
  ): void {
    this.emitter.dispatchEvent(new CustomEvent(event, { detail: data }));
  }

  /**
   * Run a challenge and wait for the human's submission.
   * Updated for R42.4 to support all 7 ritual types.
   */
  private async runChallenge(kind: ChallengeType, night: number): Promise<boolean> {
    let data: ChallengeData;

    if (kind === 'song') {
      data = generateSong(this.options.rng);
    } else if (kind === 'knocks') {
      data = generateKnocks(this.options.rng);
    } else if (kind === 'spell') {
      data = generateSpell(night, this.options.rng);
    } else if (kind === 'flame') {
      data = generateFlame(night, this.options.rng);
    } else if (kind === 'sigil') {
      data = generateSigil(night, this.options.rng);
    } else if (kind === 'lying') {
      data = generateLyingCandle(night, this.options.rng);
    } else {
      // kind === 'wisps'
      data = generateWisps(night, this.options.rng);
    }

    this.emit('challenge-start', { kind, data });

    // Wait for human to submit result.
    return new Promise<boolean>((resolve) => {
      this.resolveChallenge = resolve;
    });
  }

  /**
   * Generate clues with real multiplayer sealed boxes (FR12.1-FR12.6).
   */
  private async generateClues(won: boolean, event: Event | null): Promise<void> {
    if (this.disposed) return;
    
    // FR12.2: Pick one blackoutTarget per round for all seats
    const alive = Array.from({ length: 5 }, (_, i) => i).filter((i) => !this.state.banished.has(i));
    const blackoutTarget = event === 'blackout' ? alive[Math.floor(this.options.rng() * alive.length)]! : null;

    // Bot curses: if Possessed bot (alive, not cursed yet), curse with 45% chance from round 1.
    let botCurses = false;
    if (
      !this.curseUsed &&
      this.curser !== 0 &&
      !this.state.banished.has(this.curser) &&
      this.round >= 1 &&
      this.options.rng() < 0.45
    ) {
      botCurses = true;
      this.curseUsed = true;
    }

    // Compute cursedSeats BEFORE broadcast (FR9: curser + both neighbors lose clues)
    const cursedSeats: number[] = [];
    if (botCurses || (this.curseUsed && this.state.roles[0] === 'Possessed')) {
      const curserSeat = botCurses ? this.curser : 0;
      const candidates = [(curserSeat + 4) % 5, curserSeat, (curserSeat + 1) % 5];
      for (const s of candidates) {
        if (!this.state.banished.has(s)) {
          cursedSeats.push(s);
        }
      }
    }

    // FR12.2: Build sealed box for every alive seat
    const players: Array<{ fingerprint: Uint8Array; sealedClues: Uint8Array; seat: number }> = [];
    
    for (let seat = 0; seat < 5; seat++) {
      if (!this.state.banished.has(seat)) {
        // Build clue box with makeClueBox
        const box = makeClueBox(this.state, seat, event, blackoutTarget, this.options.rng);
        
        // Encode the box
        const encodedBox = encodeClueBox(box);
        
        // Seal with seat's shared key and iv for this round
        const iv = await ivFor('clue', this.round, seat);
        const sealedClues = await seal(this.seatKeys[seat]!.sharedKey, iv, encodedBox);
        
        // Get fingerprint for this seat
        const seatPublicKey = await exportPublicKey(this.seatKeys[seat]!.keyPair);
        const fp = await fingerprint(seatPublicKey);
        
        players.push({ fingerprint: fp, sealedClues, seat });
      }
    }

    // FR12.2: Encode the multiplayer clue message
    const clueMessage = encodeClue(this.round, event, players);
    
    // Split and broadcast at speed 'fast'
    const split = splitPayload(clueMessage, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
    });
    if (!split.ok) {
      throw new Error(split.error);
    }

    // Build 3 passes with resalted frames
    const audioChunks: Float32Array[] = [];
    for (let pass = 0; pass < 3; pass++) {
      for (const frame of split.frames) {
        if (this.disposed) return; // Check before encode
        const resalted = resaltFrame(frame, Math.floor(this.options.rng() * 256));
        const encoded = this.txModem.encode(resalted);
        if (!encoded.ok) {
          // If disposed, return quietly; otherwise throw
          if (this.disposed) return;
          throw new Error(encoded.error);
        }
        audioChunks.push(encoded.samples);
      }
    }
    
    if (this.disposed) return;

    // Keep clean audio for human decoding
    const cleanAudio = this.concatenateAudio(audioChunks);
    
    // Build the final playback waveform (with curse noise if bot curses)
    let finalAudio: Float32Array = cleanAudio.slice(); // copy
    if (botCurses) {
      finalAudio = this.addCurseNoise(finalAudio);
    }

    // Store slice lengths for the UI
    const sliceLengths = audioChunks.map((c) => c.length);
    const totalFrames = split.frames.length * 3; // frames × 3 passes
    const framesPerPass = split.frames.length;

    // FR12.5: Compute sealed-boxes display once before broadcast (opened=false)
    const sealedBoxesDisplay = players.map((p) => ({
      seat: p.seat,
      name: this.names[p.seat]!,
      hex: Array.from(p.sealedClues.slice(0, 4))
        .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
        .join(' '),
    }));
    this.emit('sealed-boxes', { boxes: sealedBoxesDisplay, opened: false });

    // Emit hush-start with the noisy waveform (what the room hears)
    this.emit('hush-start', { 
      samples: finalAudio, 
      sampleRate: SAMPLE_RATE, 
      sliceLengths, 
      totalFrames,
      framesPerPass,
    });
    
    if (this.disposed) return;

    // Human decodes from clean audio UNLESS seat 0 is cursed
    const humanIsCursed = cursedSeats.includes(0);
    let decoderAudio = humanIsCursed ? finalAudio.slice() : cleanAudio.slice();

    // Progressive decode with early exit (Part E: spec 13)
    const reassembler = createReassembler();
    let decoded: Uint8Array | null = null;
    let sliceIndex = 0;
    let messageComplete = false;
    let passesPlayed = 0;
    let actualFramesPlayed = 0;

    for (let pass = 0; pass < 3; pass++) {
      passesPlayed = pass + 1;
      
      for (let frameIdx = 0; frameIdx < split.frames.length; frameIdx++) {
        if (this.disposed) return; // Check before processing each frame
        
        const sliceLength = audioChunks[pass * split.frames.length + frameIdx]!.length;
        const sliceStart = audioChunks.slice(0, pass * split.frames.length + frameIdx).reduce((sum, c) => sum + c.length, 0);
        
        // Task 33 fix 5: Wait for slice duration (use unscaled wait, ?fast doesn't shorten Ghost's voice)
        const sliceDuration = (sliceLength / SAMPLE_RATE) * 1000;
        await this.options.wait(sliceDuration);
        
        if (this.disposed) return; // Check after wait
        
        actualFramesPlayed++;

        // Check if human cursed during this wait
        const humanJustCursed = this.curseUsed && this.state.roles[0] === 'Possessed' && !this.wasCursed;
        if (humanJustCursed) {
          this.wasCursed = true;
          // From this moment on, mix curse noise into remaining slices for the human's decoder
          const remaining = decoderAudio.slice(sliceStart);
          const cursedRemaining = this.addCurseNoise(remaining);
          decoderAudio.set(cursedRemaining, sliceStart);
        }

        // Feed slice to decoder from decoderAudio (clean or noisy depending on cursedSeats)
        const slice = decoderAudio.slice(sliceStart, sliceStart + sliceLength);
        let frameOk = false;
        for (const bytes of this.rxModem.feed(slice)) {
          const frame = decodeFrame(bytes);
          if (frame) {
            frameOk = true;
            const result = reassembler.feed(frame);
            if (result?.status === 'complete' && !decoded) {
              decoded = result.payload;
              messageComplete = true;
              // FR11.4: Emit message-complete the moment CRC-32 passes
              this.emit('message-complete', {});
            }
          }
        }

        // Emit frame-heard (pass 0-indexed, index 0-indexed within pass, using actualFramesPlayed for total)
        this.emit('frame-heard', {
          pass,
          index: frameIdx,
          total: actualFramesPlayed, // Updated to reflect actual frames played so far
          ok: frameOk,
        });

        sliceIndex++;
      }
      
      // Part E: Exit early if message is complete after this pass
      if (messageComplete) {
        break;
      }
    }

    // If human cursed during the broadcast, update cursedSeats now (FR9.2)
    if (this.wasCursed && this.state.roles[0] === 'Possessed') {
      cursedSeats.length = 0; // Clear the array
      const candidates = [(0 + 4) % 5, 0, (0 + 1) % 5]; // Human is at seat 0
      for (const s of candidates) {
        if (!this.state.banished.has(s)) {
          cursedSeats.push(s);
        }
      }
    }

    // FR12.3: Human opens their box
    let receivedClues: HushClue[] = [];
    let clueReason: 'blackout' | 'lost' | null = null;

    if (decoded && !this.state.banished.has(0)) {
      const clueMsg = decodeClue(decoded);
      if (clueMsg.ok) {
        // Find human's box by fingerprint
        const humanPublicKey = await exportPublicKey(this.seatKeys[0]!.keyPair);
        const humanFingerprint = await fingerprint(humanPublicKey);
        
        const humanBox = clueMsg.message.players.find((p) =>
          p.fingerprint.every((b, i) => b === humanFingerprint[i])
        );

        if (humanBox) {
          // Open with human's key
          const humanIv = await ivFor('clue', this.round, 0);
          const opened = await open(this.seatKeys[0]!.sharedKey, humanIv, humanBox.sealedClues);
          
          if (opened.ok) {
            // Decode the box
            const boxResult = decodeClueBox(opened.plaintext);
            if (boxResult.ok) {
              // Pick clear or foggy based on challenge result
              const chosenClues = won ? boxResult.box.clear : boxResult.box.foggy;
              receivedClues = chosenClues;
              
              // FR12.5: Emit sealed-boxes again with opened=true right after human opens their box
              this.emit('sealed-boxes', { boxes: sealedBoxesDisplay, opened: true });
              
              if (chosenClues.length === 0 && blackoutTarget === 0) {
                clueReason = 'blackout';
              }
            } else {
              clueReason = 'lost';
            }
          } else {
            clueReason = 'lost';
          }
        } else {
          clueReason = 'lost';
        }
      } else {
        clueReason = 'lost';
      }
    } else if (!decoded && !this.state.banished.has(0)) {
      clueReason = 'lost';
    }

    // FR12.4: Bots open their own boxes
    if (decoded) {
      const clueMsg = decodeClue(decoded);
      if (clueMsg.ok) {
        for (let seat = 1; seat < 5; seat++) {
          if (!this.state.banished.has(seat) && !cursedSeats.includes(seat)) {
            const botPublicKey = await exportPublicKey(this.seatKeys[seat]!.keyPair);
            const botFingerprint = await fingerprint(botPublicKey);
            
            const botBox = clueMsg.message.players.find((p) =>
              p.fingerprint.every((b, i) => b === botFingerprint[i])
            );

            if (botBox) {
              const botIv = await ivFor('clue', this.round, seat);
              const botOpened = await open(this.seatKeys[seat]!.sharedKey, botIv, botBox.sealedClues);
              
              if (botOpened.ok) {
                const botBoxResult = decodeClueBox(botOpened.plaintext);
                if (botBoxResult.ok) {
                  // Bot picks clear or foggy (using same logic as today: won determines which half)
                  const botClue = won ? botBoxResult.box.clear[0] : botBoxResult.box.foggy[0];
                  if (botClue) {
                    this.bots.readClue(seat, botClue);
                  }
                }
              }
            }
          }
        }
      }
    }

    // Bots raise suspicion of cursed seats
    if (botCurses && cursedSeats.length > 0) {
      this.bots.cursed(cursedSeats, 0.5);
    }

    // FR12.6: Store per-round clue record
    for (let seat = 0; seat < 5; seat++) {
      if (!this.state.banished.has(seat)) {
        let seatClues: HushClue[] = [];
        
        if (seat === 0) {
          seatClues = receivedClues;
        } else if (decoded && !cursedSeats.includes(seat)) {
          const clueMsg = decodeClue(decoded);
          if (clueMsg.ok) {
            const seatPublicKey = await exportPublicKey(this.seatKeys[seat]!.keyPair);
            const seatFingerprint = await fingerprint(seatPublicKey);
            const seatBox = clueMsg.message.players.find((p) =>
              p.fingerprint.every((b, i) => b === seatFingerprint[i])
            );
            if (seatBox) {
              const seatIv = await ivFor('clue', this.round, seat);
              const seatOpened = await open(this.seatKeys[seat]!.sharedKey, seatIv, seatBox.sealedClues);
              if (seatOpened.ok) {
                const seatBoxResult = decodeClueBox(seatOpened.plaintext);
                if (seatBoxResult.ok) {
                  const seatClue = won ? seatBoxResult.box.clear[0] : seatBoxResult.box.foggy[0];
                  if (seatClue) {
                    seatClues = [seatClue];
                  }
                }
              }
            }
          }
        }
        
        this.roundClues.push({
          round: this.round,
          seat,
          clues: seatClues,
          blackout: blackoutTarget === seat,
          cursed: cursedSeats.includes(seat),
        });
      }
    }

    // FR12.5: Wait about 1200 ms so player sees the box open (uses this.wait so tests stay instant)
    await this.wait(1200);
    
    if (this.disposed) return;

    this.emit('hush-end', {});

    // Emit clue-ready
    this.emit('clue-ready', {
      clues: receivedClues,
      won,
      cursed: cursedSeats.includes(0),
      reason: clueReason,
    });

    // Wait for UI to acknowledge
    await new Promise<void>((resolve) => {
      this.resolveAcknowledge = resolve;
    });
    
    if (this.disposed) return;

    // Human reads their clues (for bot suspicion logic)
    for (const clue of receivedClues) {
      this.bots.readClue(0, clue);
    }
  }

  /**
   * Add curse noise: tile ghost-like ggwave bursts end-to-end to cover the whole signal at 1:1 mix.
   */
  private addCurseNoise(samples: Float32Array): Float32Array {
    if (this.disposed) return samples; // Return unchanged if disposed
    
    // Generate ghost-like bursts repeatedly to cover the whole signal.
    const dummyFrame = new Uint8Array(16).fill(0xaa); // Ghost-like pattern.
    const encoded = this.txModem.encode(dummyFrame);
    if (!encoded.ok) {
      // If disposed, return unchanged; otherwise throw
      if (this.disposed) return samples;
      throw new Error('Failed to encode curse burst');
    }
    const burst = encoded.samples;

    // Create mixed signal.
    const mixed = new Float32Array(samples.length);
    mixed.set(samples);

    // Tile the burst across the entire signal, 1:1 mix.
    let offset = 0;
    while (offset < mixed.length) {
      for (let i = 0; i < burst.length && offset + i < mixed.length; i++) {
        // 1:1 mix (equal amplitude).
        mixed[offset + i] = mixed[offset + i]! * 0.5 + burst[i]! * 0.5;
      }
      offset += burst.length;
    }

    return mixed;
  }

  /**
   * Talk phase: 35 seconds, bots speak at intervals.
   */
  private async talkPhase(): Promise<void> {
    const duration = 35_000;
    this.emit('talk-start', { duration });

    const alive = this.aliveSet();
    const botSeats = [1, 2, 3, 4].filter((s) => alive.has(s));

    // Build schedule of bot speech times (relative delays from start).
    const speakTimes: Array<{ time: number; bot: number }> = [];
    for (const bot of botSeats) {
      const speakCount = 1 + Math.floor(this.options.rng() * 2); // 1-2 times.
      for (let i = 0; i < speakCount; i++) {
        const time = this.options.rng() * duration;
        speakTimes.push({ time, bot });
      }
    }
    speakTimes.sort((a, b) => a.time - b.time);

    // Silence event: first 10 s nobody speaks.
    if (this.previousEvent === 'silence') {
      this.emit('silence', { ms: 10_000 });
      await this.wait(10_000);
      if (this.skipRequested || this.disposed) {
        this.skipRequested = false;
        return;
      }
    }

    // Execute schedule.
    let elapsed = 0;
    for (const { time, bot } of speakTimes) {
      const delay = time - elapsed;
      if (delay > 0) {
        await this.wait(delay);
        elapsed = time;
      }
      if (this.skipRequested || this.disposed) break;

      const line = this.bots.speak(bot, alive);
      this.emit('bot-line', { bot, line });
      this.bots.hear(bot, line);
    }

    // Wait for remaining time.
    if (!this.skipRequested && !this.disposed) {
      const remaining = duration - elapsed;
      if (remaining > 0) {
        await this.wait(remaining);
      }
    }

    this.skipRequested = false;
  }

  /**
   * Voting phase: wait for human vote, bots vote, return banished seat.
   */
  private async votingPhase(): Promise<number> {
    this.emit('vote-start', {});

    const alive = this.aliveSet();
    const votes: Map<number, number> = new Map();
    const voteList: Array<{ from: number; to: number }> = []; // R43: collect all votes

    // If human is alive, wait for their vote.
    if (alive.has(0)) {
      const humanVote = await new Promise<number>((resolve) => {
        this.resolveVote = resolve;
      });
      
      if (this.disposed) return 0;

      // R43: Track human's vote
      this.myVote = humanVote === -1 ? -1 : humanVote;

      // Validate human vote: must be alive, not self, not banished. -1 means abstain (timeout).
      if (humanVote !== -1 && alive.has(humanVote) && humanVote !== 0 && !this.state.banished.has(humanVote)) {
        this.emit('vote-cast', { from: 0, to: humanVote });
        voteList.push({ from: 0, to: humanVote }); // R43
        votes.set(humanVote, (votes.get(humanVote) ?? 0) + 1);
        await this.wait(500);
        if (this.disposed) return 0;
      }
      // If humanVote === -1, human abstained (timeout), so no vote is cast.
    } else {
      // R43: Human was banished, myVote is null
      this.myVote = null;
    }

    // Bots vote.
    for (const bot of [1, 2, 3, 4]) {
      if (this.disposed) return 0;
      if (alive.has(bot)) {
        const vote = this.bots.vote(bot, alive);
        this.emit('vote-cast', { from: bot, to: vote });
        voteList.push({ from: bot, to: vote }); // R43
        votes.set(vote, (votes.get(vote) ?? 0) + 1);
        await this.wait(400);
        if (this.disposed) return 0;
      }
    }

    // Bug 2 fix: Tally votes and determine chosen and tied BEFORE emitting
    let maxVotes = 0;
    for (const count of votes.values()) {
      if (count > maxVotes) {
        maxVotes = count;
      }
    }

    const tied: number[] = [];
    for (const [seat, count] of votes) {
      if (count === maxVotes) {
        tied.push(seat);
      }
    }

    let chosen: number;
    if (tied.length > 1) {
      // Tie: Ghost breaks it randomly among tied seats only.
      const idx = Math.floor(this.options.rng() * tied.length);
      chosen = tied[idx]!;
    } else {
      chosen = tied[0] ?? 0;
    }

    // R43: Emit votes-tally with chosen and tied
    this.emit('votes-tally', { votes: voteList, chosen, tied });
    await new Promise<void>((resolve) => {
      this.resolveAcknowledge = resolve;
    });
    
    if (this.disposed) return 0;

    // Bug 2 fix: Tie event removed (screen shows tie line if tied.length > 1)

    // R43: Store votes for end event
    this.lastVotes = votes;

    return chosen;
  }

  /**
   * Get set of alive (non-banished) seats.
   */
  private aliveSet(): Set<number> {
    const alive = new Set<number>();
    for (let i = 0; i < 5; i++) {
      if (!this.state.banished.has(i)) {
        alive.add(i);
      }
    }
    return alive;
  }

  /**
   * Concatenate audio chunks.
   */
  private concatenateAudio(chunks: Float32Array[]): Float32Array {
    const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const result = new Float32Array(totalLength);
    let offset = 0;
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.length;
    }
    return result;
  }

  /**
   * Wait helper that respects fast mode.
   */
  private async wait(ms: number): Promise<void> {
    const actualMs = this.options.fast ? ms / 8 : ms;
    await this.options.wait(actualMs);
  }
}
