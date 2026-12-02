# Tasks: 06-play-alone

## Pure game logic first (no DOM, testable in Node)

### 1. ✅ Create seeded RNG helper `src/game/rng.ts` (FR0)

**Files:** `src/game/rng.ts`, `tests/game/rng.test.ts`  
**Requirements:** FR0.1–FR0.4

- ✅ Create `src/game/rng.ts` with `seededRNG(seed: number): RNG` using mulberry32 algorithm
- ✅ Export function that returns deterministic pseudo-random values in [0, 1)
- ✅ Write test: same seed produces same sequence, different seeds produce different first values, all outputs in [0, 1)
- ✅ Run with `npx vitest run tests/game/rng.test.ts`

### 2. ✅ Extend `src/game/challenges.ts` with full implementations (FR2, R28)

**Files:** `src/game/challenges.ts`, `src/game/types.ts`  
**Requirements:** FR2.1–FR2.5, R28

- ✅ Remove stub implementations of `checkSong`, `checkKnocks`, `checkCatch`
- ✅ Add song challenge:
  - Export `type SongData = { sequence: number[] }` (4 indices 0–3)
  - `generateSong(rng: RNG): SongData` returns random 4-rune sequence
  - `checkSong(data: SongData, input: number[]): boolean` returns true only if input matches sequence exactly
- ✅ Add knocks challenge:
  - Export `type KnocksData = { count: number }` (4–8)
  - `generateKnocks(rng: RNG): KnocksData` returns random count
  - `checkKnocks(data: KnocksData, input: number): boolean` returns true only if input === count
- ✅ Add catch challenge:
  - Export `type CatchData = { targets: number }` (always 4)
  - `generateCatch(rng: RNG): CatchData` returns `{ targets: 4 }`
  - `checkCatch(data: CatchData, caught: number): boolean` returns true if caught >= 3
- ✅ Add `export const CHALLENGES: ChallengeType[] = ['song', 'knocks', 'catch']`
- ✅ Keep functions pure and synchronous (no async, no DOM)

### 3. ✅ Write property tests for challenges (FR5.3, R28)

**Files:** `tests/game/R28.challenges.prop.test.ts`  
**Requirements:** FR5.3, R28

- ✅ Import `fast-check` and challenge functions
- ✅ Song test: generate random sequence, assert win only if input matches exactly
- ✅ Knocks test: generate random count, assert win only if input === count
- ✅ Catch test: generate random attempts, assert win if caught >= 3
- ✅ Each test: `numRuns: 300`
- ✅ Run with `npx vitest run tests/game/R28.challenges.prop.test.ts`

### 4. ✅ Implement bot suspicion logic in `src/game/bots.ts` (FR1, R28, R32)

**Files:** `src/game/bots.ts`, `src/game/types.ts`  
**Requirements:** FR1.1–FR1.10

- ✅ Export `type Line = { kind: 'claim'; s: HushClue } | { kind: 'accuse'; target: number } | { kind: 'trust'; target: number } | { kind: 'defend'; blame: number }`
- ✅ Export constants: `CLAIM_WEIGHT = 0.4`, `VOTE_NOISE = 1.6`, `BOT_NAMES = ['Mia', 'Ravi', 'Sam', 'Lena', 'Arjun', 'Zoe', 'Kabir', 'Nora', 'Leo', 'Isha', 'Dev', 'Ana']`
- ✅ Export `class Bots`:
  - Constructor: `(roles: readonly Role[], bots: readonly number[], rng: RNG)`
  - Private fields: `sus: number[][]` (suspicion map), `said: Set<string>` (accusation deduplication), `clue: Map<number, HushClue>`, `shared: Set<number>`
  - `private trust(bot: number, speaker: number): number` returns `max(0.15, 1 - sus[bot][speaker] / 5)`
  - `private apply(bot: number, s: HushClue, w: number): void` applies statement to suspicion (see design.md for formula)
  - `readClue(bot: number, clue: HushClue | null): void` stores clue; if bot is human (not Possessed), apply at full weight
  - `hear(speaker: number, line: Line): void` weighs line by trust, applies to suspicion, deduplicates accusations
  - `newRound(): void` clears `said` set
  - `speak(bot: number, alive: ReadonlySet<number>): Line` returns claim, accuse, defend, or trust
  - `reply(accused: number, by: number, alive: ReadonlySet<number>): Line | null` returns defend line or null
  - `agreer(target: number, accuser: number, alive: ReadonlySet<number>): number | null` returns a bot who also suspects target, or null
  - `vote(bot: number, alive: ReadonlySet<number>): number` returns most suspected seat with noise
  - `everyoneLearns(clue: HushClue): void` applies clue to all human bots at full weight
  - `cursed(seats: readonly number[], weight = 0.5): void` raises suspicion of those seats
  - `private scapegoat(alive: ReadonlySet<number>, not: number): number` returns the human everyone suspects most (excluding `not`)
  - `private top(bot: number, alive: ReadonlySet<number>): number` returns seat with highest suspicion for that bot
  - `heat(seat: number): number` returns total suspicion of a seat across all human bots
