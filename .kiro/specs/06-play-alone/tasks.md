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

### 8. ✅ Create sound module `src/ui/sound.ts` (FR4.4)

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

### 9. ✅ Create HoldToSee component (FR4.16)

**Files:** `src/ui/HoldToSee.tsx`  
**Requirements:** FR4.16

### 10. ✅ Create ChallengeScreen component with subcomponents (FR4.17)

**Files:** `src/ui/ChallengeScreen.tsx`  
**Requirements:** FR4.17

### 11. ✅ Create RevealScreen component (FR4.12)

**Files:** `src/ui/RevealScreen.tsx`  
**Requirements:** FR4.12

### 12. ✅ Create EndScreen component (FR4.13–FR4.15)

**Files:** `src/ui/EndScreen.tsx`, `src/ui/progress.ts`  
**Requirements:** FR4.13–FR4.15

### 13. ✅ Create HushOverlay component (FR4.18, R35, R36)

**Files:** `src/ui/HushOverlay.tsx`  
**Requirements:** FR4.18, R35, R36

### 14. ✅ Create StepBar component (FR4.5)

**Files:** `src/ui/StepBar.tsx`  
**Requirements:** FR4.5

### 15. ✅ Create StatusLine component (FR4.6)

**Files:** `src/ui/StatusLine.tsx`  
**Requirements:** FR4.6

### 16. ✅ Create CluePanel component (FR4.7)

**Files:** `src/ui/CluePanel.tsx`  
**Requirements:** FR4.7

### 17. ✅ Create Chat component (FR4.8)

**Files:** `src/ui/Chat.tsx`  
**Requirements:** FR4.8

### 18. ✅ Create Actions component (FR4.9)

**Files:** `src/ui/Actions.tsx`  
**Requirements:** FR4.9

### 19. ✅ Create the main PlayAlone screen (FR4.1–FR4.3, FR4.10–FR4.11, FR4.19–FR4.20)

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

### 20. ✅ Add i18n strings for Play alone (FR4.2)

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

### 21. ✅ Add CSS for Play alone screens (FR4.1–FR4.20)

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

### 22. ✅ Update `src/ui/App.tsx` to route to Play alone (FR4.1)

**Files:** `src/ui/App.tsx`  
**Requirements:** FR4.1

- Replace placeholder PlayAlone route with the full PlayAlone component
- Ensure navigate('alone') shows the new PlayAlone screen

### 23. ✅ Add low-power and no-WebGL notices (FR4.20, R33, R38)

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

### 26. ✅ Play-test fixes (FR6, Dec 2, 2026)

