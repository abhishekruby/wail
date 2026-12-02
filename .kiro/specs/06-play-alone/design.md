# Design: 06-play-alone

## Overview

Play alone is a complete HUSH game on one device: 1 human player + 4 bots, full game loop, challenges, clues through the real modem, talk phase, voting, reveal, dawn rule, XP and badges. This is what judges play first on a laptop with no microphone.

## Architecture

### Module structure

```
src/
  game/
    rng.ts                  Seeded RNG (mulberry32) for deterministic tests
    bots.ts                 Bot suspicion logic, speak/vote/reply
    challenges.ts           Song, knocks, catch implementations
  app/
    play-alone.ts           Game controller, modem in memory, typed event emitter
  ui/
    PlayAlone.tsx           Main game screen (replaces placeholder)
    HushOverlay.tsx         HUSH ritual (R35)
    HoldToSee.tsx           Hold-to-reveal for role and clue
    ChallengeScreen.tsx     Song, knocks, catch UI
    RevealScreen.tsx        Cinematic reveal
    EndScreen.tsx           Winner, XP, badges, Play again
    sound.ts                Web Audio helpers
tests/
  app/
    R26.play-alone.test.ts  Full game with modem in memory, instant wait
  game/
    R28.challenges.prop.test.ts  Challenge win rules
    bots.prop.test.ts       Bot logic properties
    rng.test.ts             Seeded RNG tests
```

### Controller interface (testable, no real timers)

The controller takes options:
```ts
interface PlayAloneOptions {
  rng: RNG;                     // injected randomness (seeded for tests, Math.random for UI)
  wait: (ms: number) => Promise<void>; // injected timer (instant for tests, setTimeout for UI)
  fast: boolean;                // if true, divide all durations by 8 for rapid testing
  forceRole?: 'human' | 'possessed'; // force the human player's role (for testing and demos)
}
```

UI creates the controller:
```ts
const urlParams = new URLSearchParams(location.search);
const fast = urlParams.has('fast');
const forceRole = urlParams.get('role') as 'human' | 'possessed' | null;
const controller = new PlayAloneController({
  rng: Math.random,
  wait: (ms) => new Promise(r => setTimeout(r, fast ? ms / 8 : ms)),
  fast,
  forceRole: forceRole ?? undefined,
});
```

Tests create the controller:
```ts
const controller = new PlayAloneController({
  rng: seededRNG(42),
  wait: () => Promise.resolve(), // instant
  fast: false,
});
```

A whole night runs in well under 10 seconds with the instant wait.

### Typed events (no `any`)

Events use a type map:
```ts
interface PlayAloneEvents {
  'roles-assigned': { myRole: Role; names: string[] };
  'event': { event: Event | null };
  'challenge-start': { kind: ChallengeType; data: ChallengeData };
  'hush-start': { samples: Float32Array; sampleRate: number }; // play this through Web Audio
  'hush-end': {};
  'clue-ready': { clue: HushClue | null; won: boolean; cursed: boolean };
  'talk-start': { duration: number };
  'bot-line': { bot: number; line: Line };
  'vote-start': {};
  'vote-cast': { from: number; to: number };
  'reveal': { seat: number; role: Role };
  'end': { winner: 'living' | 'possessed'; stats: GameResult };
}

class PlayAloneController {
  on<K extends keyof PlayAloneEvents>(
    event: K,
    handler: (e: PlayAloneEvents[K]) => void
  ): void { /* ... */ }
}
```

No more `on(event: string, handler: (e: any) => void)`.

### Human player actions

The human can act:
- `say(line: Line)`: quick-say, Accuse (tap a name tag), Defend (tap who to blame), claim clue, fake clue (Possessed only). Bots hear() it and may reply or agree.
- `curse()`: Possessed human curses once per game during hush-start. Mixes ghost tones, marks 3 ring seats as cursed (curser-1, curser, curser+1 wrapping).

The UI shows quick-say buttons during talk:
- 🫵 Accuse (tap a name tag, calls `say({ kind: 'accuse', target })`)
- 🛡️ Defend me (tap who to blame, calls `say({ kind: 'defend', blame })`)
- 📜 Share clue (shows your clue in chat, calls `say({ kind: 'claim', s: myClue })`)
- 🎭 Fake a clue (Possessed only: tap who to frame, makes up a one-of clue, calls `say({ kind: 'claim', s: fakeClue })`)

The Hush overlay shows a "Curse" button (Possessed only, once per game). On tap, calls `controller.curse()` and plays ghost-like tones + glitch effect.

### Bot logic (pure, deterministic)

**Suspicion model:**

Each bot maintains a suspicion map: `sus[bot][seat]: number`. Initial value: `rng() * 1.5` (small random start).

**Trust function:**

```ts
trust(bot: number, speaker: number): number {
  return Math.max(0.15, 1 - this.sus[bot][speaker] / 5);
}
```

A bot trusts a speaker less when they suspect them more. Minimum trust is 0.15.

**Applying a statement:**

When a bot hears a claim, the bot applies it to their suspicion at weight `CLAIM_WEIGHT * trust(speaker)` (0.4 from the prototype).