- ✅ Keep all methods pure (no side effects except updating internal state)
- ✅ No DOM, no async

### 5. ✅ Write property tests for bots (FR5.4, FR1)

**Files:** `tests/game/bots.prop.test.ts`  
**Requirements:** FR5.4, FR1.9

- ✅ Import `fast-check` and `Bots`
- ✅ Test: accusations from same speaker about same target counted once per round
- ✅ Test: a bot never votes for itself
- ✅ Test: after `newRound()`, a previously counted accusation can be counted again
- ✅ Test: `cursed(seats, weight)` raises suspicion of those seats by weight
- ✅ Each test: `numRuns: 300`

### 6. ✅ Build the Play alone controller in `src/app/play-alone.ts` (FR3, R26, R30)

**Files:** `src/app/play-alone.ts`  
**Requirements:** FR3.1–FR3.9, R26, R30  
**Finding 1 (Dec 2):** Fixed broadcast to send 3 passes with resalted frames per protocol.md

- ✅ Export `interface PlayAloneOptions { rng: RNG; wait: (ms: number) => Promise<void>; fast: boolean; forceRole?: 'human' | 'possessed'; }`
- ✅ Export typed event map:
```ts
interface PlayAloneEvents {
  'roles-assigned': { myRole: Role; names: string[] };
  'event': { event: Event | null };
  'challenge-start': { kind: ChallengeType; data: ChallengeData };
  'hush-start': { samples: Float32Array; sampleRate: number };
  'hush-end': {};
  'clue-ready': { clue: HushClue | null; won: boolean; cursed: boolean };
  'talk-start': { duration: number };
  'bot-line': { bot: number; line: Line };
  'vote-start': {};
  'vote-cast': { from: number; to: number };
  'reveal': { seat: number; role: Role };
  'end': { winner: 'living' | 'possessed'; stats: GameResult };
}
```
- ✅ Export `class PlayAloneController`:
  - Constructor: `(options: PlayAloneOptions)`
  - Private fields: `state: GameState`, `bots: Bots`, `voteCount: number`, `curseUsed: boolean`, `curser: number`, `wasCursed: boolean`, `txModem: GgwaveModem`, `rxModem: GgwaveModem`, `options: PlayAloneOptions`, `emitter: EventTarget`, `resolveChallenge?: (won: boolean) => void`, `resolveVote?: (target: number) => void`, `skipRequested: boolean`
  - `async start(): Promise<void>` runs the full game loop (see design.md)
  - `say(line: Line): void` — human says a line, bots hear() it and may reply or agree
  - `curse(): void` — Possessed human curses (only during hush-start, once per game)
  - `submitChallenge(won: boolean): void` resolves the challenge promise
  - `submitVote(target: number): void` resolves the vote promise
  - `skipToVote(): void` ends talk phase early
  - `on<K extends keyof PlayAloneEvents>(event: K, handler: (e: PlayAloneEvents[K]) => void): void` subscribes to typed events
  - `dispose(): void` cleans up modems and listeners
  - `private emit<K extends keyof PlayAloneEvents>(event: K, data: PlayAloneEvents[K]): void` dispatches typed event
  - `private async runChallenge(kind: ChallengeType): Promise<boolean>` emits 'challenge-start', waits for `submitChallenge`
  - `private async generateClues(won: boolean, event: Event | null): Promise<void>` encodes human's clue as small JSON bytes, splits into frames with `splitPayload`, resalts each frame, encodes with `txModem.encode`, mixes curse noise if needed (at equal amplitude, 1:1), emits 'hush-start' with real waveform, feeds to `rxModem.feed` in 1024-sample chunks, decodes with `decodeFrame` and `createReassembler`, checks CRC-16 and CRC-32, emits 'hush-end' and 'clue-ready'
  - `private addCurseNoise(samples: Float32Array): Float32Array` mixes 3 ghost-like ggwave bursts at equal amplitude (1:1, not 50%), 260 ms apart
  - `private async talkPhase(): Promise<void>` runs 35 s talk (or until `skipToVote()`), bots speak at intervals
  - `private async votingPhase(): Promise<number>` waits for human vote, bots vote, tallies, returns banished seat
  - `private aliveSet(): Set<number>` returns set of non-banished seats