**Files:** `src/ui/App.tsx`, `src/ui/PlayAlone.tsx`, `src/ui/play-alone.css`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`  
**Requirements:** FR6.1–FR6.7

Browser play-test found 7 bugs; all fixed:

1. ✅ **Game starts hidden on page load:** `App.tsx` now renders `<PlayAlone>` only when `screen === 'alone'` with a `key={gameId}` that increments on each "Play alone" tap, so audio and table start from the user's tap (FR6.1).
   - Changed: `const [gameId, setGameId] = useState(0);` and `{screen === 'alone' && <div class="layer on"><PlayAlone key={gameId} navigate={navigate} /></div>}`

2. ✅ **Stale closures:** `PlayAlone.tsx` now stores live values in `liveRef.current` and updates it on every render; all handlers (including `onTagTap` via `onTagTapRef`) read from the ref (FR6.2).
   - Changed: Added `const liveRef = useRef({ picking, phase, names, myRole, banished, cursedUsed });` and `useEffect` to update it
   - Changed: `onTagTapRef.current = (seat) => { const live = liveRef.current; ... }`

3. ✅ **60 renders per second:** Talk timer now uses CSS animation (`timer-bar.running::before { animation: timer-countdown var(--talk-ms) linear forwards; }`) instead of `requestAnimationFrame` (FR6.3).
   - Changed: `play-alone.css` added `.timer-bar` and `@keyframes timer-countdown`
   - Changed: `PlayAlone.tsx` sets `--talk-ms` CSS variable and `.running` class

4. ✅ **Low-power/no-WebGL blocking dialogs:** Now non-blocking toasts at the top (z-index 30, auto-hide after 5s, tap to close) (FR6.4).
   - Changed: `play-alone.css` added `.toasts`, `.toast`, `@keyframes toast-in`
   - Changed: `PlayAlone.tsx` added `toasts` state and `addToast()` helper

5. ✅ **initAudio() failure shows webgl-failed error:** Now shows the correct R33 no-Web-Audio Ghost error toast (FR6.5).
   - Changed: `catch (err) { addToast(t.errorNoWebAudio.line, t.errorNoWebAudio.explanation); }`

6. ✅ **Hard-coded English:** All 12 hard-coded strings moved to `en.ts` and `hi.ts` (FR6.6).
   - Added: `you`, `playerN(n)`, `botN(n)`, `tapNameToVote`, `tapNameToAccuse`, `tapNameToShiftBlame`, `tapNameToFrame`, `nameIsHuman(name)`, `iThinkIts(name)`, `imHumanLookAt(name)`, `myClue(clueText)`, `clueSameAnd`

7. ✅ **Step bar and chat not readable:** `.hud` z-index raised from 5 to 10 so it sits above canvas (0) and tags (2) (FR6.7).
   - Changed: `play-alone.css` `.hud { z-index: 10; }`


### 27. ✅ Play-test round 2 fixes (FR7, Dec 2, 2026, evening)

**Files:** `src/ui/play-alone.css`, `src/app/play-alone.ts`, `tests/app/R26.play-alone.test.ts`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`  
**Requirements:** FR7.1–FR7.4

Second browser play-test found 4 more issues; all fixed:

1. ✅ **Missing CSS** (FR7.1): Complete CSS written for all challenge, hold-to-see, hush, reveal, and end screen components in `src/ui/play-alone.css`, matching `spikes/feel.html`. All buttons and runes at least 56 px; layout works at 375×812 and 1500×780; panels use `var(--panel)` with backdrop blur.
   - Added: `.challenge-screen`, `.countdown`, `.result`, `.song-play`, `.rune-buttons`, `.rune`, `.knocks-play`, `.door`, `.choice`, `.catch-play`, `.spirit`
   - Added: `.hold-to-see`, `.seal`, `.fate`, `.hush-overlay`, `.hush-content`, `.curse-btn`
   - Added: `.reveal-screen`, `.end-screen`, `.end-content`, `.roles-list`, `.role-item`, `.xp-gain`, `.level-bar`, `.badges`, `.badge`
   - Added: `.steps-bar`, `.status-line`, `.clue-panel`, `.chat`, `.chat-msg`, `.actions-row`, `.action-chip`
   - All CSS includes mobile portrait adjustments and calm mode support

2. ✅ **Acknowledge gates** (FR7.2): `src/app/play-alone.ts` now has `acknowledge(): void` method. After `'roles-assigned'` and `'clue-ready'`, the controller waits until the UI calls `controller.acknowledge()`. The HoldToSee `onDone` callback calls it. The test's auto-player calls it on those events.
   - Added: `private resolveAcknowledge?: () => void;` field
   - Added: `acknowledge(): void` method that resolves the promise
   - Changed: Replaced `await this.wait(2000)` after `roles-assigned` with acknowledge gate
   - Changed: Added acknowledge gate after `clue-ready` emission
   - Changed: Test cases now call `controller.acknowledge()` in `roles-assigned` and `clue-ready` handlers
   - **Fixed (Dec 2, evening):** `src/ui/PlayAlone.tsx` now calls `acknowledge()` in HoldToSee callbacks for role and clue; RevealScreen just hides overlay (controller moves on by itself). UI phase is driven ONLY by controller events; UI callbacks never guess the next phase.