```ts
private apply(bot: number, s: HushClue, w: number): void {
  const sus = this.sus[bot];
  const n = this.roles.length;
  switch (s.kind) {
    case 'human':
      sus[s.a] -= 3.5 * w;
      break;
    case 'one-of':
      for (const i of s.ids) if (i !== bot) sus[i] += (s.ids.length === 2 ? 1.3 : 0.8) * w;
      break;
    case 'next-to':
      for (const i of [(s.a + 1) % n, (s.a + n - 1) % n]) if (i !== bot) sus[i] += 0.8 * w;
      break;
    case 'same-side': {
      const avg = (sus[s.a] + sus[s.b]) / 2;
      sus[s.a] = sus[s.a] + (avg - sus[s.a]) * w;
      sus[s.b] = sus[s.b] + (avg - sus[s.b]) * w;
      break;
    }
  }
}
```

**Hearing a line:**

```ts
hear(speaker: number, line: Line): void {
  if (line.kind === 'accuse') {
    const key = `${speaker}>${line.target}`;
    if (this.said.has(key)) return; // already counted this accusation
    this.said.add(key);
  }

  for (const b of this.bots) {
    if (b === speaker || this.isPossessed(b)) continue;
    const w = this.trust(b, speaker);
    const sus = this.sus[b];

    if (line.kind === 'claim') {
      this.apply(b, line.s, CLAIM_WEIGHT * w);
    } else if (line.kind === 'accuse') {
      if (line.target === b) sus[speaker] += 1.6; // you accuse me? I suspect you
      else sus[line.target] += 1.1 * w;
    } else if (line.kind === 'trust') {
      sus[line.target] -= 0.8 * w;
    } else if (line.kind === 'defend') {
      sus[line.blame] += 0.6 * w;
      sus[speaker] -= 0.4 * w; // calm defence earns a little trust
    }
  }
}
```

**Bot speech:**

Human bots:
1. Share their clue once (if not shared yet, 80% chance)
2. Defend if under pressure (heat > 4, 50% chance)
3. Accuse the most suspected seat

Possessed bots:
1. Pick a scapegoat (the human everyone suspects most, excluding the Possessed)
2. Defend if under pressure (heat > 3, 70% chance)
3. Make up a clue framing the scapegoat (55% chance: one-of or next-to)
4. Accuse the scapegoat

**Vote:**

Each bot votes for the seat with the highest `suspicion + rng() * VOTE_NOISE` (1.6).

Possessed bots always vote for the scapegoat.

**Curse:**

When `cursed(seats, weight)` is called, all human bots raise suspicion of those seats by `weight`. This is the balance point: +0.5 makes the Curse a modest risk (42–44% Possessed win, vs 49% with no Curse, from the simulation in doc 12).

### Challenges (pure logic + UI integration)

**Song challenge:**

Setup:
```ts
const runes = [
  { sym: '☾', freq: 392 },
  { sym: '✶', freq: 494 },
  { sym: '☉', freq: 587 },
  { sym: '✦', freq: 740 },
];
const sequence = [0, 1, 2, 3].map(() => Math.floor(rng() * 4)); // 4 random runes
```

Play:
- Ghost plays each rune (tone at freq for 380 ms, 160 ms gap)
- Player taps them back
- Win if all match; fail on first mismatch or 9 s timeout

UI state machine:
```
Ready → 3-2-1 countdown → ghost plays → your turn → result
```

**Knocks challenge:**

Setup:
```ts
const count = 4 + Math.floor(rng() * 5); // 4 to 8
```

Play:
- Ghost knocks `count` times at random intervals (260–680 ms)
- Player picks from 3 choices: `[count - 1, count, count + 1]` shuffled
- Win if correct

**Catch challenge:**

Setup:
```ts
const appearances = 4;
```

Play:
- 4 spirit buttons appear one at a time (900 ms each, 250–650 ms gaps)
- Player taps each before it vanishes
- Win if at least 3 caught

**Integration with the controller:**

```ts
// In PlayAloneController:
async runChallenge(kind: ChallengeType): Promise<boolean> {
  this.emit('challenge-start', { kind, data: generateChallengeData(kind) });
  return new Promise((resolve) => {
    this.once('challenge-submit', (won: boolean) => resolve(won));
  });
}

// In UI:
controller.on('challenge-start', ({ kind, data }) => {
  navigate('challenge');
  showChallenge(kind, data, (won) => controller.submitChallenge(won));
});
```

### Play alone controller (no DOM)

**Event-driven API with typed events:**

