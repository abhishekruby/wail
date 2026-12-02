import type { GameState, Role, HushClue, RNG, ChallengeType, Event, GameResult } from '../game/types.js';
import type { ChallengeData, SongData, KnocksData, CatchData } from '../game/challenges.js';
import type { Line } from '../game/bots.js';
import { assignRoles, winner, banish } from '../game/rules.js';
import { makeClues } from '../game/clues.js';
import { Bots, BOT_NAMES } from '../game/bots.js';
import { generateSong, generateKnocks, generateCatch, CHALLENGES } from '../game/challenges.js';
import { pickEvent } from '../game/events.js';
import { GgwaveModem } from '../modem/index.js';
import { splitPayload, resaltFrame, decodeFrame, createReassembler } from '../protocol/index.js';

/**
 * Options for PlayAloneController.
 */
export interface PlayAloneOptions {
  rng: RNG;
  wait: (ms: number) => Promise<void>;
  fast: boolean;
  forceRole?: 'human' | 'possessed';
}

/**
 * Typed event map for PlayAloneController.
 */
export interface PlayAloneEvents {
  'roles-assigned': { myRole: Role; names: string[]; roles: Role[] };
  'event': { event: Event | null };
  'challenge-start': { kind: ChallengeType; data: ChallengeData };
  'challenge-result': { won: boolean }; // Bug 3 fix
  'hush-start': { samples: Float32Array; sampleRate: number; sliceLengths: number[] }; // FR11.3: add sliceLengths
  'frame-heard': { pass: number; index: number; total: number; ok: boolean }; // FR11.2
  'hush-end': Record<string, never>;
  'clue-ready': { clues: HushClue[]; won: boolean; cursed: boolean; reason: 'blackout' | 'lost' | null }; // Bug 2: add reason
  'truth': { clue: HushClue };
  'silence': { ms: number };
  'you-are-out': Record<string, never>;
  'talk-start': { duration: number };
  'bot-line': { bot: number; line: Line };
  'vote-start': Record<string, never>;
  'vote-cast': { from: number; to: number };
  'tie': { seats: number[] };
  'reveal': { seat: number; role: Role };
  'round-start': { round: number }; // Fix bug 5: emitted at start of each round
  'end': { winner: 'living' | 'possessed'; stats: GameResult };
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

  constructor(options: PlayAloneOptions) {
    this.options = options;
    this.emitter = new EventTarget();
  }