3. ✅ **Clue text uses names** (FR7.3): Clue formatting now uses player names from the live names array (and "you" for seat 0) instead of seat numbers. Templates in `en.ts` and `hi.ts` accept name parameters.
   - Added to `Strings` interface: `clueHumanName(name)`, `clueOneOf2Names(a, b)`, `clueOneOf3Names(a, b, c)`, `clueNextToName(name)`, `clueSameSideNames(a, b)`
   - Added to `en.ts` and `hi.ts`: 5 new clue formatting functions that accept name parameters
   - UI components now use these functions to format clues with actual names

4. ✅ **Bot line variety** (FR7.4): Every bot line kind now has at least 4 phrasings in `en.ts` and `hi.ts`. Bots pick one with the game RNG, never the same phrasing twice in a row in one talk phase. Includes the target's name where it fits.
   - Added to `Strings` interface: `botClaimVariants`, `botAccusePlayerVariants`, `botAccuseYouVariants`, `botTrustPlayerVariants`, `botTrustYouVariants`, `botDefendBlamePlayerVariants`, `botDefendBlameYouVariants` (each with 4+ phrasings)
   - Added to `en.ts`: 7 variant arrays, each with 4 phrasings
   - Added to `hi.ts`: 7 variant arrays, each with 4 natural Hindi phrasings
   - Legacy single-phrasing functions kept for backward compatibility


### 28. ✅ Play-test round 3 fixes (FR8, Dec 2, 2026)

**Files:** `src/ui/play-alone.css`, `src/ui/clue-text.ts` (new), `src/ui/PlayAlone.tsx`, `src/ui/CluePanel.tsx`, `src/ui/HoldToSee.tsx`, `src/ui/RevealScreen.tsx`, `src/app/play-alone.ts`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`, `tests/app/R26.play-alone.test.ts`  
**Requirements:** FR8.1–FR8.7

Third browser play-test (Chrome 1568×765, ?fast&role=possessed) found 7 issues; all fixed:

1. ✅ **Voting impossible with mouse** (FR8.1): `.pick-overlay { pointer-events: none; }` allows clicks through to tags; tags have z-index 26 above overlay's 25.
   - Changed `src/ui/play-alone.css`: `.pick-overlay` now has `pointer-events: none` and hint text has `pointer-events: auto`

2. ✅ **One clue formatter** (FR8.2): Created `src/ui/clue-text.ts` with one `export function clueText(clue, names, t)` (seat 0 = t.you).
   - Created `src/ui/clue-text.ts`: unified formatter using name templates from en/hi
   - Updated `src/ui/CluePanel.tsx`: imports and uses `clueText`, accepts `names` prop
   - Updated `src/ui/HoldToSee.tsx`: imports and uses `clueText`, accepts `names` prop
   - Updated `src/ui/PlayAlone.tsx`: removed duplicate formatters, passes `names` to both components

3. ✅ **Bot line variety wired** (FR8.3): `formatLine` now uses `*Variants` arrays, picks with seeded RNG, never repeats same phrasing twice in a row.
   - Updated `src/ui/PlayAlone.tsx`: added `botRng` and `lastVariantIndex` refs, `formatLine` uses `pickVariant` helper with RNG
   - Bot lines now show variety: 4+ phrasings per line kind, picked randomly but never repeating

4. ✅ **Reveal acknowledge gate** (FR8.4): RevealScreen plays cinematic for minimum 3 s, then calls `onDone()` → `controller.acknowledge()`.
   - Updated `src/app/play-alone.ts`: added `'round-start'` event and acknowledge gate after `'reveal'` emission
   - Updated `src/ui/RevealScreen.tsx`: tracks start time, ensures minimum 3000ms duration before calling `onDone()`
   - Updated `src/ui/PlayAlone.tsx`: reveal handler calls `controller.acknowledge()` in `onDone`
   - Updated `tests/app/R26.play-alone.test.ts`: all test cases auto-acknowledge 'reveal' event

5. ✅ **Round clean-up** (FR8.5): At start of each round, `'round-start'` event emitted; UI clears arrows; bots call `newRound()`.
   - Updated `src/app/play-alone.ts`: emits `'round-start'` and calls `this.bots.newRound()` at start of each round
   - Updated `src/ui/PlayAlone.tsx`: handles `'round-start'` event and calls `tableRef.current?.clearArrows()`

6. ✅ **?fast doesn't shorten Ghost's voice** (FR8.6): Broadcast wait uses `this.options.wait(broadcastDuration)` directly, never divided by 8.
   - Updated `src/app/play-alone.ts`: line 503 changed from `await this.wait(broadcastDuration)` to `await this.options.wait(broadcastDuration)` with comment explaining ?fast only affects game timers

7. ✅ **Readability** (FR8.7): Step bar 15px with green underline; chat 16px on var(--panel) with blur, last 4 lines; clue panel 16px; status 16px green.
   - Updated `src/ui/play-alone.css`: 
     - `.step`: font-size 15px, `.step.on::after` adds 3px green underline
     - `.status`: font-size 16px, color var(--green), max-width 420px
     - `.clue-panel`: font-size 16px, padding 10px 14px
     - `.chat`: font-size 16px, max-height for 4 lines, scrollbar hidden
     - `.msg b`: font-weight 700 for bold speaker names

### 29. ✅ Play-test round 4 fixes (FR9, Dec 2, 2026)

**Files:** `src/app/play-alone.ts`, `tests/app/R26.play-alone.test.ts`, `src/ui/PlayAlone.tsx`, `src/ui/HushOverlay.tsx`, `src/ui/play-alone.css`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`  
**Requirements:** FR9.1–FR9.4