```ts
class PlayAloneController {
  private emitter = new EventTarget();
  private state: GameState;
  private bots: Bots;
  private voteCount = 0;
  private curseUsed = false;
  private curser = -1;
  private wasCursed = false;
  private txModem: GgwaveModem;
  private rxModem: GgwaveModem;
  private options: PlayAloneOptions;

  constructor(options: PlayAloneOptions) {
    this.options = options;
  }

  async start(): Promise<void> {
    // Initialize modems
    this.txModem = await GgwaveModem.create({ sampleRate: 48000, speed: 'normal', volume: 10 });
    this.rxModem = await GgwaveModem.create({ sampleRate: 48000, speed: 'normal', volume: 10 });

    // 1. Assign roles
    const dealt = assignRoles(5, this.options.rng);
    if (!dealt.ok) throw new Error(dealt.error);
    this.state = dealt.state;

    // Force role if requested (for testing and demos)
    if (this.options.forceRole) {
      const target = this.options.forceRole === 'possessed' ? 'Possessed' : 'Living';
      const idx = this.state.roles.indexOf(target);
      if (idx !== -1 && idx !== 0) {
        // Swap human (0) with the first target found
        const temp = this.state.roles[0];
        this.state.roles[0] = this.state.roles[idx];
        this.state.roles[idx] = temp;
      }
    }

    this.bots = new Bots(this.state.roles, [1, 2, 3, 4], this.options.rng);
    const names = ['You', ...pickBotNames(4, this.options.rng)];
    this.emit('roles-assigned', { myRole: this.state.roles[0], names });

    // 2. Each round
    for (let round = 1; ; round++) {
      const event = pickEvent(round, this.lastEvent, this.options.rng);
      this.lastEvent = event;
      if (event) this.emit('event', { event });

      // Challenge
      const won = await this.runChallenge(CHALLENGES[(round - 1) % 3]);

      // Clues (human's clue goes through the real modem)
      await this.generateClues(won, event);

      // Talk
      await this.talkPhase();

      // Vote
      const out = await this.votingPhase();
      const res = banish(this.state, out);
      this.state = res.state;
      this.emit('reveal', { seat: out, role: res.role });

      this.voteCount++;
      const w = winner(this.state, this.voteCount);
      if (w) {
        this.emit('end', { winner: w, stats: { ... } });
        break;
      }
    }
  }

  say(line: Line): void {
    // Human says a line; bots hear it and may reply or agree
    this.bots.hear(0, line);
    this.emit('bot-line', { bot: 0, line }); // show in chat
    
    // If accusing, another bot might agree
    if (line.kind === 'accuse') {
      const agreer = this.bots.agreer(line.target, 0, this.aliveSet());
      if (agreer !== null) {
        this.emit('bot-line', { bot: agreer, line: { kind: 'accuse', target: line.target } });
      }
    }
    
    // If accused, the target might reply
    if (line.kind === 'accuse' && line.target !== 0) {
      const reply = this.bots.reply(line.target, 0, this.aliveSet());
      if (reply) {
        this.emit('bot-line', { bot: line.target, line: reply });
      }
    }
  }

  curse(): void {
    if (this.curseUsed || this.state.roles[0] !== 'Possessed') return;
    this.curseUsed = true;
    this.curser = 0;
    // The curse mixing happens in generateClues when encoding
  }

  private async generateClues(won: boolean, event: Event | null): Promise<void> {
    const alive = this.aliveSet();

    // Human's clue through the modem (real signal path)
    const myClue = makeClues(this.state, 0, this.options.rng)[won ? 'clear' : 'foggy'];
    const clueBytes = new TextEncoder().encode(JSON.stringify(myClue));

    // Split into frames with manifest + data, salt, whitening, CRC-16
    const split = splitPayload(clueBytes, { 
      kind: 0, 
      flags: { compressed: false, locked: false, broadcast: true } 
    });
    if (!split.ok) throw new Error(split.error);

    // Encode each frame with a random salt
    let samples: Float32Array | null = null;
    for (const frame of split.frames) {
      const saltedFrame = resaltFrame(frame, Math.floor(this.options.rng() * 256));
      const enc = this.txModem.encode(saltedFrame);
      if (!enc.ok) throw new Error(enc.error);
      
      // Concatenate samples (or take first for single frame)
      if (!samples) {
        samples = enc.samples;
      } else {
        const combined = new Float32Array(samples.length + enc.samples.length);
        combined.set(samples);
        combined.set(enc.samples, samples.length);
        samples = combined;
      }
    }

    // Curse logic: mix ghost tones at EQUAL amplitude (1:1, not 50%)
    this.wasCursed = false;
    const possessedSeat = this.state.roles.indexOf('Possessed');
    const shouldCurse = 
      !this.curseUsed && 
      possessedSeat !== 0 && 
      possessedSeat !== -1 &&
      alive.has(possessedSeat) && 
      this.options.rng() < 0.45;

    if (this.curser === 0 || shouldCurse) {
      if (shouldCurse) {
        this.curseUsed = true;
        this.curser = possessedSeat;
      }
      samples = this.addCurseNoise(samples!);
      this.wasCursed = true;
    }

    // Emit hush-start with real waveform so UI plays it
    this.emit('hush-start', { samples: samples!, sampleRate: 48000 });
    await this.options.wait(this.wasCursed ? 7000 : 6000); // curse adds ~1s

    // Decode: feed samples in 1024-sample chunks
    const reassembler = createReassembler();
    let receivedClue: HushClue | null = null;
    
    for (let i = 0; i < samples!.length; i += 1024) {
      const chunk = samples!.slice(i, i + 1024);
      for (const bytes of this.rxModem.feed(chunk)) {
        const frame = decodeFrame(bytes); // null if CRC-16 fails
        const result = frame && reassembler.feed(frame);
        if (result?.status === 'complete') {
          try {
            receivedClue = JSON.parse(new TextDecoder().decode(result.payload));
          } catch {
            receivedClue = null;
          }
          break;
        }
      }
      if (receivedClue) break;
    }

    this.emit('hush-end', {});
    this.emit('clue-ready', { clue: receivedClue, won, cursed: this.wasCursed });

    // Bots' clues (no modem, just RNG)
    for (const b of [1, 2, 3, 4]) {
      if (alive.has(b) && this.options.rng() < 0.5) {
        const bc = makeClues(this.state, b, this.options.rng)[this.options.rng() < 0.3 ? 'foggy' : 'clear'];
        this.bots.readClue(b, bc);
      }
    }

    // If curse happened, mark the 3 ring seats
    if (this.curser >= 0) {
      const n = this.state.playerCount;
      const cursedSeats = [
        (this.curser - 1 + n) % n,
        this.curser,
        (this.curser + 1) % n
      ].filter(s => alive.has(s));
      this.bots.cursed(cursedSeats, 0.5);
    }
  }

  private addCurseNoise(samples: Float32Array): Float32Array {
    // Generate 3 short ggwave bursts at random, 260 ms apart
    const noiseBursts: Float32Array[] = [];
    for (let k = 0; k < 3; k++) {
      const randomBytes = new Uint8Array(16);
      for (let i = 0; i < 16; i++) {
        randomBytes[i] = Math.floor(this.options.rng() * 256);
      }
      const noiseFrame = buildFrame({ 
        type: 1, 
        messageId: Math.floor(this.options.rng() * 65536), 
        seq: 0, 
        body: randomBytes 
      }).frame;
      const enc = this.txModem.encode(noiseFrame);
      if (enc.ok) noiseBursts.push(enc.samples);
    }

    // Mix noise into the signal at EQUAL amplitude (measurement: equal loudness blocks 10/10)
    const mixed = samples.slice();
    let offset = 0;
    for (const burst of noiseBursts) {
      for (let i = 0; i < burst.length && offset + i < mixed.length; i++) {
        mixed[offset + i] += burst[i]; // 1:1 mixing, not 0.5
      }
      offset += Math.floor(0.26 * 48000); // 260 ms between bursts
    }
    return mixed;
  }

  private async talkPhase(): Promise<void> {
    this.bots.newRound();
    const duration = 35; // seconds
    this.emit('talk-start', { duration });
    const alive = this.aliveSet();
    const talkers = [...alive].filter((i) => i !== 0);
    let elapsed = 0;
    let nextBot = 2; // first bot speaks at 2 s

    while (elapsed < duration) {
      if (this.skipRequested) break;
      if (elapsed >= nextBot && talkers.length > 0) {
        const b = talkers[Math.floor(this.options.rng() * talkers.length)];
        const line = this.bots.speak(b, alive);
        this.emit('bot-line', { bot: b, line });
        this.bots.hear(b, line);
        nextBot = elapsed + 4 + Math.floor(this.options.rng() * 3);
      }
      await this.options.wait(1000);
      elapsed++;
    }
  }

  private async votingPhase(): Promise<number> {
    this.emit('vote-start');
    const alive = this.aliveSet();
    
    // Wait for human vote
    const myVote = await new Promise<number>((resolve) => {
      this.resolveVote = resolve;
    });
    this.emit('vote-cast', { from: 0, to: myVote });

    // Bots vote
    const botOrder = [...alive].filter((i) => i !== 0);
    shuffle(botOrder, this.options.rng);
    for (const b of botOrder) {
      await this.options.wait(700);
      const v = this.bots.vote(b, alive);
      this.emit('vote-cast', { from: b, to: v });
    }

    // Count votes and pick winner (ties broken by RNG)
    const tally = new Map<number, number>();
    // ... tally logic from votes cast ...
    return pickWinner(tally, this.options.rng);
  }

  submitChallenge(won: boolean): void {
    this.resolveChallenge?.(won);
  }

  submitVote(target: number): void {
    this.resolveVote?.(target);
  }

  skipToVote(): void {
    this.skipRequested = true;
  }

  on<K extends keyof PlayAloneEvents>(
    event: K, 
    handler: (e: PlayAloneEvents[K]) => void
  ): void {
    this.emitter.addEventListener(event, handler as EventListener);
  }

  dispose(): void {
    // Clean up modems if needed
    this.emitter = null;
  }
}
```

