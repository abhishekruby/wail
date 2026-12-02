# Requirements: 06-play-alone

**Spec name:** 06-play-alone  
**Scope:** `src/game/bots.ts`, `src/game/challenges.ts`, `src/game/rng.ts`, `src/app/play-alone.ts`, `src/ui/` screens for Play alone, `tests/app/R26.play-alone.test.ts`, `tests/game/R28.challenges.prop.test.ts`, `tests/game/bots.prop.test.ts`  
**Source of truth:** R26, R28–R32, R35, R36 in `docs/planning/04-prd.md` and `docs/planning/12-hush-game-design.md` (v5). Design reference: `spikes/feel.ts`, `spikes/hush-bots.ts`, `spikes/hush-challenges.ts`, `spikes/hush-audio.ts`, `spikes/curse-sim.ts`.

## Purpose

Build the complete Play alone experience: 1 human player + 4 bots on one device. Judges play this first on a laptop. It must be **fun within 30 seconds** and work with no microphone.

## Overview

Play alone is a full HUSH game where:
- You play at a 3D candlelit table with 4 bots
- Bots have random names from a list, read clues, accuse, defend, and vote using suspicion-based logic
- Each round you play a 10-second challenge (song, knocks, or catch) to earn a clear clue
- The Ghost's voice (roles and clues) is real: waveforms pass through the ggwave modem in memory (encoder → decoder), no microphone
- The human player can say lines (quick-say, Accuse, Defend, claim clue) which bots hear and may reply or agree
- The human role is randomly assigned (1 in 5 Possessed); URL flags `?role=possessed` or `?role=human` force a specific role for testing and demo videos
- If the human is Possessed, they can Curse once per game during a clue broadcast; this mixes ghost tones into the signal, causing the 2 ring neighbors and the human to lose their clue
- When a Possessed bot curses (at most once per game, 45% chance per clue round), ghost-like tones mix into the waveform at equal amplitude, causing a real modem failure for nearby seats
- Talk phase lasts 35 seconds with bots that pressure quiet players and a Defend button
- Vote with arrows showing who voted for whom
- Reveal is a cinematic moment: candles dim, heartbeat accelerates, HUMAN or POSSESSED shown, jump-scare on caught Possessed (calm mode off)
- Dawn after 2 votes: if the Possessed survives, the Ghost wins
- End screen shows winner, XP, level bar, badges, and a Play again button
- XP and badges save to `localStorage` only

## URL flags for testing

**`?fast`:** Multiply all wait durations by 0.125 (1/8) for rapid testing. A full game runs in well under a minute.

**`?role=possessed` or `?role=human`:** Force the human player's role for testing and demo videos. If not set, the role is random (1 in 5 Possessed, same as a real 5-player game).

## Functional requirements

### FR1: Bot logic (R28, R32, pure)

**FR1.1:** `src/game/bots.ts` SHALL export a `Bots` class that manages suspicion-based bot behavior.