Browser play-test with `?fast&role=possessed` found 4 issues:

1. **TWO POSSESSED:** `forceRole 'possessed'` sets `roles[0]='Possessed'` and then sets a Living bot to 'Living' (a no-op), so the bot that was Possessed stays Possessed (the end screen listed You and Lena as POSSESSED, and the night ended after one vote). Fix: when forcing, swap seat 0's role with a seat that has the forced role, so there is always exactly one Possessed. Same for `forceRole 'human'`. Add a property test over many seeds: for `forceRole` undefined, 'human' and 'possessed', exactly one seat is Possessed and seat 0 has the forced role.

2. **THE HUMAN CURSER KEPT THEIR CLUE:** after I tapped Curse during the hush, I still received a clue. Doc 12: the curser and both ring neighbors lose their clue. When seat 0 curses, seats 4, 0 and 1 are cursed; seat 0's clue must be lost by the real modem failure (noise over the whole broadcast) as for a bot curse. Make sure `curse()` during the broadcast is applied before the receiver decodes (the controller decodes after the broadcast wait). Add a test: `forceRole 'possessed'`, call `curse()` on 'hush-start', and assert that round's `clue-ready` has no clues and `cursed: true`.

3. **NO CURSE FEEDBACK:** after tapping Curse nothing visible happens. On tap: the HUSH overlay glitches (a short CSS glitch/shake, skipped in calm mode), the subtitle changes to a line like 'You cursed the Ghost's voice. Nearby clues are lost.' (en + hi), and the phone vibrates.

4. **END SCREEN:** vote arrows and counts stay drawn over the end screen; clear them (`table.clearArrows()`) when 'end' arrives.