### UI screens

**Main game screen (PlayAlone.tsx):**

```tsx
function PlayAlone({ navigate }: { navigate: (s: Screen) => void }) {
  const [phase, setPhase] = useState<'join' | 'role' | 'round' | 'reveal' | 'end'>('join');
  const [controller] = useState(() => new PlayAloneController());
  const tableRef = useRef<TableController | null>(null);

  useEffect(() => {
    const table = createTable({
      canvas: document.querySelector('canvas')!,
      players: 5,
      you: 0,
      calm: /* from settings */,
      level: /* voice level function */,
      onModeChange: (mode) => {
        if (mode === 'low-power') showNotice('Low-power mode enabled');
        if (mode === 'no-webgl') showNotice('WebGL unavailable, using 2D fallback');
      },
      onTagTap: (i) => { /* used for voting */ },
    });
    tableRef.current = table;

    controller.on('roles-assigned', ({ myRole }) => {
      setPhase('role');
    });

    controller.on('challenge-start', ({ kind, data }) => {
      showChallenge(kind, data, (won) => controller.submitChallenge(won));
    });

    controller.on('clue-ready', ({ clue, won, cursed }) => {
      showClue(clue, won, cursed);
    });

    controller.on('talk-start', ({ duration }) => {
      startTalk(duration);
    });

    controller.on('bot-line', ({ bot, line }) => {
      addChat(bot, lineText(line));
      table.figure(bot, 'talk');
    });

    controller.on('vote-start', () => {
      setPhase('vote');
    });

    controller.on('vote-cast', ({ from, to }) => {
      table.addArrow(from, to);
    });

    controller.on('reveal', ({ seat, role }) => {
      setPhase('reveal');
      showReveal(seat, role);
    });

    controller.on('end', ({ winner, stats }) => {
      setPhase('end');
      showEnd(winner, stats);
    });

    controller.start();

    return () => {
      table.dispose();
      controller.dispose();
    };
  }, []);

  return (
    <div class="game-screen">
      <canvas id="three" />
      <div id="labels" />
      <svg id="votes" />
      <div class="hud">
        <StepBar active={phase} />
        <StatusLine />
        <CluePanel />
        <Chat />
        <Actions />
      </div>
      {phase === 'role' && <HoldToSee kind="role" {...} />}
      {phase === 'reveal' && <RevealScreen {...} />}
      {phase === 'end' && <EndScreen {...} />}
    </div>
  );
}
```