**FR1.2:** The constructor SHALL accept:
- `roles: readonly Role[]` (all roles, including the human player's)
- `bots: readonly number[]` (candle indices of bot seats only, e.g., `[1, 2, 3, 4]`)
- `rng: RNG` (injected randomness)

**FR1.3:** Each bot SHALL maintain a suspicion level for every other seat (0 to ∞, starts at a small random value).

**FR1.4:** The class SHALL expose these methods:

**`readClue(bot: number, clue: HushClue | null): void`**
- Called when a bot receives a clue (may be null for Blackout).
- Human bots believe their own clue fully and apply it to their suspicion map.
- Possessed bots ignore their clue (do not apply it to suspicion).

**`hear(speaker: number, line: Line): void`**
- Called when any player (bot or human) says something.
- Each bot weighs the line by their trust in the speaker (`trust(bot, speaker) = max(0.15, 1 - suspicion[speaker] / 5)`).
- Accusation from the same speaker about the same target only counts once per round (tracked via a `Set<string>` of `"speaker>target"` keys, cleared each round).
- When a bot hears `{ kind: 'defend', blame: X }`, the bot's suspicion of the defender goes down by 0.4 * trust.
- When a bot hears an accusation, another bot who already suspects the same target (suspicion > 1.8) may reply with agreement or the accused may defend.

**`speak(bot: number, alive: ReadonlySet<number>): Line`**
- Returns what the bot wants to say.
- Human bots: share their clue (once per clue), accuse the most suspected seat, or defend if under pressure (suspicion above 4).
- Possessed bots: pick a scapegoat (the human everyone suspects most, excluding the Possessed bot itself), make up a clue framing the scapegoat (one-of or next-to), or defend if under pressure.

**`reply(accused: number, by: number, alive: ReadonlySet<number>): Line | null`**
- Returns a short Defend line from the accused bot blaming someone else (usually the top-suspected seat, but may blame the accuser if no better target), or null if no reply.
- Called when the accused bot might want to defend.

**`agreer(target: number, accuser: number, alive: ReadonlySet<number>): number | null`**
- Returns the index of a bot (not the target, not the accuser) who also suspects the target (suspicion > 1.8), or null.
- Used for follow-up accusations: when one bot accuses, another who already suspects the same person agrees.

**`vote(bot: number, alive: ReadonlySet<number>): number`**
- Returns the seat the bot votes for (the most suspected seat, with added noise ±1.6 to break ties).
- Possessed bots vote for the scapegoat; human bots vote for the seat they suspect most.

**`newRound(): void`**
- Called at the start of each round to clear the "already counted this accusation" set.

**`everyoneLearns(clue: HushClue): void`**
- Called when the Ghost announces a truth (e.g., "X is human" event).
- All human bots apply the clue at full weight.

**`cursed(seats: readonly number[], weight = 0.5): void`**
- Called when a Curse happens, passing the 3 seats at the curse's center (curser - 1, curser, curser + 1, wrapping, only alive).
- Human bots raise suspicion of those 3 seats by `weight` (default 0.5, matching the balance in doc 12).

**FR1.5:** Bot names SHALL be chosen randomly from this list at the start of each game:
```ts
const BOT_NAMES = ['Mia', 'Ravi', 'Sam', 'Lena', 'Arjun', 'Zoe', 'Kabir', 'Nora', 'Leo', 'Isha', 'Dev', 'Ana'];
```

**FR1.6:** The human player (index 0) is always named "You" in the game state; bots get random names from `BOT_NAMES`.

**FR1.7:** A `Line` is one of:
```ts
type Line =
  | { kind: 'claim'; s: HushClue }
  | { kind: 'accuse'; target: number }
  | { kind: 'trust'; target: number }
  | { kind: 'defend'; blame: number };
```

**FR1.8:** Suspicion is weighted when hearing a line:
- `'claim'`: apply the statement to the bot's suspicion at weight `CLAIM_WEIGHT * trust` (0.4 from spikes/hush-bots.ts)
- `'accuse'`: +1.1 * trust suspicion to the target, +1.6 to the speaker if the target is the listening bot itself
- `'trust'`: -0.8 * trust suspicion to the target
- `'defend'`: +0.6 * trust suspicion to the blamed, -0.4 * trust to the defender

**FR1.9:** Accusation deduplication: once a speaker accuses a target in a round, saying it again does not add more suspicion (key: `"speaker>target"` in a `Set`, cleared each round by `newRound()`).

**FR1.10:** Vote noise is `VOTE_NOISE = 1.6` (from spikes/hush-bots.ts).

### FR2: Challenges (R28, pure)

**FR2.1:** `src/game/challenges.ts` SHALL extend the existing stub with full implementations.

**FR2.2:** The file SHALL export:
```ts
export type ChallengeType = 'song' | 'knocks' | 'catch';
export const CHALLENGES: ChallengeType[] = ['song', 'knocks', 'catch'];
```

**FR2.3:** Each challenge has:
- A setup that generates random data (a 4-rune song, a knock count 4–8, 4 spirit appearances)
- A UI state machine (waiting → countdown → play → result)
- A win check: exact match for song, correct count for knocks, at least 3 of 4 for catch

**Song (memory):**
- 4 runes (`☾`, `✶`, `☉`, `✦`) each tied to a frequency (392, 494, 587, 740 Hz)
- Ghost plays the sequence (each rune 480 ms on, 160 ms off)
- Player taps them back in the same order
- Win if all 4 match; fail on first mismatch or 9 s timeout

**Knocks (listening):**
- Ghost knocks 4–8 times at random intervals (260–680 ms between knocks)
- Player picks from 3 choices: `[count - 1, count, count + 1]` shuffled
- Win if correct

**Catch (speed):**
- 4 spirit buttons appear one at a time (900 ms each, with 250–650 ms gaps)
- Player taps each before it vanishes
- Win if at least 3 caught

**FR2.4:** The challenge functions SHALL be pure and synchronous where possible, with async UI integration handled in the controller.

**FR2.5:** Challenges rotate by round: `challengeOrder[(round - 1) % 3]` so rounds feel different.

### FR0: Seeded RNG helper (new, for deterministic testing)

**FR0.1:** `src/game/rng.ts` SHALL export a seeded RNG helper using the mulberry32 algorithm.

**FR0.2:** The file SHALL export:
```ts
/**
 * Create a seeded RNG using mulberry32 algorithm.
 * Returns a function that behaves like Math.random() (returns [0, 1)).
 */
export function seededRNG(seed: number): RNG;
```

**FR0.3:** The implementation SHALL:
- Accept a 32-bit unsigned integer seed
- Return a function that generates deterministic pseudo-random values in [0, 1)
- Be a simple, fast, one-state algorithm suitable for testing (not cryptographic)

**FR0.4:** A small test SHALL verify:
- The same seed produces the same sequence
- Different seeds produce different sequences
- Output values are in [0, 1)

### FR3: Play alone controller (R26, no DOM)

**FR3.1:** `src/app/play-alone.ts` SHALL export a `PlayAloneController` class with no DOM imports.

**FR3.2:** The controller constructor SHALL accept options:
```ts
interface PlayAloneOptions {
  rng: RNG;
  wait: (ms: number) => Promise<void>;
  fast: boolean; // if true, divide all durations by 8 for rapid testing
  forceRole?: 'human' | 'possessed'; // force the human player's role (for testing and demos)
}
```

**FR3.3:** The controller SHALL use the injected `wait` function instead of real timers:
- UI passes `(ms) => new Promise(r => setTimeout(r, ms))` (or divided by 8 if `?fast`)
- Tests pass `() => Promise.resolve()` (instant) so a whole night runs in well under 10 seconds

**FR3.4:** The controller SHALL:
- Run a full HUSH game with 1 human (candle 0) + 4 bots (candles 1–4)
- Create a `Bots` instance and a `GameState` from `assignRoles(5, rng)`
- If `forceRole` is set, swap the human's role after assignment
- For each round:
  - Pick an event (R31)
  - Run the human's challenge (emit typed event: "challenge-start", wait for UI to call `submitChallenge(won: boolean)`)
  - Generate clues for all players using `makeClues` (R29)
  - Encode the human's clue payload as small JSON bytes into Wail frames using `splitPayload`, `resaltFrame`, pass through `GgwaveModem.encode`, then `GgwaveModem.feed` on a second modem instance in 1024-sample chunks, `decodeFrame` and `createReassembler`, with CRC-16 and CRC-32 checks (see `examples/hello-sound.test.ts`)
  - If the human is Possessed and curses (triggered by UI calling `curse()`), or if a Possessed bot curses this round (45% chance, at most once per game), mix ghost-like tones into the waveform at equal amplitude before decoding
  - Emit "hush-start" with the real waveform (`Float32Array` and sample rate) so the UI plays the actual Ghost sound through Web Audio
  - Feed waveform to decoder, check CRC-16 and CRC-32
  - Emit "hush-end" after the voice finishes
  - Emit "clue-ready" with the decoded clue (or null if CRC failed)
  - Run the talk phase: emit "talk-start", wait 35 seconds (or until `skipToVote()` called), bots speak via `bots.speak()`, emit "bot-line" for each
  - Run voting: emit "vote-start", wait for UI to call `submitVote(target: number)`, then bots vote via `bots.vote()`
  - Emit "reveal" with the voted seat and their role
  - Check winner via `winner(state, voteCount)` (R30); if game ends, emit "end" with winner and stats
- Track XP and badges (R32) in `src/game/progress.ts` (already exists)

**FR3.5:** The controller SHALL expose these methods:
- `start(): void` — begin the game
- `say(line: Line): void` — human player says a line (quick-say, Accuse, Defend, claim clue); bots hear it and may reply or agree
- `curse(): void` — Possessed human curses (only during hush-start, once per game); mixes ghost tones, marks 3 ring seats (curser-1, curser, curser+1 wrapping) as cursed
- `submitChallenge(won: boolean): void` — called by UI when challenge completes
- `submitVote(target: number): void` — called by UI when player votes
- `skipToVote(): void` — called by UI to end talk phase early
- `on<K extends keyof PlayAloneEvents>(event: K, handler: (e: PlayAloneEvents[K]) => void): void` — subscribe to typed events
- `dispose(): void` — clean up modems and listeners

**FR3.6:** Events SHALL be fully typed using a `PlayAloneEvents` type map:
```ts
interface PlayAloneEvents {
  'roles-assigned': { myRole: Role; names: string[] };
  'event': { event: Event | null };
  'challenge-start': { kind: ChallengeType; data: ChallengeData };
  'hush-start': { samples: Float32Array; sampleRate: number }; // play this through Web Audio
  'hush-end': {};
  'clue-ready': { clues: HushClue[]; won: boolean; cursed: boolean }; // array of 0, 1, or 2 clues
  'truth': { clue: HushClue }; // Ghost tells everyone one human
  'silence': { ms: number }; // silence event: first 10s nobody speaks
  'you-are-out': {}; // emitted once when human is banished
  'talk-start': { duration: number };
  'bot-line': { bot: number; line: Line };
  'vote-start': {};
  'vote-cast': { from: number; to: number };
  'tie': { seats: number[] }; // tie-breaking event
  'reveal': { seat: number; role: Role };
  'end': { winner: 'living' | 'possessed'; stats: GameResult };
}
```

**FR3.7:** The modem signal path SHALL match `examples/hello-sound.test.ts`:
- `splitPayload(clueBytes, { kind: 0, flags: { compressed: false, locked: false, broadcast: true } })`
- For each frame: `resaltFrame(frame, salt)` with a random salt
- `txModem.encode(frame)` → `{ ok: true, samples: Float32Array }`
- Feed samples to `rxModem.feed(samples)` in 1024-sample chunks
- For each decoded bytes: `decodeFrame(bytes)` returns frame or null if CRC-16 fails
- `reassembler.feed(frame)` returns `{ status: 'complete', payload }` only if CRC-32 matches
- Serialize clue as small JSON: `new TextEncoder().encode(JSON.stringify(clue))`

**FR3.8:** When a curse happens (human Possessed or bot Possessed), the controller SHALL:
- Generate 3 ghost-like tones: `txModem.encode(randomFrame)` for 3 random frames, 260 ms apart
- Mix them into the human player's clue waveform at **equal amplitude** (1:1, not 50%) before passing to `rxModem`
- Track which seats lost their clue: `[curser - 1, curser, curser + 1]` modulo 5, wrapping, only if alive
- Call `bots.cursed(seats, 0.5)` so bots raise suspicion of those 3 seats

**FR3.9:** The human player's clue decode SHALL be real: if the reassembler returns anything other than `{ status: 'complete', payload }`, or if the CRC-32 fails, the clue is lost and `clue-ready` emits `{ clue: null, cursed: true }`.

**FR3.10:** When the human (seat 0) is banished:
- Emit `'you-are-out'` event once (first round after banishment, tracked via a flag)
- Skip challenge, clue generation, and vote for the human
- Never compute clues, call `readClue`, or wait for votes from the banished human
- Bots continue playing normally
- The game continues to the end with the winner determined by bots only

**FR3.11:** Bot curse logic:
- If the Possessed player is a bot (not seat 0), alive, and has not cursed yet:
  - From round 1 onwards, the bot curses with 45% chance on each clue round
  - A bot can curse at most once per game (tracked via `curseUsed` flag)
- If the human is Possessed, `curse()` is accepted only while a broadcast is playing (between `'hush-start'` and `'hush-end'`) and once per game

**FR3.12:** Curse effect details:
- Cursed seats are `[curser - 1, curser, curser + 1]` modulo 5, wrapping over 5 seats, alive only
- Bots in cursed seats do NOT read their clue that round (no `readClue` call)
- Call `bots.cursed(cursedSeats, 0.5)` to raise suspicion of all 3 seats
- The human's clue (seat 0) is lost only if seat 0 is one of the cursed seats
- When seat 0 is cursed, always encode the human's REAL clue (never JSON `"null"`)
- Mix ghost tones over the WHOLE signal by tiling ggwave bursts end-to-end (tile bursts to cover every sample, mixed 1:1)
- The received clue is whatever decodes (null if CRC fails due to interference)

**FR3.13:** Ghost events (R31):
- **Blackout:** One random alive player gets no clue (not always the human; 20% chance it's the human)
- **Double clue:** A challenge winner gets two clues; change `'clue-ready'` to `{ clues: HushClue[]; won: boolean; cursed: boolean }` and send both clues (clear and foggy) through the modem
- **Gift of truth:** Emit `'truth'` event with `{ clue: HushClue }` so the human sees it too (not only the bots); call `bots.everyoneLearns(clue)`
- **Silence:** The first 10 seconds of talk (through `this.wait(10_000)`), nobody speaks; emit `'silence'` event with `{ ms: 10000 }`

**FR3.14:** Timing:
- Use one source of speed control: the controller's private `wait()` method already divides by 8 when `fast` is true
- Never divide by 8 elsewhere in the code
- Do not mix `Date.now()` with the injected wait
- Schedule talk phase as a list of relative delays through `this.wait()`
- Use `this.wait()` for all delays, including bot reply delays in `say()`, so tests stay deterministic

**FR3.15:** Vote handling:
- Ties are decided by the Ghost at random among the tied seats only (use `rng`)
- Emit `'tie'` event with `{ seats: number[] }` listing all tied seats
- The human cannot vote for themselves or a banished seat (ignore such `submitVote` calls)
- Use `banish()` from `src/game/rules.ts` to update state after each vote

**FR3.16:** Sample rate:
- Use the modem's sample rate from the config constant `SAMPLE_RATE = 48000`
- Never use a literal sample rate in multiple places
- Always pass `SAMPLE_RATE` to modem creation and to `'hush-start'` events

### FR4: UI screens for Play alone

**FR4.1:** Replace the placeholder `src/ui/PlayAlone.tsx` with the full game flow:
- Title → How to play (optional) → Join animation → Role reveal (hold to see) → Rounds (Hush overlay, challenge, clue, talk, vote, reveal) → End

**FR4.2:** Every screen SHALL import strings from `src/ui/i18n/en.ts` and `hi.ts` via `useI18n()`.

**FR4.3:** Screens SHALL use the table API from spec 07 (`createTable`, `setNames`, `figure`, `candle`, `addArrow`, etc.).

**FR4.4:** Sound SHALL come from a small `src/ui/sound.ts` module built on Web Audio:
- `startDrone()`: low ambient drone (55 Hz sawtooth, filtered)
- `droneTo(level, seconds)`: fade the drone volume
- `heartbeat(vol)`: two thumps (synthesized kick drum)
- `heartLoop(bpm: () => number, vol): () => void`: looping heartbeat, returns stop function
- `tone(freq, duration)`: simple sine or triangle tone
- `knock()`: synthesized door knock
- `tick()`: short noise burst for UI feedback
- `vibrate(pattern)`: calls `navigator.vibrate` if supported
- `ghostVoice(bodyBytes): Promise<void>`: plays a Wail frame through the real modem (builds a random frame, encodes, plays samples)
- `blow()`: candle extinguish sound (filtered noise)
- `sting(dark: boolean)`: victory or defeat chord
- `scream()`: jump-scare sound (falling shriek, calm mode makes it quieter)

**FR4.5:** The step bar SHALL show 4 steps: Role, Clue, Talk, Vote. Active step is highlighted, completed steps are dimmed.

**FR4.6:** The status line SHALL show short messages ("Mia joined", "Round 2 of 2", "Blackout") that clear after a few seconds.

**FR4.7:** The clue panel (pinned during talk) SHALL show "Your clue: X" in green text, or "Cursed. No clue this round." in red.

**FR4.8:** Chat SHALL show the last 3–4 messages (portrait: 3, landscape: 4), each with the speaker's name in bold.

**FR4.9:** Quick-say buttons SHALL appear during talk (if the human is alive):
- 🫵 Accuse (tap a name tag)
- 🛡️ Defend me (tap who to blame instead)
- 📜 Share clue (shows your clue in chat)
- 🎭 Fake a clue (Possessed only: tap who to frame, makes up a one-of clue)

**FR4.10:** Vote SHALL let the human tap a name tag to vote; bots vote automatically after a short delay (700 ms between votes).

**FR4.11:** Vote arrows SHALL draw from each voter's name tag to their target's name tag using the SVG overlay from spec 07.

**FR4.12:** Reveal SHALL:
- Dim all candles except the accused
- Play 3 heartbeats with accelerating BPM
- Show HUMAN (green) or POSSESSED (red) in large display font
- If Possessed: glitch effect (CSS animation), red eyes on the figure (via `figure(i, 'possessed')`), scream sound, jump-scare flash (calm mode off)
- If Human: softer sting, no flash
- Blow out the candle, play smoke effect via the table

**FR4.13:** End screen SHALL show:
- Winner: "HUMANS WIN" (green) or "THE GHOST WINS" (red)
- Subtitle: "Dawn broke. The possessed player survived the night." or "You found the possessed player." etc.
- Roles: each player's name and role (green for Human, red for Possessed)
- XP gained: "+310 XP"
- Level bar: animated from old XP % to new XP %, with "Level up! Level 3" if leveled
- Badges earned this game (emoji + name, e.g., "🏆 First win")
- Teaser: "Next game: new players, new clues, new challenges." (random pick from 3 options)
- Play again button

**FR4.14:** XP and badges SHALL save to `localStorage` under `hush.progress.v1` as JSON:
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
```

**FR4.15:** Badges SHALL be awarded using the pure functions in `src/game/progress.ts` (already exists):
- 🏆 First win: `checkFirstWin(stats)`
- 👁️ Sharp eye: caught them in round 1 (tracked in-game, awarded if human won and caught in round 1)
- 🎭 Master liar: won as Possessed (tracked across games, awarded when `gamesWonAsPossessed >= 1` for now, changed to 3 in future)
- 🧠 Perfect memory: won all challenges in a game (tracked in-game, awarded if `challengesWon === challengesPlayed` and `challengesPlayed >= 2`)
- 🕯️ Ghost friend: reached level 3 (awarded when `levelFor(xp) >= 3`)

**FR4.16:** Hold-to-see (role and clue) SHALL:
- Show a button "Hold to see your role" or "Hold to see your clue"
- On pointerdown: set pointer capture, fill the overlay, start a heartbeat loop
- On pointerup: if held for ≥1000 ms, resolve and clear the button; else stay
- The overlay shows the big text ("POSSESSED" or the clue), the CSS class (red/green/clue/curse), and a subtitle ("Keep it secret. Lie. Survive until dawn.")

**FR4.17:** Challenge screen SHALL:
- Show the challenge title ("Repeat the ghost's song")
- Show the rule ("The ghost plays 4 runes. Tap them back in the same order.")
- Ready button → 3-2-1 countdown (tone on each count) → play
- After play: result ("You win a clear clue!" or "Too bad. Your clue will be foggy.")
- Return to the main table HUD

**FR4.18:** The Hush ritual (R35) SHALL:
- Show "HUSH" with 🤫 emoji, vibrate once, and "Stay silent while the Ghost speaks"
- Block all input except the Curse button (Possessed only)
- Play the Ghost's voice (real modem)
- If Possessed and not yet cursed, show a "Curse" button; on tap, play ghost-like tones and trigger the glitch effect
- Clear the overlay when the voice ends

**FR4.19:** Errors (R33) SHALL use the `<GhostError />` component from spec 04-hush-app.

**FR4.20:** The low-power notice (R38) and the no-WebGL notice (R33) SHALL be shown once by this spec's UI when the table controller reports them via the `onModeChange` callback.

### FR5: Testing (R26, R28, bots)

**FR5.1:** `tests/app/R26.play-alone.test.ts` SHALL run a full game with a fixed RNG seed and an instant wait function:
- Create controller with `{ rng: seededRNG(42), wait: () => Promise.resolve(), fast: false }`
- The game SHALL complete in well under 10 seconds (all waits are instant)
- Assert: The game starts with 5 players (1 human, 4 bots)
- Assert: Each round, the human's clue arrives through the in-memory modem (decoded bytes match encoded bytes when not cursed)
- Assert: When a Possessed bot (or human if forced role) curses, the human's clue decode fails for that round only (CRC-32 mismatch or reassembler returns incomplete), and the next round's clue succeeds
- Assert: The 3 seats at the curse center (curser-1, curser, curser+1, wrapping, alive only) are marked cursed and bots raise suspicion of them
- Assert: After 2 votes (or when all Possessed are caught), the game ends with a winner
- Assert: XP is calculated correctly

**FR5.2:** `tests/app/R26.play-alone.test.ts` SHALL also test URL flag options:
- Create controller with `{ fast: true }` and verify all waits are divided by 8
- Create controller with `{ forceRole: 'possessed' }` and verify the human is Possessed
- Create controller with `{ forceRole: 'human' }` and verify the human is Human

**FR5.3:** `tests/game/R28.challenges.prop.test.ts` SHALL assert (numRuns 300):
- For random song sequences, the win check returns true only if the input matches exactly
- For random knock counts, the win check returns true only if the input equals the count
- For random catch attempts, the win check returns true if at least 3 of 4 are caught

**FR5.4:** `tests/game/bots.prop.test.ts` SHALL assert (numRuns 300):
- Accusations from the same speaker about the same target are counted once per round
- A bot never votes for itself
- After `newRound()`, a previously counted accusation can be counted again
- When `cursed(seats, weight)` is called, all human bots raise suspicion of those seats by `weight`

**FR5.5:** `tests/game/rng.test.ts` SHALL verify:
- The same seed produces the same sequence
- Different seeds produce different first values
- Output values are in [0, 1)

### FR6: Play-test fixes (Dec 2, 2026)

**FR6.0:** `src/ui/PlayAlone.tsx` SHALL show a loading state: from mount until the controller emits `'roles-assigned'`, show a centered Ghost line "The Ghost is lighting the candles…" with a soft pulsing candle glyph (no animation in calm mode), plus a short sub line "First visit takes a moment. After this, it works offline." (en + natural Hindi in hi.ts, double quotes for strings with apostrophes).

**FR6.1:** `src/ui/App.tsx` SHALL only render `<PlayAlone>` when `screen === 'alone'` and give it a `key` prop that increments on each "Play alone" navigation, so a new game mounts fresh (audio and table start from user tap, not page load).

**FR6.2:** `src/ui/PlayAlone.tsx` SHALL fix stale closures by storing live values (`picking`, `phase`, `names`, `myRole`, `banished`, `cursedUsed`) in a `useRef` that updates on every render, and have all handlers (including `onTagTap`) read `liveRef.current` instead of closure state.

**FR6.3:** The talk timer SHALL be a CSS animation (`animation: timer-countdown var(--talk-ms) linear forwards`) that animates `transform: scaleX(1)` to `scaleX(0)`, not a `requestAnimationFrame` loop that re-renders 60 times per second.

**FR6.4:** Low-power and no-WebGL notices SHALL be non-blocking toasts at the top (z-index 30, auto-hide after 5s, tap to close), not blocking `<GhostError>` dialogs that cover the challenge.

**FR6.5:** `initAudio()` failure SHALL show the R33 no-Web-Audio Ghost error toast (`t.errorNoWebAudio.line` and `t.errorNoWebAudio.explanation`), not a 'webgl-failed' error.

**FR6.6:** All hard-coded English strings in `src/ui/PlayAlone.tsx` SHALL move to `src/ui/i18n/en.ts` and `src/ui/i18n/hi.ts`:
- `'Tap a name to vote them out'` → `t.tapNameToVote`
- `'Tap a name to accuse them'` → `t.tapNameToAccuse`
- `'Tap a name to shift blame'` → `t.tapNameToShiftBlame`
- `'Tap a name to frame them'` → `t.tapNameToFrame`
- `'You'` → `t.you`
- `` `Player ${n}` `` → `t.playerN(n)`
- `` `Bot ${n}` `` → `t.botN(n)`
- `` `${name} is human.` `` → `t.nameIsHuman(name)`
- `` `I think it's ${name}.` `` → `t.iThinkIts(name)`
- `` `I'm human! Look at ${name}.` `` → `t.imHumanLookAt(name)`
- `` `My clue: ${clueText}` `` → `t.myClue(clueText)`
- `'and'` (in same-side clue) → `t.clueSameAnd`

**FR6.7:** The HUD (`src/ui/play-alone.css`) SHALL have `z-index: 10` (not 5) so the step bar, status line, and chat sit above the canvas (z-index 0) and name tags (z-index 2), ensuring readability on 1500×780 laptop and 375×812 phone in portrait and landscape.

### FR7: Play-test round 2 fixes (Dec 2, 2026, evening)

**FR7.1 (Missing CSS):** Complete CSS SHALL be written for all challenge, hold-to-see, hush, reveal, and end screen components in `src/ui/play-alone.css`, matching the look in `spikes/feel.html`. Buttons and runes at least 56 px; layout must work at 375×812 and 1500×780; panels use `var(--panel)` with backdrop blur.

**FR7.2 (Acknowledge gates):** `src/app/play-alone.ts` SHALL add `acknowledge(): void` method that acts as a Promise-based gate. After `'roles-assigned'` and after `'clue-ready'`, the controller waits until the UI calls `controller.acknowledge()`. The HoldToSee `onDone` callback calls `acknowledge()`. The test's auto-player calls `acknowledge()` on those events (do not weaken assertions).

**FR7.3 (Clue text uses names):** Clue text SHALL use player names from the live names array (and "you" for seat 0) instead of seat numbers ("Player 3 and Player 4" → "Ravi and Sam"). Templates in `en.ts` and `hi.ts` accept name parameters.

**FR7.4 (Bot line variety):** Every bot line kind SHALL have at least 4 phrasings in `en.ts` and `hi.ts`. Bots pick one with the game RNG, never the same phrasing twice in a row in one talk phase. Include the target's name where it fits.

## Non-functional requirements

### NFR1: Layer rules

- `src/game/bots.ts` and `src/game/challenges.ts` are pure (no DOM, no Web Audio, run in Node)
- `src/app/play-alone.ts` has no DOM imports (no Preact, no HTML elements)
- `src/ui/` screens import from `app/`, `game/`, `protocol/`, `modem/`, `audio/`

### NFR2: Performance

- 60 FPS target on mid-range Android
- 35-second talk phase with 7 bot lines feels natural (not rushed)
- Challenge UI responds instantly (no lag between tap and feedback)

### NFR3: Pacing

- A first game on a laptop takes about 5 minutes (2 rounds, 35 s talk, 10 s challenges, reveals)
- `?fast` mode (0.15× timers) lets a game finish in under 1 minute for testing

### NFR4: Accessibility

- Every sound event has a text equivalent (status line, chat message, or screen text)
- Calm mode disables flashing, shaking, glitch effects, and the jump-scare
- Buttons are ≥48px, focus rings visible
- WCAG AA contrast

### NFR5: Base path

- All URLs are relative (no leading `/`) to work under `/wail/` on GitHub Pages

## Out of scope

- Multiplayer join and broadcast (spec 08)
- 6–8 players (future work after simulating balance)
- Real microphone input (Play alone never asks for mic permission)
- Advanced bot personalities (the suspicion model is simple, effective, and matches the prototype)
- Voice chat, spectator mode, rematch without reload

## Notes

- The design reference in `spikes/feel.ts`, `spikes/hush-bots.ts`, `spikes/hush-challenges.ts`, and `spikes/hush-audio.ts` is prototype code. Read for the pacing, bot logic, and challenge flow, but write fresh production code.
- Keep the prototype's feel: silence before every Ghost message, quick-say buttons, bots that pressure quiet players, the cinematic reveal.
- The modem test (in-memory encode → decode) proves the protocol works without a mic or network.
- Judges see this first. The first 30 seconds decide if they keep playing.


### FR9: Play-test round 4 fixes (Dec 2, 2026, Task 29)

**FR9.1 (Two Possessed bug):** When `forceRole` is specified, `src/app/play-alone.ts` SHALL swap seat 0's role with a seat that actually has the forced role, ensuring exactly one Possessed remains. Add a property test over many seeds: for `forceRole` undefined, 'human', and 'possessed', exactly one seat is Possessed and seat 0 has the forced role (or any role if undefined).

**FR9.2 (Curser loses their clue):** When seat 0 curses, seats 4, 0, and 1 are cursed (ring neighbors, wrapping). The curser's clue must be lost by the real modem failure (noise over the whole broadcast) as for a bot curse. `curse()` during the broadcast SHALL be applied before the receiver decodes (the controller decodes after the broadcast wait). Add a test: `forceRole 'possessed'`, call `curse()` on 'hush-start', assert that round's `clue-ready` has no clues and `cursed: true`.

**FR9.3 (No Curse feedback):** On tapping Curse:
- The HUSH overlay glitches (short CSS glitch/shake, skipped in calm mode)
- The subtitle changes to a line like "You cursed the Ghost's voice. Nearby clues are lost." (en + hi)
- The phone vibrates

**FR9.4 (Vote arrows over end screen):** When 'end' event arrives, `src/ui/PlayAlone.tsx` SHALL call `table.clearArrows()` to clear all vote arrows.

### FR10: Bug fixes for first-minute judge experience (Dec 2, 2026, Task 31)

**FR10.1 (Black table):** `src/ui/PlayAlone.tsx` SHALL always render the table container (the `<div ref={rootRef} class="table-container" />`), even while `loading === true`. The loading screen SHALL be an overlay (position absolute, z-index 50, pointer-events auto) on top of the table container, never conditionally unmounted. After `createTable` returns, assert `tableRef.current !== null`; throw an error if null.

**FR10.2 (Empty clue list):** When the clue list is empty (Blackout or decode failure), `HoldToSee` SHALL show a Ghost line instead of a blank fate overlay. The `'clue-ready'` event SHALL include a `reason` field: `'blackout' | 'lost' | null`.
- If `reason === 'blackout'`: show `t.clueEmptyBlackout` ("The candle went out. The Ghost told you nothing this round.")
- If `reason === 'lost'`: show `t.clueEmptyLost` ("The Ghost's voice broke apart. No clue this round.")
- If `reason === null` and clues are empty: treat as 'lost' (defensive).
- Add strings to `en.ts` and `hi.ts` (natural Hindi, no machine translation).

**FR10.3 (No challenge result):** After the challenge ends (UI calls `submitChallenge(won)`), the controller SHALL emit a new event `'challenge-result'` with `{ won: boolean }`, wait 2 s (via `this.wait(2000)`, respecting `?fast`), then proceed to `generateClues`. The UI SHALL show a fixed overlay (z-index 20, centered):
- If won: `t.challengeResultWon` ("You won. Your clue will be clear.") (green)
- If lost: `t.challengeResultLost` ("You lost. Your clue will be foggy.") (muted)
- Calm mode: no animation, just opacity fade in/out.
- Add strings to `en.ts` and `hi.ts`.

### FR11: See the sound (the wow moment; the core tech is invisible today) (Dec 2, 2026, Task 32)

**FR11.1 (Live spectrogram):** While the Ghost speaks, the HUSH overlay SHALL show a live spectrogram of the exact samples being played. Use an `AnalyserNode` on the playback path in `sound.ts`: when `playSamples(samples)` is called, connect the buffer source to an analyser, then to master gain. Export `getPlaybackAnalyser(): AnalyserNode | null` from `sound.ts`. In `HushOverlay.tsx`, draw a scrolling canvas spectrogram (green phosphor look: `var(--green)` glow on black, scanline effect, 300×120 px). Update every `requestAnimationFrame` with `analyser.getByteFrequencyData(dataArray)`, draw bars left-to-right, scroll left by 2 px per frame. Calm mode and `prefers-reduced-motion`: show a static progress bar instead (animated width 0% → 100% over broadcast duration).

**FR11.2 (Frame chips):** Show a strip of frame chips (small rounded squares, 12px × 12px, 4px gap, horizontal wrap). Total chips: `frames × 3` (e.g., 2 frames × 3 passes = 6 chips). The controller SHALL decode progressively in step with playback (feed each chunk when its audio time has passed, using the injected wait) and emit `'frame-heard'` events: `{ pass: number; index: number; total: number; ok: boolean }`. As each `'frame-heard'` arrives, light up the chip: green if `ok === true`, red if `ok === false`. Calm mode: no animation, just show/hide with opacity.

**FR11.3 (Progressive decoding):** `src/app/play-alone.ts` SHALL change `generateClues()` to decode progressively:
- Build the final mixed waveform (clean audio, with curse noise mixed in if the human calls `curse()` before decode starts).
- Split the waveform into slices at frame boundaries (use the frame air times from modem speed config).
- Emit `'hush-start'` with `{ samples: finalMixedWaveform, sampleRate, sliceLengths: number[] }` (lengths in samples, not Float32Arrays).
- After emitting `'hush-start'`, loop over slices of the final mixed audio:
  - For each slice, wait for its audio duration (`sliceLength / sampleRate * 1000`).
  - Feed slice to `rxModem.feed`, emit `'frame-heard'` once per slice: `ok` is true only if that slice produced a frame whose CRC-16 passed. A slice that decodes nothing still emits `{ ok: false }`. The count is always `frames × 3`.
  - Continue until all 3 passes are done (never stop early; the audio plays all 3 passes, so feed and emit for every slice).
  - Remember the payload from the first complete reassembly; ignore later completions.
- Emit `'clue-ready'` after the last slice is fed, with the remembered payload (or null if no complete reassembly).

**FR11.4 (Message complete):** When the message is complete and its CRC-32 passes, the HUSH overlay SHALL show a line `t.hushMessageComplete` ("Message complete. CRC-32 ✓") in green, then `t.hushOpeningBox` ("Opening your sealed box…"), wait 500 ms, then hide the HUSH overlay and show HoldToSee for the clue. Never show the clue text in the HUSH overlay; the clue stays hold-to-see.

### FR12: One scream, five secrets (Dec 2, 2026, Task 33)

**FR12.1 (Key pairs at game start):** At game start, `src/app/play-alone.ts` SHALL create a Ghost key pair with `createKeyPair()` and one key pair per seat (5 total: human + 4 bots). Derive shared keys for each seat with `deriveSharedKey(seatPrivateKey, ghostPublicKey, gameId)`. Store in the controller: `private seatKeys: Array<{ keyPair: CryptoKeyPair; sharedKey: CryptoKey }>`.

**FR12.2 (Build every alive seat's box each round):** For each alive seat:
- Generate clear and foggy clues with `makeClues(state, seat, rng)`.
- Pick one blackoutTarget per round for all seats (before the loop).
- Build the clue box with `makeClueBox(state, seat, event, blackoutTarget, rng)` from spec 10 task 33 (returns a box object).
- Encode the box with `encodeClueBox(box)` (returns bytes).
- Seal the bytes with that seat's shared key: `seal(sharedKey, iv, encodedBox)` where `iv = ivFor('clue', round, seat)`.
- Fingerprint is `fingerprint()` from the keyx module (same as GhostSession uses).
- Add to the clue message: `{ fingerprint, sealedClues }`.
- Encode the clue message with `encodeClue(round, event, players)`.
- Split, resalt frames, broadcast 3 passes through the real modem (same as today, but payload is the multiplayer clue message, not JSON).
- Use modem speed `'fast'` like multiplayer.

**FR12.3 (Human decodes and opens their box):** After reassembly, parse the clue message with `decodeClue(payload)`. Find the human's box by fingerprint. Open the box with the human's shared key: `open(sharedKey, iv, sealedClues)` where `iv = ivFor('clue', round, 0)`. Decode the opened box with spec 10's `decodeClueBox(plaintext)` → `{ clear, foggy, event }`. Pick clear or foggy based on human's challenge result. Emit `'clue-ready'` with chosen clues.

**FR12.4 (Bots open their own boxes):** After the human's box is opened, loop through bots (seats 1–4). For each bot: find its box by fingerprint, open with its shared key (`iv = ivFor('clue', round, seat)`), decode with `decodeClueBox(plaintext)`, pick clear or foggy based on bot's challenge result (keep today's rule in play-alone.ts for which half of its box a bot reads; do not invent a new 70% rule). Call `bots.readClue(bot, chosenClue)`. Curse rules stay the same: cursed seats do not read their clue, whether human or bot.

**FR12.5 (HUSH overlay shows locked boxes):** The controller SHALL emit a new event `'sealed-boxes'` with `{ boxes: Array<{ seat: number; hex: string }>; opened: boolean }` after the clue message decodes (hex = first 4 bytes of that seat's ciphertext). The HUSH overlay SHALL show a row of boxes (one per seat):
- Seat name (e.g., "You", "Mia", "Ravi", "Sam", "Lena").
- First 4 bytes of that box's ciphertext in hex (e.g., `A3 F2 1B 09`).
- LockIcon from `src/ui/icons.ts` (spec 04 task 37 adds it; it is built first).
- When the human's box opens, change the human's box to show "Opened with your key" (green) and "Your clue: [hold to see]".
- Every other box stays locked with "Only [Name]'s phone can open this" (muted).
- Calm mode: no animation, just show/hide.

**FR12.6 (End screen: "What the Ghost told each phone"):** The controller SHALL keep a per-round record `{ round, seat, clues, blackout, cursed }` and include it in the `'game-end'` event (or whatever the end event is called today). The end screen SHALL show a new section (below roles, above XP):
- Heading: `t.endWhatGhostTold` ("What the Ghost told each phone").
- For each round: round number, then 5 rows (one per seat): seat name, the clue that seat actually read (from the per-round record).
- Add strings to `en.ts` and `hi.ts`: `endWhatGhostTold`, `endRoundN(n: number)`, `endSeatBlackout`, `endSeatCursed`.

**FR12.7 (Test sealed boxes):** `tests/app/R26.play-alone.test.ts` SHALL test that sealed boxes are readable. The test reads the sealed boxes from the `'sealed-boxes'` event plus a test-only getter for seat keys (injected via options), or by opening with keys the test gets from an injected option. Pick one approach and state it in the test comment.

### FR8: Play-test round 3 fixes (Dec 2, 2026, Task 28)

**FR8.1:** `.pick-overlay` SHALL have `pointer-events: none` and no backdrop blur on name tags. `.tags` (the SVG overlay with name labels) SHALL have `z-index` above `.pick-overlay` (e.g., 26 vs 25). While picking (vote, accuse, defend, fake), tappable name tags SHALL be highlighted (glow, cursor pointer); banished seats and the human's own seat are not tappable.

**FR8.2:** `src/ui/clue-text.ts` SHALL export one `clueText(clue: HushClue, names: string[], t: Strings): string` function. Seat 0 is formatted as `t.you`; other seats use `names[i]`. Every component (HoldToSee, CluePanel, formatLine in PlayAlone.tsx) SHALL use this single formatter.

**FR8.3:** Bot lines SHALL use the `*Variants` arrays from `en.ts` and `hi.ts` (at least 4 phrasings each). `formatLine` SHALL pick one variant with a seeded RNG, never the same phrasing twice in a row in one talk phase. After implementing variants, delete the old single-string keys (`botAccuseYou`, `botClaim`, etc.) from `Strings`, `en.ts`, and `hi.ts`.

**FR8.4:** RevealScreen SHALL add an acknowledge gate: after showing the verdict (minimum 3 seconds even with `?fast`), call `onDone()`, which calls `controller.acknowledge()`. The controller waits for this gate before proceeding to the next round. The cinematic (dim all but voted seat, 3 heartbeats, verdict, eyes red if Possessed) always plays for at least 3 s.

**FR8.5:** At the start of each round, `src/app/play-alone.ts` SHALL clear vote arrows via `clearArrows()` callback (passed in options) AND reset vote counts on tags. Banished seats' candles stay out and their tags show they are out (dimmed, struck name) via `figure(i, 'gone')`.

**FR8.6:** The broadcast wait SHALL use the real audio length (`(samples.length / sampleRate) * 1000`), never divided by 8. The `?fast` flag only shortens game timers (talk, challenge countdown, delays between bot lines), never the Ghost's voice duration. The HUSH overlay and Curse window SHALL stay visible for the full broadcast duration.

**FR8.7:** Readability over the 3D scene SHALL be improved:
- Step bar: 15px font, current step bright with `var(--green)` underline (3px), completed steps muted (`var(--muted)`)
- Chat: 16px lines on a `var(--panel)` background with `backdrop-filter: blur(6px)`, last 4 lines visible, speaker name bold
- Clue panel: 16px font
- Status line: 16px font, `var(--green)` color for Ghost messages
- Test at both 1568×765 (laptop) and 375×812 (portrait phone)

## Findings

### Finding 1: Double clue event test failure (Dec 2, 2026)

**Issue:** Test "double clue event delivers two clues" in `tests/app/R26.play-alone.test.ts` was failing because the Ghost's broadcast in `generateClues()` was sent only once. According to the protocol documentation (`.kiro/steering/protocol.md` and `tech.md`), ggwave can fail to decode certain (frame, salt) pairs, which is why every broadcast must be sent 3 times with a new salt per repeat.

**Fix:** Modified `src/app/play-alone.ts` line ~455 to build the broadcast as 3 passes over all frames, each frame resalted with a fresh RNG salt per pass, concatenated into one waveform. The curse noise (when seat 0 is cursed) now covers the whole 3-pass waveform so a cursed clue stays lost.

**Changed lines:**
```ts
// Before (single pass):
const audioChunks: Float32Array[] = [];
for (const frame of split.frames) {
  const resalted = resaltFrame(frame, Math.floor(this.options.rng() * 256));
  const encoded = this.txModem.encode(resalted);
  if (!encoded.ok) {
    throw new Error(encoded.error);
  }
  audioChunks.push(encoded.samples);
}

// After (3 passes with resalted frames):
// Build the broadcast as 3 passes over all frames, each frame resalted with a fresh rng salt per pass.
// ggwave never decodes some (frame, salt) pairs, so we broadcast 3 times with different salts.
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
```

**Verification:** The receiver feeds in 1024-sample chunks and stops at the first complete message, as designed. The comment explains why there are 3 passes.