**Files:** `src/ui/play-alone.css`, `src/ui/clue-text.ts` (new), `src/ui/PlayAlone.tsx`, `src/ui/CluePanel.tsx`, `src/ui/HoldToSee.tsx`, `src/ui/RevealScreen.tsx`, `src/app/play-alone.ts`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`, `tests/app/R26.play-alone.test.ts`  
**Requirements:** FR8.1–FR8.7

Third browser play-test (Chrome 1568×765, ?fast&role=possessed) found 7 issues; all fixed:

1. ✅ **Voting impossible with mouse** (FR8.1): `.pick-overlay { pointer-events: none; }` allows clicks through to tags; tags have z-index 26 above overlay's 25.
   - Changed `src/ui/play-alone.css`: `.pick-overlay` now has `pointer-events: none` and hint text has `pointer-events: auto`

2. ✅ **One clue formatter** (FR8.2): Created `src/ui/clue-text.ts` with one `export function clueText(clue, names, t)` (seat 0 = t.you).
   - Created `src/ui/clue-text.ts`: unified formatter using name templates from en/hi
   - Updated `src/ui/CluePanel.tsx`: imports and uses `clueText`, accepts `names` prop
   - Updated `src/ui/HoldToSee.tsx`: imports and uses `clueText`, accepts `names` prop
   - Updated `src/ui/PlayAlone.tsx`: removed duplicate formatters, passes `names` to both components

3. ✅ **Bot line variety wired** (FR8.3): `formatLine` now uses `*Variants` arrays, picks with seeded RNG, never repeats same phrasing twice in a row.
   - Updated `src/ui/PlayAlone.tsx`: added `botRng` and `lastVariantIndex` refs, `formatLine` uses `pickVariant` helper with RNG
   - Bot lines now show variety: 4+ phrasings per line kind, picked randomly but never repeating

4. ✅ **Reveal acknowledge gate** (FR8.4): RevealScreen plays cinematic for minimum 3 s, then calls `onDone()` → `controller.acknowledge()`.
   - Updated `src/app/play-alone.ts`: added `'round-start'` event and acknowledge gate after `'reveal'` emission
   - Updated `src/ui/RevealScreen.tsx`: tracks start time, ensures minimum 3000ms duration before calling `onDone()`
   - Updated `src/ui/PlayAlone.tsx`: reveal handler calls `controller.acknowledge()` in `onDone`
   - Updated `tests/app/R26.play-alone.test.ts`: all test cases auto-acknowledge 'reveal' event

5. ✅ **Round clean-up** (FR8.5): At start of each round, `'round-start'` event emitted; UI clears arrows; bots call `newRound()`.
   - Updated `src/app/play-alone.ts`: emits `'round-start'` and calls `this.bots.newRound()` at start of each round
   - Updated `src/ui/PlayAlone.tsx`: handles `'round-start'` event and calls `tableRef.current?.clearArrows()`

6. ✅ **?fast doesn't shorten Ghost's voice** (FR8.6): Broadcast wait uses `this.options.wait(broadcastDuration)` directly, never divided by 8.
   - Updated `src/app/play-alone.ts`: line 503 changed from `await this.wait(broadcastDuration)` to `await this.options.wait(broadcastDuration)` with comment explaining ?fast only affects game timers

7. ✅ **Readability** (FR8.7): Step bar 15px with green underline; chat 16px on var(--panel) with blur, last 4 lines; clue panel 16px; status 16px green.
   - Updated `src/ui/play-alone.css`: 
     - `.step`: font-size 15px, `.step.on::after` adds 3px green underline
     - `.status`: font-size 16px, color var(--green), max-width 420px
     - `.clue-panel`: font-size 16px, padding 10px 14px
     - `.chat`: font-size 16px, max-height for 4 lines, scrollbar hidden
     - `.msg b`: font-weight 700 for bold speaker names

**Files:** `src/ui/play-alone.css`, `src/app/play-alone.ts`, `tests/app/R26.play-alone.test.ts`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`  
**Requirements:** FR7.1–FR7.4

Second browser play-test found 4 more issues; all fixed:

1. ✅ **Missing CSS** (FR7.1): Complete CSS written for all challenge, hold-to-see, hush, reveal, and end screen components in `src/ui/play-alone.css`, matching `spikes/feel.html`. All buttons and runes at least 56 px; layout works at 375×812 and 1500×780; panels use `var(--panel)` with backdrop blur.
   - Added: `.challenge-screen`, `.countdown`, `.result`, `.song-play`, `.rune-buttons`, `.rune`, `.knocks-play`, `.door`, `.choice`, `.catch-play`, `.spirit`
   - Added: `.hold-to-see`, `.seal`, `.fate`, `.hush-overlay`, `.hush-content`, `.curse-btn`
   - Added: `.reveal-screen`, `.end-screen`, `.end-content`, `.roles-list`, `.role-item`, `.xp-gain`, `.level-bar`, `.badges`, `.badge`
   - Added: `.steps-bar`, `.status-line`, `.clue-panel`, `.chat`, `.chat-msg`, `.actions-row`, `.action-chip`
   - All CSS includes mobile portrait adjustments and calm mode support