**HoldToSee.tsx:**

```tsx
function HoldToSee({ kind, data, onDone }: { kind: 'role' | 'clue'; data: any; onDone: () => void }) {
  const { t } = useI18n();
  const [holding, setHolding] = useState(false);
  const [since, setSince] = useState(0);
  const stopHeart = useRef<(() => void) | null>(null);

  const down = (e: PointerEvent) => {
    e.preventDefault();
    setSince(performance.now());
    setHolding(true);
    stopHeart.current = heartLoop(() => 70, 0.7);
  };

  const up = () => {
    if (since && performance.now() - since >= 1000) {
      setHolding(false);
      stopHeart.current?.();
      onDone();
    } else {
      setHolding(false);
      stopHeart.current?.();
      setSince(0);
    }
  };

  return (
    <div class="hold-overlay">
      <div class={`fate ${holding ? 'open' : ''}`}>
        {holding && <FateContent kind={kind} data={data} />}
      </div>
      <button
        class={`seal ${holding ? 'holding' : ''}`}
        onPointerDown={down}
        onPointerUp={up}
      >
        {kind === 'role' ? t.holdToSeeRole : t.holdToSeeClue}
      </button>
    </div>
  );
}

function FateContent({ kind, data }: { kind: 'role' | 'clue'; data: any }) {
  if (kind === 'role') {
    const { role } = data;
    return (
      <>
        <div class={`big ${role === 'Possessed' ? 'red' : 'green'}`}>
          {role === 'Possessed' ? 'POSSESSED' : 'HUMAN'}
        </div>
        <p class="why">
          {role === 'Possessed'
            ? 'Keep it secret. Lie. Survive until dawn.'
            : 'One player is possessed. Catch them before dawn.'}
        </p>
      </>
    );
  } else {
    const { clue, cursed } = data;
    if (cursed) {
      return (
        <>
          <div class="big red clue">The Ghost's words were cursed.</div>
          <p class="why">
            A phone near you drowned out the Ghost. Whoever did it sits close to you.
          </p>
        </>
      );
    } else {
      return (
        <>
          <div class="big green clue">{clueWords(clue)}</div>
          <p class="why">Clues for humans are always true.</p>
        </>
      );
    }
  }
}
```

**ChallengeScreen.tsx:**

```tsx
function ChallengeScreen({ kind, data, onResult }: { kind: ChallengeType; data: any; onResult: (won: boolean) => void }) {
  const { t } = useI18n();
  const [state, setState] = useState<'ready' | 'countdown' | 'play' | 'result'>('ready');
  const [won, setWon] = useState(false);

  const start = async () => {
    setState('countdown');
    for (const n of ['3', '2', '1']) {
      showCountdown(n);
      tone(n === '1' ? 660 : 440, 0.15);
      await sleep(600);
    }
    setState('play');
    const result = await playChallenge(kind, data);
    setWon(result);
    setState('result');
  };

  useEffect(() => {
    if (state === 'result') {
      const timer = setTimeout(() => onResult(won), 1300);
      return () => clearTimeout(timer);
    }
  }, [state, won]);

  return (
    <div class="challenge-screen">
      <h2>{t.challengeTitles[kind]}</h2>
      {state === 'ready' && (
        <>
          <p class="rule">{t.challengeRules[kind]}</p>
          <button onClick={start}>{t.ready}</button>
        </>
      )}
      {state === 'countdown' && <Countdown />}
      {state === 'play' && <ChallengePlay kind={kind} data={data} />}
      {state === 'result' && (
        <p class={won ? 'ok' : 'bad'}>
          {won ? t.challengeWin : t.challengeLose}
        </p>
      )}
    </div>
  );
}
```

**RevealScreen.tsx:**

```tsx
function RevealScreen({ seat, role, calm, onDone }: { seat: number; role: Role; calm: boolean; onDone: () => void }) {
  const { t } = useI18n();
  const caught = role === 'Possessed';

  useEffect(() => {
    (async () => {
      droneTo(0.02, 0.6);
      await sleep(500);
      for (let k = 0; k < 3; k++) {
        heartbeat(0.6 + k * 0.2);
        await sleep(650 - k * 120);
      }
      await ghostVoice(3);
      if (caught) {
        scream();
        if (!calm) {
          document.body.classList.add('glitch');
          setTimeout(() => document.body.classList.remove('glitch'), 500);
        }
        sting(true);
      } else {
        sting(false);
      }
      await sleep(1800);
      blow();
      droneTo(0.2, 2);
      await sleep(900);
      onDone();
    })();
  }, []);

  return (
    <div class="reveal-screen">
      <div class={`verdict ${caught ? 'red' : 'green'}`}>
        {caught ? 'POSSESSED' : 'HUMAN'}
      </div>
    </div>
  );
}
```