  /**
   * Run the full game loop.
   */
  async start(): Promise<void> {
    // Initialize modems.
    const config = { sampleRate: SAMPLE_RATE, speed: 'normal' as const, volume: 10 };
    this.txModem = await GgwaveModem.create(config);
    this.rxModem = await GgwaveModem.create(config);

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
    const names = ['You', ...BOT_NAMES.slice(0, 4)];

    // Emit roles-assigned.
    this.emit('roles-assigned', { myRole: this.state.roles[0]!, names, roles: Array.from(this.state.roles) });

    // Wait for UI to acknowledge (HoldToSee onDone).
    await new Promise<void>((resolve) => {
      this.resolveAcknowledge = resolve;
    });

    // Game loop: rounds until winner.
    while (true) {
      this.round += 1;
      this.bots.newRound();

      // Check for winner before round starts.
      const w = winner(this.state, this.voteCount);
      if (w !== null) {
        this.emit('end', {
          winner: w,
          stats: {
            won: (w === 'living' && this.state.roles[0] === 'Living') || (w === 'possessed' && this.state.roles[0] === 'Possessed'),
            challengesWon: this.challengesWon,
            votesCorrect: this.votesCorrect,
          },
        });
        break;
      }

      // Pick event.
      const event = pickEvent(this.round, this.previousEvent, this.options.rng);
      this.previousEvent = event;

      // Fix bug 5: Emit round-start for UI to clear arrows and reset tags.
      this.emit('round-start', { round: this.round });
      this.emit('event', { event });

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
        const challengeKind = CHALLENGES[Math.floor(this.options.rng() * CHALLENGES.length)]!;
        const won = await this.runChallenge(challengeKind);
        if (won) {
          this.challengesWon += 1;
        }

        // Bug 3 fix: Emit challenge-result and wait 2s (respecting ?fast)
        this.emit('challenge-result', { won });
        await this.wait(2000);

        // Hush phase: generate and transmit clues.
        await this.generateClues(won, event);
      }

      // Talk phase.
      await this.talkPhase();

      // Vote phase.
      const banished = await this.votingPhase();

      // Reveal.
      const revealResult = this.state.roles[banished]!;
      this.emit('reveal', { seat: banished, role: revealResult });

      // Fix bug 4: Wait for UI to acknowledge (RevealScreen onDone -> acknowledge()).
      // The cinematic plays for at least 3 s even with ?fast.
      await new Promise<void>((resolve) => {
        this.resolveAcknowledge = resolve;
      });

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
        this.emit('end', {
          winner: wAfter,
          stats: {
            won: (wAfter === 'living' && this.state.roles[0] === 'Living') || (wAfter === 'possessed' && this.state.roles[0] === 'Possessed'),
            challengesWon: this.challengesWon,
            votesCorrect: this.votesCorrect,
          },
        });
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
   */
  dispose(): void {
    // ggwave cleanup would go here if needed.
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
   */
  private async runChallenge(kind: ChallengeType): Promise<boolean> {
    let data: ChallengeData;

    if (kind === 'song') {
      data = generateSong(this.options.rng);
    } else if (kind === 'knocks') {
      data = generateKnocks(this.options.rng);
    } else {
      data = generateCatch(this.options.rng);
    }

    this.emit('challenge-start', { kind, data });

    // Wait for human to submit result.
    return new Promise<boolean>((resolve) => {
      this.resolveChallenge = resolve;
    });
  }

  /**
   * Generate clues, encode through modem, emit with progressive decoding (FR11.3).
   */
  private async generateClues(won: boolean, event: Event | null): Promise<void> {
    // Generate clues for all alive players.
    const clues: Map<number, { clear: HushClue; foggy: HushClue }> = new Map();
    for (let i = 0; i < 5; i++) {
      if (!this.state.banished.has(i)) {
        clues.set(i, makeClues(this.state, i, this.options.rng));
      }
    }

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

    // Human's clues.
    let humanClues: HushClue[] = [];
    let clueReason: 'blackout' | 'lost' | null = null;

    if (this.state.banished.has(0)) {
      humanClues = [];
    } else {
      const humanClueData = clues.get(0)!;

      if (event === 'blackout') {
        const alive = Array.from({ length: 5 }, (_, i) => i).filter((i) => !this.state.banished.has(i));
        const blackoutTarget = alive[Math.floor(this.options.rng() * alive.length)]!;
        if (blackoutTarget === 0) {
          humanClues = [];
          clueReason = 'blackout';
        } else {
          humanClues = [won ? humanClueData.clear : humanClueData.foggy];
        }
      } else if (event === 'double' && won) {
        humanClues = [humanClueData.clear, humanClueData.foggy];
      } else {
        humanClues = [won ? humanClueData.clear : humanClueData.foggy];
      }
    }

    this.myClues = humanClues;

    // Encode the clue message (always the real clues, never JSON null).
    const clueBytes = new TextEncoder().encode(JSON.stringify(humanClues));
    const split = splitPayload(clueBytes, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
    });
    if (!split.ok) {
      throw new Error(split.error);
    }

    // Build 3 passes with resalted frames.
    const audioChunks: Float32Array[] = [];
    for (let pass = 0; pass < 3; pass++) {
      for (const frame of split.frames) {
        const resalted = resaltFrame(frame, Math.floor(this.options.rng() * 256));
        const encoded = this.txModem.encode(resalted);
        if (!encoded.ok) {
          throw new Error(encoded.error);
        }
        audioChunks.push(encoded.samples);
      }
    }

    let finalAudio = this.concatenateAudio(audioChunks);

    // Bot curse: mix noise before anything else.
    if (botCurses) {
      finalAudio = this.addCurseNoise(finalAudio);
    }

    // Clarification 1: If the human calls curse() during the broadcast, mix curse noise into every slice
    // that has not been fed yet. This is handled below in the progressive decode loop.
    
    // Store slice lengths for the UI.
    const sliceLengths = audioChunks.map((c) => c.length);

    // Emit hush-start with final mixed waveform and slice lengths.
    this.emit('hush-start', { samples: finalAudio, sampleRate: SAMPLE_RATE, sliceLengths });

    // Progressive decode: feed slices step by step, emit frame-heard for each.
    const reassembler = createReassembler();
    let decoded: Uint8Array | null = null;
    let sliceIndex = 0;

    for (let pass = 0; pass < 3; pass++) {
      for (let frameIdx = 0; frameIdx < split.frames.length; frameIdx++) {
        const sliceLength = audioChunks[pass * split.frames.length + frameIdx]!.length;
        const sliceStart = audioChunks.slice(0, pass * split.frames.length + frameIdx).reduce((sum, c) => sum + c.length, 0);
        const slice = finalAudio.slice(sliceStart, sliceStart + sliceLength);

        // Wait for this slice's audio duration (using the injected wait, respecting ?fast).
        const sliceDuration = (sliceLength / SAMPLE_RATE) * 1000;
        await this.wait(sliceDuration);

        // Clarification 1: Check if human cursed during this wait.
        // If so, mix curse noise into this slice and all remaining slices.
        const humanCursed = this.curseUsed && this.state.roles[0] === 'Possessed' && !this.wasCursed;
        if (humanCursed && sliceIndex === pass * split.frames.length + frameIdx) {
          this.wasCursed = true;
          // Mix curse noise into the remaining audio (from sliceStart to end).
          const remaining = finalAudio.slice(sliceStart);
          const cursedRemaining = this.addCurseNoise(remaining);
          finalAudio.set(cursedRemaining, sliceStart);
        }

        // Feed slice to decoder.
        let frameOk = false;
        for (const bytes of this.rxModem.feed(slice)) {
          const frame = decodeFrame(bytes);
          if (frame) {
            frameOk = true;
            const result = reassembler.feed(frame);
            if (result?.status === 'complete' && !decoded) {
              decoded = result.payload;
            }
          }
        }

        // Emit frame-heard (once per slice, ok only if CRC-16 passed).
        this.emit('frame-heard', {
          pass: pass + 1,
          index: frameIdx,
          total: split.frames.length * 3,
          ok: frameOk,
        });

        sliceIndex++;
      }
    }

    // Decide cursed status for this round.
    const cursed = botCurses || this.wasCursed;

    // Cursed seats: curser-1, curser, curser+1 (wrapping, alive only).
    const cursedSeats: number[] = [];
    if (cursed) {
      const candidates = [
        (this.curser + 4) % 5,
        this.curser,
        (this.curser + 1) % 5,
      ];
      for (const s of candidates) {
        if (!this.state.banished.has(s)) {
          cursedSeats.push(s);
        }
      }
    }

    // Bots in cursed seats do NOT read their clue.
    for (let i = 1; i < 5; i++) {
      if (!this.state.banished.has(i)) {
        const botClues = clues.get(i)!;
        const botClue = won ? botClues.clear : botClues.foggy;

        if (!cursedSeats.includes(i)) {
          this.bots.readClue(i, botClue);
        }
      }
    }

    // Bots raise suspicion of cursed seats.
    if (cursed && cursedSeats.length > 0) {
      this.bots.cursed(cursedSeats, 0.5);
    }

    // Parse clues.
    let receivedClues: HushClue[] = [];
    if (decoded) {
      try {
        const json = new TextDecoder().decode(decoded);
        const parsed = JSON.parse(json);
        receivedClues = (Array.isArray(parsed) ? parsed.filter((c: unknown) => c !== null) : []) as HushClue[];
      } catch {
        receivedClues = [];
        if (clueReason === null && humanClues.length > 0) {
          clueReason = 'lost';
        }
      }
    } else {
      if (clueReason === null && humanClues.length > 0) {
        clueReason = 'lost';
      }
    }

    this.emit('hush-end', {});

    // Emit clue-ready.
    this.emit('clue-ready', {
      clues: receivedClues,
      won,
      cursed: cursedSeats.includes(0),
      reason: clueReason,
    });

    // Wait for UI to acknowledge.
    await new Promise<void>((resolve) => {
      this.resolveAcknowledge = resolve;
    });

    // Human reads their clues.
    for (const clue of receivedClues) {
      this.bots.readClue(0, clue);
    }
  }

  /**
   * Add curse noise: tile ghost-like ggwave bursts end-to-end to cover the whole signal at 1:1 mix.
   */
  private addCurseNoise(samples: Float32Array): Float32Array {
    // Generate ghost-like bursts repeatedly to cover the whole signal.
    const dummyFrame = new Uint8Array(16).fill(0xaa); // Ghost-like pattern.
    const encoded = this.txModem.encode(dummyFrame);
    if (!encoded.ok) {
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
      if (this.skipRequested) {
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
      if (this.skipRequested) break;

      const line = this.bots.speak(bot, alive);
      this.emit('bot-line', { bot, line });
      this.bots.hear(bot, line);
    }

    // Wait for remaining time.
    if (!this.skipRequested) {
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

    // If human is alive, wait for their vote.
    if (alive.has(0)) {
      const humanVote = await new Promise<number>((resolve) => {
        this.resolveVote = resolve;
      });

      // Validate human vote: must be alive, not self, not banished.
      if (alive.has(humanVote) && humanVote !== 0 && !this.state.banished.has(humanVote)) {
        this.emit('vote-cast', { from: 0, to: humanVote });
        votes.set(humanVote, (votes.get(humanVote) ?? 0) + 1);
        await this.wait(500);
      }
    }

    // Bots vote.
    for (const bot of [1, 2, 3, 4]) {
      if (alive.has(bot)) {
        const vote = this.bots.vote(bot, alive);
        this.emit('vote-cast', { from: bot, to: vote });
        votes.set(vote, (votes.get(vote) ?? 0) + 1);
        await this.wait(400);
      }
    }

    // Tally votes: find max, then break ties randomly.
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

    let banished: number;
    if (tied.length > 1) {
      // Tie: Ghost breaks it randomly among tied seats only.
      this.emit('tie', { seats: tied });
      const idx = Math.floor(this.options.rng() * tied.length);
      banished = tied[idx]!;
    } else {
      banished = tied[0] ?? 0;
    }

    return banished;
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