- ✅ Use `winner(state, voteCount)` from `src/game/rules.ts` to check for dawn (R30)
- ✅ Use `makeClues` from `src/game/clues.ts` for clue generation (R29)
- ✅ Use `pickEvent` from `src/game/events.ts` for random events (R31)
- ✅ Signal path matches `examples/hello-sound.test.ts`: `splitPayload` → `resaltFrame` → `txModem.encode` → `rxModem.feed` (1024-sample chunks) → `decodeFrame` → `createReassembler` → CRC-16 and CRC-32 checks
- ✅ Serialize clue as small JSON: `new TextEncoder().encode(JSON.stringify(clue))`
- ✅ If `forceRole` is set, swap human's role after `assignRoles`
- ✅ No DOM imports

### 7. ✅ Write integration test for Play alone controller (FR5.1–FR5.2, R26)

**Files:** `tests/app/R26.play-alone.test.ts`  
**Requirements:** FR5.1–FR5.2, R26, R30

- ✅ Import `PlayAloneController`, `seededRNG`
- ✅ Test 1: Full game with instant wait
  - Create controller with `{ rng: seededRNG(42), wait: () => Promise.resolve(), fast: false }`
  - Subscribe to all events
  - Call `controller.start()`, await completion
  - Assert: 5 players assigned
  - Assert: human's clue arrives through modem (decoded bytes non-null at least once)
  - Assert: when cursed, human's clue is null for that round only, next round's clue succeeds
  - Assert: 3 seats at curse center are marked cursed
  - Assert: after 2 votes (or all Possessed caught), game ends with winner
  - Assert: XP calculated correctly
- ✅ Test 2: `?fast` option
  - Create controller with `{ rng: seededRNG(123), wait: (ms) => Promise.resolve(), fast: true }`
  - Verify all waits would be divided by 8 (not testable with instant wait, but document the expectation)
- ✅ Test 3: `?role=possessed`
  - Create controller with `{ rng: seededRNG(456), wait: () => Promise.resolve(), fast: false, forceRole: 'possessed' }`
  - Assert human is Possessed
- ✅ Test 4: `?role=human`
  - Create controller with `{ rng: seededRNG(789), wait: () => Promise.resolve(), fast: false, forceRole: 'human' }`
  - Assert human is Human
- ✅ Run with `npx vitest run tests/app/R26.play-alone.test.ts`

### 7b. ✅ Additional controller requirements (FR3.10–FR3.16)

**Files:** `src/app/play-alone.ts`, `tests/app/R26.play-alone.test.ts`, `.kiro/specs/06-play-alone/requirements.md`  
**Requirements:** FR3.10–FR3.16