**EndScreen.tsx:**

```tsx
function EndScreen({ winner, myRole, stats, navigate }: EndScreenProps) {
  const { t } = useI18n();
  const won = (winner === 'living') === (myRole === 'Living');
  const progress = loadProgress();
  const beforeXP = progress.xp;
  const gain = scoreGame(stats);
  progress.xp += gain;
  progress.gamesPlayed++;
  if (won) progress.gamesWon++;

  const badges = [];
  if (won && !progress.badges.includes('first-win')) {
    progress.badges.push('first-win');
    badges.push({ id: 'first-win', emoji: '🏆', text: t.badgeFirstWin });
  }
  // ... other badges ...

  saveProgress(progress);

  const level = levelFor(progress.xp);
  const levelUp = levelFor(beforeXP) < level;

  return (
    <div class="end-screen">
      <h1 class={`verdict ${winner === 'living' ? 'green' : 'red'}`}>
        {winner === 'living' ? t.humansWin : t.ghostWins}
      </h1>
      <p>{t.endLine}</p>
      <div class="roles">
        {/* show each player's role */}
      </div>
      <div class="xp">
        <p>{levelUp ? `${t.levelUp} ${level}` : `${t.level} ${level}`}</p>
        <p class="gain">+{gain} XP</p>
        <div class="bar" style={{ width: `${(progress.xp % 300) / 300 * 100}%` }} />
      </div>
      {badges.length > 0 && (
        <div class="badges">
          {badges.map((b) => (
            <div class="badge">{b.emoji} {b.text}</div>
          ))}
        </div>
      )}
      <p class="tease">{pick(t.teasers)}</p>
      <button onClick={() => location.reload()}>{t.playAgain}</button>
    </div>
  );
}
```

**HushOverlay.tsx (R35):**

```tsx
function HushOverlay({ onVoice, possessed, curseUsed }: { onVoice: () => Promise<void>; possessed: boolean; curseUsed: boolean }) {
  const { t } = useI18n();
  const [cursing, setCursing] = useState(false);

  const curse = () => {
    if (curseUsed) return;
    setCursing(true);
    // play ghost-like tones
    for (let k = 0; k < 3; k++) {
      setTimeout(() => ghostVoice(4), k * 260);
    }
    if (!calm) {
      document.body.classList.add('glitch');
      setTimeout(() => document.body.classList.remove('glitch'), 500);
    }
  };

  useEffect(() => {
    (async () => {
      vibrate(40);
      await sleep(700);
      await onVoice();
    })();
  }, []);

  return (
    <div class="hush-overlay on">
      <h2>🤫 HUSH</h2>
      <p>{t.hushSubtitle}</p>
      {possessed && !curseUsed && (
        <button id="hush-curse" onClick={curse}>
          {t.curse}
        </button>
      )}
    </div>
  );
}
```

### Sound module (src/ui/sound.ts)

Built on Web Audio, no library. Key functions:

```ts
export function startDrone(): void {
  // 55 Hz sawtooth oscillator, lowpass filter, gain
}

export function droneTo(level: number, seconds: number): void {
  // ramp drone gain to level over seconds
}

export function heartbeat(vol = 0.9): void {
  // two kick drum thumps (72 Hz → 36 Hz exponential ramp)
}

export function heartLoop(bpm: () => number, vol = 0.7): () => void {
  // looping heartbeat, returns stop function
}

export function tone(freq: number, duration: number): void {
  // triangle oscillator
}

export function knock(): void {
  // kick drum + filtered noise burst
}

export function tick(): void {
  // short bandpass-filtered noise
}

export async function ghostVoice(bodyBytes: number): Promise<void> {
  // build a random Wail frame, encode, play samples
  const modem = await GgwaveModem.create({ sampleRate: 48000, speed: 'normal', volume: 10 });
  const frame = buildFrame({ type: 1, messageId: 0, seq: 1, body: randomBytes(bodyBytes) }).frame;
  const enc = modem.encode(frame);
  await playSamples(enc.samples);
}

export function blow(): void {
  // lowpass-filtered noise, fade out (candle extinguish)
}

export function sting(dark: boolean): void {
  // chord (dark: minor with bass, bright: major with high)
}

export function scream(): void {
  // falling shriek (1300 Hz → 140 Hz sawtooth + bandpass noise)
}

export function vibrate(pattern: number | number[]): void {
  if (!calm && navigator.vibrate) navigator.vibrate(pattern);
}

function playSamples(samples: Float32Array): Promise<void> {
  const ctx = getAudioContext();
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.getChannelData(0).set(samples);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  return new Promise((resolve) => {
    src.onended = () => resolve();
    src.start();
  });
}
```

### Progress storage (localStorage)