2. ✅ **Acknowledge gates** (FR7.2): `src/app/play-alone.ts` now has `acknowledge(): void` method. After `'roles-assigned'` and `'clue-ready'`, the controller waits until the UI calls `controller.acknowledge()`. The HoldToSee `onDone` callback calls it. The test's auto-player calls it on those events.
   - Added: `private resolveAcknowledge?: () => void;` field
   - Added: `acknowledge(): void` method that resolves the promise
   - Changed: Replaced `await this.wait(2000)` after `roles-assigned` with acknowledge gate
   - Changed: Added acknowledge gate after `clue-ready` emission
   - Changed: Test cases now call `controller.acknowledge()` in `roles-assigned` and `clue-ready` handlers
   - **Fixed (Dec 2, evening):** `src/ui/PlayAlone.tsx` now calls `acknowledge()` in HoldToSee callbacks for role and clue; RevealScreen just hides overlay (controller moves on by itself). UI phase is driven ONLY by controller events; UI callbacks never guess the next phase.

3. ✅ **Clue text uses names** (FR7.3): Clue formatting now uses player names from the live names array (and "you" for seat 0) instead of seat numbers. Templates in `en.ts` and `hi.ts` accept name parameters.
   - Added to `Strings` interface: `clueHumanName(name)`, `clueOneOf2Names(a, b)`, `clueOneOf3Names(a, b, c)`, `clueNextToName(name)`, `clueSameSideNames(a, b)`
   - Added to `en.ts` and `hi.ts`: 5 new clue formatting functions that accept name parameters
   - UI components now use these functions to format clues with actual names

4. ✅ **Bot line variety** (FR7.4): Every bot line kind now has at least 4 phrasings in `en.ts` and `hi.ts`. Bots pick one with the game RNG, never the same phrasing twice in a row in one talk phase. Includes the target's name where it fits.
   - Added to `Strings` interface: `botClaimVariants`, `botAccusePlayerVariants`, `botAccuseYouVariants`, `botTrustPlayerVariants`, `botTrustYouVariants`, `botDefendBlamePlayerVariants`, `botDefendBlameYouVariants` (each with 4+ phrasings)
   - Added to `en.ts`: 7 variant arrays, each with 4 phrasings
   - Added to `hi.ts`: 7 variant arrays, each with 4 natural Hindi phrasings
   - Legacy single-phrasing functions kept for backward compatibility


### 30. ✅ Loading state for PlayAlone (FR6.0, Dec 2, 2026, Task 30)

**Files:** `src/ui/PlayAlone.tsx`, `src/ui/play-alone.css`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`, `.kiro/specs/06-play-alone/requirements.md`, `.kiro/specs/06-play-alone/tasks.md`  
**Requirements:** FR6.0

On first visit, three.js and ggwave WASM download and table builds. This takes several seconds with a black screen. Add a loading state:

- ✅ `src/ui/PlayAlone.tsx`: add `loading` state (true on mount, false when `'roles-assigned'` fires)
- ✅ Show centered Ghost line "The Ghost is lighting the candles…" with a soft pulsing candle glyph (no animation in calm mode), plus sub line "First visit takes a moment. After this, it works offline."
- ✅ `src/ui/i18n/en.ts`: add `loadingGhostLine`, `loadingGhostSubline` (double quotes for strings with apostrophes)
- ✅ `src/ui/i18n/hi.ts`: add natural Hindi translations
- ✅ `src/ui/play-alone.css`: append `.loading-screen`, `.loading-content`, `.loading-ghost-line`, `.loading-candle`, `.loading-candle.pulse`, `@keyframes candle-pulse`, `.loading-subline`
- ✅ Calm mode: no pulse animation
- ✅ Update `.kiro/specs/06-play-alone/requirements.md`: add FR6.0 above FR6.1
- ✅ Mark task done in `.kiro/specs/06-play-alone/tasks.md`