Documented and implemented:
- ✅ **FR3.10:** Banished human handling (emit 'you-are-out' once, skip challenge/clue/vote, game continues)
- ✅ **FR3.11:** Bot curse logic (45% chance from round 1, at most once per game, only while alive)
- ✅ **FR3.12:** Curse effect (3 seats cursed, bots don't read clue, human clue lost via real modem failure, ghost tones tile end-to-end at 1:1 mix)
- ✅ **FR3.13:** Ghost events (Blackout random target, Double clue array, Gift of truth, Silence 10s)
- ✅ **FR3.14:** Timing (one wait division, deterministic scheduling, use this.wait everywhere)
- ✅ **FR3.15:** Vote handling (ties broken randomly among tied seats only, human can't vote for self or banished)
- ✅ **FR3.16:** Sample rate constant (SAMPLE_RATE = 48000, used consistently)

Tests added:
- ✅ Human banished in round 1, game still ends with winner
- ✅ Bot curse happens at most once per game over many seeds
- ✅ Tie is broken among tied seats only
- ✅ Double clue event delivers two clues

## UI screens and integration

### 8. Create sound module `src/ui/sound.ts` (FR4.4)

**Files:** `src/ui/sound.ts`  
**Requirements:** FR4.4

- Import `getAudioContext`, `resumeAudio` from `src/audio/audio-context.ts`
- Import `GgwaveModem` from `src/modem/ggwave-modem.ts`
- Import `buildFrame` from `src/protocol/index.ts`
- Export functions:
  - `async initAudio(): Promise<void>` creates context, master gain, analyser
  - `setCalm(on: boolean): void` sets master gain to 0.55 (calm) or 0.9 (normal)
  - `vibrate(pattern: number | number[]): void` calls `navigator.vibrate` if calm is off
  - `setVibrate(on: boolean): void` enables/disables vibrate
  - `startDrone(): void` creates 55 Hz sawtooth oscillator with lowpass filter
  - `droneTo(level: number, seconds: number): void` ramps drone gain
  - `heartbeat(vol = 0.9): void` two kick drum thumps
  - `heartLoop(bpm: () => number, vol = 0.7): () => void` looping heartbeat, returns stop function
  - `tone(freq: number, duration: number): void` triangle oscillator
  - `knock(): void` kick drum + filtered noise
  - `tick(): void` bandpass-filtered noise burst
  - `async ghostVoice(bodyBytes: number): Promise<void>` builds random Wail frame, encodes, plays samples
  - `blow(): void` lowpass-filtered noise fade (candle extinguish)
  - `sting(dark: boolean): void` chord (minor with bass for dark, major with high for bright)
  - `scream(): void` falling shriek (1300 Hz → 140 Hz sawtooth + noise)
  - `voiceLevel(): number` returns loudness 0–1 from analyser (drives orb)
  - `async playSamples(samples: Float32Array): Promise<void>` creates buffer source, plays, resolves on end
- Internal helper: `function playSamples(samples: Float32Array): Promise<void>` creates buffer source, plays, resolves on end

### 9. Create HoldToSee component (FR4.16)

**Files:** `src/ui/HoldToSee.tsx`  
**Requirements:** FR4.16

- Import `useI18n`, `heartLoop` from sound
- Props: `kind: 'role' | 'clue'`, `data: any`, `onDone: () => void`
- State: `holding: boolean`, `since: number`
- Handlers:
  - `onPointerDown`: set pointer capture, set `since`, set `holding`, start `heartLoop(() => 70, 0.7)`
  - `onPointerUp`: if held ≥1000 ms, resolve `onDone`; else reset
- Render: button "Hold to see your role" / "Hold to see your clue", overlay with fate content
- Fate content: big text (POSSESSED red / HUMAN green / clue text / cursed message), subtitle (why)

### 10. Create ChallengeScreen component with subcomponents (FR4.17)

**Files:** `src/ui/ChallengeScreen.tsx`  
**Requirements:** FR4.17

- Import `useI18n`, `tone`, `sleep` from sound, challenge functions from `src/game/challenges.ts`
- Props: `kind: ChallengeType`, `data: any`, `onResult: (won: boolean) => void`
- State: `state: 'ready' | 'countdown' | 'play' | 'result'`, `won: boolean`
- Ready: show rule, Ready button
- Countdown: show 3-2-1, play tones
- Play: render challenge-specific UI (SongPlay, KnocksPlay, CatchPlay)
- Result: show "You win a clear clue!" or "Too bad. Your clue will be foggy."
- After result, call `onResult(won)` after 1300 ms

**SongPlay component:**
- Props: `data: SongData`, `onDone: (won: boolean) => void`
- State: `input: number[]`, `playing: boolean`
- Render 4 rune buttons (`☾`, `✶`, `☉`, `✦`)
- Phase 1: ghost plays sequence (light each button, play tone at freq, 480 ms on + 160 ms off)
- Phase 2: player taps buttons, check on each tap, fail on first mismatch or 9 s timeout
- Call `onDone(won)` with result

**KnocksPlay component:**
- Props: `data: KnocksData`, `onDone: (won: boolean) => void`
- Render door emoji
- Play knock sound `count` times at random intervals (260–680 ms)
- Show 3 choice buttons: `[count - 1, count, count + 1]` shuffled
- On choice, call `onDone(choice === count)`

**CatchPlay component:**
- Props: `data: CatchData`, `onDone: (won: boolean) => void`
- State: `caught: number`
- Render field, spawn 4 spirit buttons one at a time (900 ms each, 250–650 ms gaps, random position)
- Each button: `onPointerDown` increments `caught`, adds 'got' class
- After 4 appearances, call `onDone(caught >= 3)`

### 11. Create RevealScreen component (FR4.12)

**Files:** `src/ui/RevealScreen.tsx`  
**Requirements:** FR4.12

- Import sound functions, table controller
- Props: `seat: number`, `role: Role`, `calm: boolean`, `table: TableController`, `onDone: () => void`
- useEffect: run reveal sequence (dim all except accused, 3 heartbeats, ghostVoice, scream/sting, blow candle, onDone)
- Render big verdict text: POSSESSED (red) or HUMAN (green)

### 12. Create EndScreen component (FR4.13–FR4.15)

**Files:** `src/ui/EndScreen.tsx`, `src/ui/progress.ts`  
**Requirements:** FR4.13–FR4.15

- Import `loadProgress`, `saveProgress`, `scoreGame`, `levelFor`, badge checkers from `src/game/progress.ts`
- Props: `winner: 'living' | 'possessed'`, `myRole: Role`, `stats: GameResult`, `roles: Role[]`, `names: string[]`, `navigate: (s: Screen) => void`
- Load progress, calculate XP gain, update progress, award badges
- Render:
  - Winner title (HUMANS WIN green / THE GHOST WINS red)
  - Subtitle (dawn message, caught message, etc.)
  - Roles list (each player name + role, green/red)
  - XP gain (+310 XP)
  - Level bar (animated from old % to new %)
  - Badges earned (emoji + text)
  - Teaser (random pick from 3 options)
  - Play again button (reload page)

### 13. Create HushOverlay component (FR4.18, R35, R36)

**Files:** `src/ui/HushOverlay.tsx`  
**Requirements:** FR4.18, R35, R36

- Import `useI18n`, `vibrate`, `ghostVoice` from sound
- Props: `onVoice: () => Promise<void>`, `possessed: boolean`, `curseUsed: boolean`, `calm: boolean`, `onCurse?: () => void`
- State: `cursing: boolean`
- useEffect: vibrate once, wait 700 ms, call `onVoice()`
- Render: "🤫 HUSH", subtitle "Stay silent while the Ghost speaks"
- If possessed and not curseUsed: show Curse button, on tap call `onCurse()` and play ghost-like tones + glitch effect

### 14. Create StepBar component (FR4.5)

**Files:** `src/ui/StepBar.tsx`  
**Requirements:** FR4.5

- Import `useI18n`
- Props: `active: 'role' | 'clue' | 'talk' | 'vote'`
- Render 4 steps: Role, Clue, Talk, Vote
- CSS classes: `on` for active, `done` for completed (before active)

### 15. Create StatusLine component (FR4.6)

**Files:** `src/ui/StatusLine.tsx`  
**Requirements:** FR4.6

- State: `text: string`, `visible: boolean`
- Export `showStatus(text: string, duration = 3000)` to show and auto-hide
- Render: p element with text, `on` class when visible

### 16. Create CluePanel component (FR4.7)

**Files:** `src/ui/CluePanel.tsx`  
**Requirements:** FR4.7

- Import `clueWords` from clue utils
- Props: `clue: HushClue | null`, `cursed: boolean`
- Render: "Your clue: X" (green) or "Cursed. No clue this round." (red)
- CSS class `on` when clue or cursed is set

### 17. Create Chat component (FR4.8)

**Files:** `src/ui/Chat.tsx`  
**Requirements:** FR4.8

- State: `messages: { kind: 'bot' | 'me' | 'ghost'; who: string; text: string }[]`
- Export `addChat(kind, who, text)` to add message
- Render last 3–4 messages (portrait: 3, landscape: 4)
- Auto-scroll to bottom, play `tick()` sound on new message

### 18. Create Actions component (FR4.9)

**Files:** `src/ui/Actions.tsx`  
**Requirements:** FR4.9

- Props: `phase: 'talk' | 'vote'`, `alive: boolean`, `possessed: boolean`, `clue: HushClue | null`, `onAccuse: () => void`, `onDefend: () => void`, `onShare: () => void`, `onFake: () => void`, `onVoteNow: () => void`
- Render quick-say buttons during talk: 🫵 Accuse, 🛡️ Defend me, 📜 Share clue, 🎭 Fake a clue (Possessed only)
- Render "Vote now" button during talk
- Disable Share clue if clue is null

### 19. Create the main PlayAlone screen (FR4.1–FR4.3, FR4.10–FR4.11, FR4.19–FR4.20)

**Files:** `src/ui/PlayAlone.tsx` (replace placeholder)  
**Requirements:** FR4.1–FR4.3, FR4.10–FR4.11, FR4.19–FR4.20

- Import `PlayAloneController`, table from spec 07, all screen components, sound functions
- State: `phase: 'join' | 'role' | 'round' | 'challenge' | 'clue' | 'talk' | 'vote' | 'reveal' | 'end'`, `controller: PlayAloneController`, `table: TableController`, `myRole: Role`, `names: string[]`, etc.
- useEffect: create table, create controller with options from URL params, subscribe to all events, call `controller.start()`, dispose on unmount
- URL params:
  - `?fast`: set `fast: true` in options (divide wait by 8)
  - `?role=possessed` or `?role=human`: set `forceRole` in options
- Event handlers:
  - `roles-assigned`: set myRole and names, go to 'role' phase
  - `challenge-start`: go to 'challenge' phase, show ChallengeScreen
  - `hush-start`: show HushOverlay, play samples through Web Audio using `playSamples(e.samples)`
  - `hush-end`: hide HushOverlay
  - `clue-ready`: go to 'clue' phase, show HoldToSee
  - `talk-start`: go to 'talk' phase, start timer
  - `bot-line`: add to chat, animate figure
  - `vote-start`: go to 'vote' phase, enable name tag taps
  - `vote-cast`: draw arrow via `table.addArrow(from, to)`
  - `reveal`: go to 'reveal' phase, show RevealScreen
  - `end`: go to 'end' phase, show EndScreen
- Handle table callbacks: `onModeChange` for low-power and no-WebGL notices (show once via GhostError)
- Handle name tag taps: for accusing (call `controller.say({ kind: 'accuse', target })`) and voting (call `controller.submitVote(target)`)
- Quick-say actions:
  - Accuse: tap name tag → `controller.say({ kind: 'accuse', target })`
  - Defend: tap name tag → `controller.say({ kind: 'defend', blame: target })`
  - Share clue: `controller.say({ kind: 'claim', s: myClue })`
  - Fake clue: tap name tag → make up one-of clue framing target → `controller.say({ kind: 'claim', s: fakeClue })`
- Curse button (HushOverlay): `controller.curse()`
- Render: canvas, labels, svg overlay, HUD (step bar, status, clue panel, chat, actions), overlays (HoldToSee, HushOverlay, ChallengeScreen, RevealScreen, EndScreen)

### 20. Add i18n strings for Play alone (FR4.2)

**Files:** `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`  
**Requirements:** FR4.2

- Add all strings used in Play alone screens:
  - Challenge titles, rules, results
  - Hold to see labels
  - Reveal messages
  - End screen messages (winner, subtitle variants, teasers)
  - Quick-say button labels
  - Badge names
  - Hush overlay subtitle
  - Curse button label
  - Step names (Role, Clue, Talk, Vote)
- Ensure both files have identical keys
- Hindi strings SHALL be natural everyday Devanagari, not machine-translated

### 21. Add CSS for Play alone screens (FR4.1–FR4.20)

**Files:** `src/ui/theme.css`, `src/ui/PlayAlone.css` (new)  
**Requirements:** FR4.1–FR4.20

- Step bar: horizontal bar with 4 steps, active step highlighted
- Status line: centered below step bar, fades in/out
- Clue panel: green box, pinned during talk
- Chat: message list, last 3–4 messages, auto-scroll
- Actions: row of pill buttons, min 48px height
- Hold-to-see: full-screen overlay, button at bottom, fate content in center
- Challenge screen: title, rule, countdown, play area, result
- Reveal screen: full-screen, big verdict text
- End screen: title, roles list, XP bar, badges, teaser, play again button
- Hush overlay: full-screen, HUSH emoji + text, Curse button (Possessed only)
- Calm mode: no animations on all these elements

### 22. Update `src/ui/App.tsx` to route to Play alone (FR4.1)

**Files:** `src/ui/App.tsx`  
**Requirements:** FR4.1

- Replace placeholder PlayAlone route with the full PlayAlone component
- Ensure navigate('alone') shows the new PlayAlone screen

### 23. Add low-power and no-WebGL notices (FR4.20, R33, R38)

**Files:** `src/ui/PlayAlone.tsx`  
**Requirements:** FR4.20, R33, R38

- When table controller reports `'low-power'` via `onModeChange`, show GhostError once:
  - Line: "The ghost dims its glow to save your soul."
  - Explanation: "Low-power mode enabled. The scene is simpler but the game works the same."
  - Button: "Got it"
- When table controller reports `'no-webgl'`, show GhostError once:
  - Use the R33 error from spec 04-hush-app
- After showing, set a flag to never show again this session

### 24. Smoke test: Play alone end-to-end (manual)

**Files:** n/a  
**Requirements:** All FR and NFR

- Open `http://localhost:5173` (or `:5173?fast` for fast mode)
- Tap Play alone
- Skip How to play (or watch it)
- Hold to see your role
- Play the challenge (win or lose)
- Hold to see your clue (or cursed message)
- Watch bots talk for 35 s (or tap Vote now early)
- Tap a name tag to vote
- Watch reveal (cinematic, heartbeat, verdict)
- After 2 votes, see end screen (winner, XP, level, badges)
- Tap Play again, reload, repeat
- Assert: no console errors, no white screens, sound plays, table animates, XP saves to localStorage
- Test `?fast`: game finishes in under 1 minute
- Test `?role=possessed`: you are Possessed, Curse button appears during Hush
- Test `?role=human`: you are Human, no Curse button

### 25. Final checklist before merge

**Files:** All  
**Requirements:** All

- [ ] All property tests green (R28, bots, challenges, rng)
- [ ] Integration test R26 passes (instant wait, full game, curse test, forceRole test)
- [ ] i18n parity test green (R37)
- [ ] Manual smoke test passes (Play alone end-to-end)
- [ ] No console errors or warnings
- [ ] TypeScript strict passes (`npm run typecheck`)
- [ ] Controller uses injected `wait`, never real timers
- [ ] Signal path matches `examples/hello-sound.test.ts` (splitPayload → resaltFrame → encode → feed 1024 chunks → decode → reassemble → CRC checks)
- [ ] Curse mixes ghost tones at equal amplitude (1:1, not 50%)
- [ ] Human can say lines (Accuse, Defend, Share clue, Fake clue); bots hear() and may reply
- [ ] URL flags `?fast`, `?role=possessed`, `?role=human` work
- [ ] XP and badges save to localStorage
- [ ] Calm mode disables animations and jump-scare
- [ ] Low-power and no-WebGL notices show once
- [ ] The game works under `/wail/` base path (all paths relative)
- [ ] README updated with Play alone status