```ts
interface Progress {
  xp: number;
  gamesPlayed: number;
  gamesWon: number;
  consecutiveCorrectVotes: number;
  gamesWonAsPossessed: number;
  songChallengesWon: number;
  badges: string[];
}

const KEY = 'hush.progress.v1';

function loadProgress(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '');
    if (typeof p.xp === 'number') return p;
  } catch {}
  return { xp: 0, gamesPlayed: 0, gamesWon: 0, consecutiveCorrectVotes: 0, gamesWonAsPossessed: 0, songChallengesWon: 0, badges: [] };
}

function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
}
```

## Test strategy

### R26: Full game with modem in memory

```ts
// tests/app/R26.play-alone.test.ts
test('R26: full game with modem in memory, curse makes human clue fail', async () => {
  const seed = 42;
  const rng = seededRNG(seed);
  const controller = new PlayAloneController(rng);

  const events: any[] = [];
  controller.on('*', (e) => events.push(e));

  await controller.start();

  // Assert: 5 players assigned
  expect(events.find((e) => e.type === 'roles-assigned')).toBeDefined();

  // Assert: human's clue arrives through modem (decoded bytes match encoded bytes)
  const clueEvents = events.filter((e) => e.type === 'clue-ready');
  expect(clueEvents.length).toBeGreaterThan(0);

  // Assert: when a Possessed bot curses, human's clue decode fails for that round only
  const cursedRound = clueEvents.find((e) => e.cursed === true);
  if (cursedRound) {
    expect(cursedRound.clue).toBeNull();
  }

  // Assert: after 2 votes, game ends with a winner
  const endEvent = events.find((e) => e.type === 'end');
  expect(endEvent).toBeDefined();
  expect(endEvent.winner).toMatch(/living|possessed/);
  expect(endEvent.voteCount).toBe(2);

  // Assert: XP calculated correctly
  const xp = scoreGame(endEvent.stats);
  expect(xp).toBeGreaterThan(50);
});
```

### R28: Challenge win rules (property test)

```ts
// tests/game/R28.challenges.prop.test.ts
import fc from 'fast-check';

test('R28: song challenge win check', () => {
  fc.assert(
    fc.property(fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 4, maxLength: 4 }), (sequence) => {
      // Win only if input matches exactly
      expect(checkSong(sequence, sequence)).toBe(true);
      const wrong = [...sequence];
      wrong[0] = (wrong[0] + 1) % 4;
      expect(checkSong(sequence, wrong)).toBe(false);
    }),
    { numRuns: 300 }
  );
});

test('R28: knocks challenge win check', () => {
  fc.assert(
    fc.property(fc.integer({ min: 4, max: 8 }), (count) => {
      expect(checkKnocks(count, count)).toBe(true);
      expect(checkKnocks(count, count + 1)).toBe(false);
    }),
    { numRuns: 300 }
  );
});

test('R28: catch challenge win check', () => {
  fc.assert(
    fc.property(fc.array(fc.boolean(), { minLength: 4, maxLength: 4 }), (attempts) => {
      const caught = attempts.filter((x) => x).length;
      expect(checkCatch(4, caught)).toBe(caught >= 3);
    }),
    { numRuns: 300 }
  );
});
```

### Bots property test

```ts
// tests/game/bots.prop.test.ts
import fc from 'fast-check';

test('bots: accusations counted once per speaker and target per round', () => {
  fc.assert(
    fc.property(fc.integer({ min: 0, max: 4 }), fc.integer({ min: 0, max: 4 }), (speaker, target) => {
      const bots = new Bots(['Living', 'Living', 'Living', 'Living', 'Possessed'], [1, 2, 3, 4], Math.random);
      const before = bots['sus'][1][target];
      bots.hear(speaker, { kind: 'accuse', target });
      const after1 = bots['sus'][1][target];
      bots.hear(speaker, { kind: 'accuse', target });
      const after2 = bots['sus'][1][target];
      expect(after1).toBeGreaterThan(before);
      expect(after2).toBe(after1); // second accusation does not add more
      bots.newRound();
      bots.hear(speaker, { kind: 'accuse', target });
      const after3 = bots['sus'][1][target];
      expect(after3).toBeGreaterThan(after2); // new round, counts again
    }),
    { numRuns: 300 }
  );
});

test('bots: a bot never votes for itself', () => {
  fc.assert(
    fc.property(fc.integer({ min: 0, max: 4 }), (bot) => {
      const bots = new Bots(['Living', 'Living', 'Living', 'Living', 'Possessed'], [1, 2, 3, 4], Math.random);
      const alive = new Set([0, 1, 2, 3, 4]);
      const vote = bots.vote(bot, alive);
      expect(vote).not.toBe(bot);
    }),
    { numRuns: 300 }
  );
});

test('bots: a Possessed bot curses at most once', () => {
  // Track curse calls, assert at most 1
});
```

## Open questions

1. **Should bot names be randomized on every game, or use a fixed list per session?**  
   → Randomize every game. Each Play again reloads the page, so names are always fresh.

2. **Should the Curse button disable after use, or just hide?**  
   → Hide it. The possessed player knows they cursed; they don't need a visual reminder.

3. **Should the reveal animation play the same way in calm mode?**  
   → Yes, but no flashing, no camera shake, no glitch effect. The text and sound still play.

4. **How to handle portrait vs landscape for the table?**  
   → The table spec (07) already handles this. The UI adapts the HUD layout (chat below on portrait, side panel on landscape).

## Implementation notes

- Keep the prototype's pacing: 35 s talk, 10 s challenges, 3 heartbeats before reveal.
- The modem test proves R26: the protocol works without a mic or network.
- Judges see this first. The first 30 seconds decide if they keep playing: Title → Play alone → How to play (skippable) → Role reveal → Challenge → Clue. That is the critical path.
- Write fresh code; do not copy-paste from `spikes/`. Use the spikes as a reference for pacing, bot logic, and challenge flow only.

## Task 31: Fix three bugs (black table, empty clue, no challenge result)

**Black table fix:**
- Always render the table container, never conditionally unmount it.
- Loading screen is an overlay (position absolute, z-index 50) on top.
- After `createTable` returns, assert `tableRef.current !== null`.

**Empty clue fix:**
- Add `reason: 'blackout' | 'lost' | null` to `'clue-ready'` event.
- Controller sets reason when emitting:
  - Blackout target is seat 0: `reason: 'blackout'`
  - CRC-32 fails or decode fails: `reason: 'lost'`
  - Otherwise: `reason: null`
- HoldToSee checks `clues.length === 0`; if true, show Ghost line (`t.clueEmptyBlackout` or `t.clueEmptyLost`).

**Challenge result fix:**
- Emit `'challenge-result'` with `{ won: boolean }` after `submitChallenge(won)` is called.
- Wait 2 s (via `this.wait(2000)`).
- UI shows overlay with result text (green if won, muted if lost).
- Calm mode: no animation.

## Task 32: See the sound (spectrogram, frame chips, progressive decoding)

**Spectrogram:**
- `sound.ts`: when `playSamples(samples)` is called, connect buffer source to analyser before master gain.
- Export `getPlaybackAnalyser(): AnalyserNode | null`.
- HushOverlay: on mount, if analyser exists, draw scrolling canvas (green phosphor, 300×120 px).
- Each frame: `analyser.getByteFrequencyData(dataArray)`, draw bars, scroll left 2 px.
- Calm mode: static progress bar (animated width 0% → 100% over broadcast duration).

**Frame chips:**
- HushOverlay shows `frames × 3` chips (12px squares, 4px gap).
- Controller emits `'frame-heard'` events as frames decode.
- Each chip lights up: green if ok, red if fail.

**Progressive decoding:**
- Controller builds the final mixed waveform (clean audio, with curse noise mixed in if the human calls `curse()` before decode starts).
- Split the waveform into slices at frame boundaries.
- Emit `'hush-start'` with `{ samples: finalMixedWaveform, sampleRate, sliceLengths: number[] }` (lengths in samples).
- Loop over slices of the final mixed audio:
  - Wait for slice's audio duration.
  - Feed slice to `rxModem.feed`.
  - Emit `'frame-heard'` once per slice: ok is true only if that slice produced a frame whose CRC-16 passed. A slice that decodes nothing still emits `{ ok: false }`. The count is always `frames × 3`.
  - Continue until all 3 passes are done (never stop early).
  - Remember the payload from the first complete reassembly; ignore later completions.
- Emit `'clue-ready'` after the last slice is fed.

**Message complete:**
- Show "Message complete. CRC-32 ✓" (green).
- Show "Opening your sealed box…".
- Wait 500 ms, hide HUSH overlay, show HoldToSee.

## Task 33: One scream, five secrets (real multiplayer message)

**Key pairs at start:**
- Create Ghost key pair.
- Create 5 seat key pairs (human + 4 bots).
- Derive shared keys for each seat.

**Build boxes each round:**
- Pick one blackoutTarget per round for all seats.
- For each alive seat:
  - Generate clear and foggy clues.
  - Build clue box with `makeClueBox(state, seat, event, blackoutTarget, rng)` (returns a box object).
  - Encode the box with `encodeClueBox(box)` (returns bytes).
  - Seal bytes with seat's shared key (`iv = ivFor('clue', round, seat)`).
- Fingerprint is `fingerprint()` from keyx (same as GhostSession).
- Encode clue message with `encodeClue`.
- Broadcast through modem (speed 'fast').

**Human opens their box:**
- Parse clue message with `decodeClue`.
- Find human's box by fingerprint.
- Open with human's shared key (`iv = ivFor('clue', round, 0)`).
- Decode box with `decodeClueBox(plaintext)`.
- Pick clear or foggy based on challenge result.

**Bots open their boxes:**
- Loop through bots.
- Find box by fingerprint.
- Open with bot's shared key (`iv = ivFor('clue', round, seat)`).
- Decode box with `decodeClueBox`.
- Pick clear or foggy (keep today's rule in play-alone.ts; do not invent new 70% rule).
- Call `bots.readClue(bot, chosenClue)`.

**HUSH overlay shows locked boxes:**
- Controller emits `'sealed-boxes'` event with `{ boxes: Array<{ seat, hex }>, opened }` (hex = first 4 bytes of ciphertext).
- Row of 5 boxes: name, ciphertext hex, LockIcon from `src/ui/icons.ts`.
- When human's box opens: "Opened with your key".
- Other boxes stay locked: "Only [Name]'s phone can open this".

**End screen reveals all:**
- Controller keeps per-round record `{ round, seat, clues, blackout, cursed }` and includes it in `'game-end'` event.
- New section: "What the Ghost told each phone".
- For each round: round number, 5 rows (seat name, the clue that seat actually read).
