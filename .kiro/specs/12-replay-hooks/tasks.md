# Tasks: Replay hooks for Play alone

**Version:** 1.0  
**Date:** 2026-12-03  
**Depends on:** requirements.md, design.md

## Overview

Tasks are numbered sequentially. Each names exact files to create or modify, acceptance checks, and test files. Pure logic gets property or unit tests in `tests/`. Do not mark tasks done during spec creation.

---

## Task 1: Create memory module (pure, `src/game/`) [x]

**Files:**
- Create `src/game/memory.ts`

**What:**
Export `Memory` interface, `loadMemory(get)`, `saveMemory(memory, set)`, `updateMemory(...)`, and `defaultMemory()` as per design.md.

**Acceptance:**
- `loadMemory` returns default memory if key is missing, corrupt, or invalid.
- `loadMemory` never throws.
- `saveMemory` catches and ignores errors.
- `updateMemory` correctly increments `nights`, updates `lastWinner`, `lastRole`, `lastVotedFor`, `lastPossessed`, `lastFooled`, `streak` (increments if same side won, else resets to 0), `humanWins`/`ghostWins`, and `lastGreeting`.

**Tests:**
- Create `tests/game/memory.test.ts`
- Unit tests for `loadMemory` with valid, missing, and corrupt JSON.
- Unit test for `updateMemory` with example games (human wins, ghost wins, streak continues, streak breaks).

---

## Task 2: Create greeting module (pure, `src/game/`) [x]

**Files:**
- Create `src/game/greeting.ts`

**What:**
Export `ghostGreeting(memory, names, rng, lang)` pure function. Returns a string picked from template pools (first visit, after winning, after losing, after Possessed, long streak). Never returns the same line as `memory.lastGreeting` (retries up to 10 times).

**Acceptance:**
- Returns different lines for different memory states (first visit, after winning, etc.).
- Never returns `memory.lastGreeting` (retries until different).
- Supports `'en'` and `'hi'` languages.

**Tests:**
- Create `tests/game/greeting.test.ts`: unit tests for each memory state.
- Create `tests/game/greeting.prop.test.ts`: property test that runs `ghostGreeting` 1000 times with random memories and checks `picked !== memory.lastGreeting` (unless pool size is 1).

---

## Task 3: Create near-miss module (pure, `src/game/`) [x]

**Files:**
- Create `src/game/near-miss.ts`

**What:**
Export `nearMiss(votes, roles, myVote, myRole, names, t)` pure function. Returns a string or null. Checks for: Possessed tied for most votes, Possessed one vote away, human saw through but others didn't, human was fooled.

**Acceptance:**
- Returns correct line for each scenario.
- Returns null if no near-miss applies.

**Tests:**
- Create `tests/game/near-miss.test.ts`
- Unit tests with example votes: tied, one vote away, saw through, fooled, no near-miss.

---

## Task 4: Create ranks module (pure, `src/game/`) [x]

**Files:**
- Create `src/game/ranks.ts`

**What:**
Export `rankName(xp, lang)` pure function. Returns rank name based on XP thresholds: Skeptic (0–299), Seeker (300–599), Medium (600–899), Spirit-reader (900–1199), Exorcist (1200+).

**Acceptance:**
- Returns correct rank for each threshold.
- Supports `'en'` and `'hi'` languages.

**Tests:**
- Create `tests/game/ranks.test.ts`
- Unit tests for each threshold and both languages.

---

## Task 5: Update controller options (controller, `src/app/`) [x]

**Files:**
- Modify `src/app/play-alone.ts`

**What:**
Add `forcedEvent?: Event | null` and `night?: number` to `PlayAloneOptions`. Add `'greeting': { line: string }` to `PlayAloneEvents`. Update `'end'` event to include `votes: Map<number, number>`, `myVote: number | null`, and `possessedSeat: number`.

**Acceptance:**
- Options and events updated as specified.
- TypeScript compiles without errors.

**Tests:**
- No new tests for this task (types only).

---

## Task 6: Emit greeting event (controller, `src/app/`) [x]

**Files:**
- Modify `src/app/play-alone.ts`

**What:**
In `start()`, after roles are assigned, load memory (or accept as param), call `ghostGreeting(memory, names, rng, lang)` where `lang` comes from settings, and emit `'greeting'` event with the line. Store the line so it can be included in `updateMemory` later.

**Acceptance:**
- `greeting` event emitted at the start of the game with a greeting line.
- The line is stored for later use in memory update.

**Tests:**
- Modify `tests/app/play-alone.test.ts` (or create if missing) to subscribe to `greeting` event and verify it fires.

---

## Task 7: Implement night-based events (controller, `src/app/`) [x]

**Files:**
- Modify `src/app/play-alone.ts`

**What:**
If `options.night` is provided, map it to a forced event: night 1 → null, night 2 → `'blackout'`, night 3 → `'double'`, night 4 → `'silence'`, night 5+ → call `pickEvent(round, previousEvent, rng)` as usual. Use the forced event for round 1 if `options.forcedEvent` is set.

**Acceptance:**
- Night 2 always has Blackout, night 3 Double, night 4 Silence, night 5+ uses `pickEvent`.
- Existing `pickEvent` tests still pass.

**Tests:**
- Create `tests/app/play-alone-night.test.ts`
- Unit tests for controller with `night` 1–5, verify correct events.

---

## Task 8: Track human's vote (controller, `src/app/`) [x]

**Files:**
- Modify `src/app/play-alone.ts`

**What:**
In `votingPhase()`, track the human's vote (or -1 if they abstained via timeout). In the `end` event, include `votes: Map<number, number>`, `myVote: number | null`, and `possessedSeat: number`.

**Acceptance:**
- `end` event includes `votes`, `myVote`, and `possessedSeat`.
- `myVote` is -1 if human abstained, null if human was banished.

**Tests:**
- Modify existing play-alone tests to verify `end` event includes the new fields.

---

## Task 9: Add i18n strings for greetings, near-miss, score, ranks (UI, `src/ui/i18n/`) [x]

**Files:**
- Modify `src/ui/i18n/en.ts`
- Modify `src/ui/i18n/hi.ts`

**What:**
Add keys for: `nearMissTied(name)`, `nearMissOneVote(name)`, `nearMissSawThrough(name)`, `nearMissFooled(name)`, `ghostScoreLine(humanWins, ghostWins, streak)`, `eventAnnouncedBlackout`, `eventAnnouncedDouble`, `eventAnnouncedSilence`, `nextNightButton`, `rankSkeptic`, `rankSeeker`, `rankMedium`, `rankSpiritReader`, `rankExorcist`.

**Acceptance:**
- All keys present in both `en.ts` and `hi.ts`.
- Keys return strings or functions that return strings.

**Tests:**
- The existing Kiro hook checks that all keys in `en.ts` exist in `hi.ts` (no new test needed).

---

## Task 10: Show greeting on title screen (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/Title.tsx`

**What:**
On mount, load memory with `loadMemory((k) => localStorage.getItem(k))`, generate placeholder `names` (5 bot names from `BOT_NAMES`), call `ghostGreeting(memory, names, seededRNG(Date.now()), lang)`, and show the greeting as a Ghost line above the buttons. Show the score with `t.ghostScoreLine(memory.humanWins, memory.ghostWins, memory.streak)` (small, below the logo).

**Acceptance:**
- Title screen shows the Ghost greeting.
- Title screen shows the score (humans wins, ghost wins, streak).
- Greeting changes based on memory state (first visit, after winning, etc.).

**Tests:**
- Manual test: open app, check greeting, play a game, return to title, check greeting changed.

---

## Task 11: Track session night counter (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/PlayAlone.tsx`

**What:**
Declare a module-level variable `let currentNight = 1;`. When starting a new game, pass `night: currentNight` to the controller. When the end screen's countdown hits 0, increment `currentNight` and start a new game.

**Acceptance:**
- Night counter increments with each Play alone session within the same tab session.
- Night counter resets to 1 on page reload.

**Tests:**
- Manual test: play 5 games in a row, verify events (none, Blackout, Double, Silence, random).

---

## Task 12: Show greeting in PlayAlone (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/PlayAlone.tsx`

**What:**
Subscribe to the `greeting` event and show the line as a status message (using `showStatus`) or a brief toast at the top. Store the greeting in state so it can be passed to EndScreen for memory update.

**Acceptance:**
- Greeting line appears at the start of Play alone.
- Greeting is stored in state for later use.

**Tests:**
- Manual test: start Play alone, check greeting appears.

---

## Task 13: Implement reveal cinematic (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/RevealScreen.tsx`
- Modify `src/ui/sound.ts` (add `speedingHeartbeat()` function)

**What:**
On mount, check calm mode and `prefers-reduced-motion`. If calm: wait 1 s, vibrate once (100 ms), show verdict, play sting. If not calm: start a speeding heartbeat (3 beats over 2 s, pitch rising), screen pulse (CSS animation), vibration pattern (3 pulses), flip name plate after 2.5 s, play sting. User may tap anywhere to skip.

**Acceptance:**
- Cinematic plays for 2–3 s (not calm).
- Calm mode: 1 s, no animation, single vibration.
- Tap skips to verdict.
- Minimum 3 s total (as per existing wait in play-alone.ts).

**Tests:**
- Manual test: play game, check reveal cinematic (both calm and not calm).

---

## Task 14: Add CSS for reveal pulse (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/RevealScreen.css` (or create if missing)

**What:**
Add `.reveal-pulse` class with `@keyframes pulse` animation (brightness or scale oscillation). Use CSS tokens from `haunted-ui.md` (no hardcoded hex colors).

**Acceptance:**
- Pulse animation visible during reveal (not calm).
- Uses CSS tokens.

**Tests:**
- Grep test: `grep -rn 'color: #' src/ui/RevealScreen.css` returns nothing (or only uses `var(--...)`).

---

## Task 15: Show near-miss line on end screen (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/EndScreen.tsx`

**What:**
On mount, call `nearMiss(votes, roles, myVote, myRole, names, t)` (votes, myVote, possessedSeat come from the `end` event). If the result is not null, show it as a line below the roles list (class `.near-miss-line`, muted color, italic).

**Acceptance:**
- Near-miss line appears if applicable.
- Line is null if no near-miss.

**Tests:**
- Manual test: play games with different vote outcomes, check near-miss line.

---

## Task 16: Update and show memory on end screen (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/EndScreen.tsx`

**What:**
On mount, load memory (or accept as prop), call `updateMemory(memory, winner, myRole, myVote, possessedSeat, greetingShown)` where `greetingShown` is the greeting from the `greeting` event (pass it down through state from PlayAlone), and save the updated memory with `saveMemory(memory, (k, v) => localStorage.setItem(k, v))`.

**Acceptance:**
- Memory updated after each game.
- Memory saved to `localStorage`.

**Tests:**
- Manual test: play game, check `localStorage` for `hush.memory.v1`, verify fields updated.

---

## Task 17: Show score and rank on end screen (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/EndScreen.tsx`

**What:**
Show the score with `t.ghostScoreLine(memory.humanWins, memory.ghostWins, memory.streak)` below the XP bar. Replace "Level N" text with `rankName(xp, lang)`.

**Acceptance:**
- End screen shows score (humans wins, ghost wins, streak).
- End screen shows rank name instead of level number.

**Tests:**
- Manual test: play game, check end screen shows score and rank.

---

## Task 18: Add "Next night" countdown button (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/EndScreen.tsx`

**What:**
The primary button is "Next night" with a 5 s countdown ring (CSS animation on a pseudo-element). On countdown end, call `onPlayAgain()` which triggers a new Play alone session. If user taps anywhere else or taps "Back to title", cancel the countdown (remove the class, change button text to "Play again").

**Acceptance:**
- Countdown starts automatically.
- Countdown reaches 0 → starts new game.
- Tap elsewhere → cancels countdown, button text changes.

**Tests:**
- Manual test: play game, wait 5 s on end screen, check new game starts; play again, tap elsewhere, check countdown cancels.

---

## Task 19: Add CSS for countdown ring (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/EndScreen.css` (or create if missing)

**What:**
Add `.countdown-ring` class with `@keyframes countdown` animation on a pseudo-element (e.g., `::before` with a border that animates around the button). Use CSS tokens.

**Acceptance:**
- Countdown ring visible on "Next night" button.
- Uses CSS tokens.

**Tests:**
- Grep test: `grep -rn 'color: #' src/ui/EndScreen.css` returns nothing.

---

## Task 20: Add CSS for greeting, score, near-miss (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/Title.css` (or create if missing)
- Modify `src/ui/EndScreen.css`

**What:**
Add `.ghost-greeting` class (display font Cinzel, `var(--green)`, medium size) for title screen. Add `.ghost-score-small` class (muted color, small size) for title screen. Add `.near-miss-line` class (muted color, italic) for end screen. Add `.ghost-score` class for end screen. All use CSS tokens.

**Acceptance:**
- Classes defined and use CSS tokens.

**Tests:**
- Grep test: `grep -rn 'color: #' src/ui/Title.css src/ui/EndScreen.css` returns nothing.

---

## Task 21: Add speeding heartbeat sound (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/sound.ts`

**What:**
Export `speedingHeartbeat()` function that synthesizes a low-pitched thump with 3 beats: 0.9 Hz (pitch 60 Hz), 1.2 Hz (pitch 70 Hz), 1.5 Hz (pitch 80 Hz). Each beat is a short sine wave burst with exponential decay.

**Acceptance:**
- Function plays 3 beats over 2 s with rising pitch.
- Uses Web Audio API.

**Tests:**
- Manual test: hear the heartbeat during reveal (not calm).

---

## Task 22: Ensure calm mode skips cinematic (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/RevealScreen.tsx`

**What:**
Check `calm` prop and `window.matchMedia('(prefers-reduced-motion: reduce)').matches`. If either is true, skip cinematic (1 s wait, single vibration, show verdict, play sting).

**Acceptance:**
- Calm mode skips cinematic.
- `prefers-reduced-motion` skips cinematic.

**Tests:**
- Manual test: enable calm mode, play game, check reveal is short.

---

## Task 23: Pass greeting to EndScreen (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/PlayAlone.tsx`
- Modify `src/ui/EndScreen.tsx`

**What:**
In PlayAlone, store the greeting from the `greeting` event in state. Pass it as a prop to EndScreen. EndScreen uses it in `updateMemory`.

**Acceptance:**
- Greeting passed from PlayAlone to EndScreen.
- EndScreen includes greeting in memory update.

**Tests:**
- Manual test: play game, check `localStorage` for `hush.memory.v1`, verify `lastGreeting` matches the greeting shown.

---

## Task 24: Wire up "Next night" to restart game (UI, `src/ui/`) [x]

**Files:**
- Modify `src/ui/Title.tsx`

**What:**
On mount, load memory with `loadMemory((k) => localStorage.getItem(k))`, generate placeholder `names` (5 bot names from `BOT_NAMES`), call `ghostGreeting(memory, names, seededRNG(Date.now()), lang)`, and show the greeting as a Ghost line above the buttons. Show the score with `t.ghostScoreLine(memory.humanWins, memory.ghostWins, memory.streak)` (small, below the logo).

**Acceptance:**
- Title screen shows the Ghost greeting.
- Title screen shows the score (humans wins, ghost wins, streak).
- Greeting changes based on memory state (first visit, after winning, etc.).

**Tests:**
- Manual test: open app, check greeting, play a game, return to title, check greeting changed.

---

## Task 11: Track session night counter (UI, `src/ui/`)

**Files:**
- Modify `src/ui/PlayAlone.tsx`

**What:**
Declare a module-level variable `let currentNight = 1;`. When starting a new game, pass `night: currentNight` to the controller. When the end screen's countdown hits 0, increment `currentNight` and start a new game.

**Acceptance:**
- Night counter increments with each Play alone session within the same tab session.
- Night counter resets to 1 on page reload.

**Tests:**
- Manual test: play 5 games in a row, verify events (none, Blackout, Double, Silence, random).

---

## Task 12: Show greeting in PlayAlone (UI, `src/ui/`)

**Files:**
- Modify `src/ui/PlayAlone.tsx`

**What:**
Subscribe to the `greeting` event and show the line as a status message (using `showStatus`) or a brief toast at the top. Store the greeting in state so it can be passed to EndScreen for memory update.

**Acceptance:**
- Greeting line appears at the start of Play alone.
- Greeting is stored in state for later use.

**Tests:**
- Manual test: start Play alone, check greeting appears.

---

## Task 13: Implement reveal cinematic (UI, `src/ui/`)

**Files:**
- Modify `src/ui/RevealScreen.tsx`
- Modify `src/ui/sound.ts` (add `speedingHeartbeat()` function)

**What:**
On mount, check calm mode and `prefers-reduced-motion`. If calm: wait 1 s, vibrate once (100 ms), show verdict, play sting. If not calm: start a speeding heartbeat (3 beats over 2 s, pitch rising), screen pulse (CSS animation), vibration pattern (3 pulses), flip name plate after 2.5 s, play sting. User may tap anywhere to skip.

**Acceptance:**
- Cinematic plays for 2–3 s (not calm).
- Calm mode: 1 s, no animation, single vibration.
- Tap skips to verdict.
- Minimum 3 s total (as per existing wait in play-alone.ts).

**Tests:**
- Manual test: play game, check reveal cinematic (both calm and not calm).

---

## Task 14: Add CSS for reveal pulse (UI, `src/ui/`)

**Files:**
- Modify `src/ui/RevealScreen.css` (or create if missing)

**What:**
Add `.reveal-pulse` class with `@keyframes pulse` animation (brightness or scale oscillation). Use CSS tokens from `haunted-ui.md` (no hardcoded hex colors).

**Acceptance:**
- Pulse animation visible during reveal (not calm).
- Uses CSS tokens.

**Tests:**
- Grep test: `grep -rn 'color: #' src/ui/RevealScreen.css` returns nothing (or only uses `var(--...)`).

---

## Task 15: Show near-miss line on end screen (UI, `src/ui/`)

**Files:**
- Modify `src/ui/EndScreen.tsx`

**What:**
On mount, call `nearMiss(votes, roles, myVote, myRole, names, t)` (votes, myVote, possessedSeat come from the `end` event). If the result is not null, show it as a line below the roles list (class `.near-miss-line`, muted color, italic).

**Acceptance:**
- Near-miss line appears if applicable.
- Line is null if no near-miss.

**Tests:**
- Manual test: play games with different vote outcomes, check near-miss line.

---

## Task 16: Update and show memory on end screen (UI, `src/ui/`)

**Files:**
- Modify `src/ui/EndScreen.tsx`

**What:**
On mount, load memory (or accept as prop), call `updateMemory(memory, winner, myRole, myVote, possessedSeat, greetingShown)` where `greetingShown` is the greeting from the `greeting` event (pass it down through state from PlayAlone), and save the updated memory with `saveMemory(memory, (k, v) => localStorage.setItem(k, v))`.

**Acceptance:**
- Memory updated after each game.
- Memory saved to `localStorage`.

**Tests:**
- Manual test: play game, check `localStorage` for `hush.memory.v1`, verify fields updated.

---

## Task 17: Show score and rank on end screen (UI, `src/ui/`)

**Files:**
- Modify `src/ui/EndScreen.tsx`

**What:**
Show the score with `t.ghostScoreLine(memory.humanWins, memory.ghostWins, memory.streak)` below the XP bar. Replace "Level N" text with `rankName(xp, lang)`.

**Acceptance:**
- End screen shows score (humans wins, ghost wins, streak).
- End screen shows rank name instead of level number.

**Tests:**
- Manual test: play game, check end screen shows score and rank.

---

## Task 18: Add "Next night" countdown button (UI, `src/ui/`)

**Files:**
- Modify `src/ui/EndScreen.tsx`

**What:**
The primary button is "Next night" with a 5 s countdown ring (CSS animation on a pseudo-element). On countdown end, call `onPlayAgain()` which triggers a new Play alone session. If user taps anywhere else or taps "Back to title", cancel the countdown (remove the class, change button text to "Play again").

**Acceptance:**
- Countdown starts automatically.
- Countdown reaches 0 → starts new game.
- Tap elsewhere → cancels countdown, button text changes.

**Tests:**
- Manual test: play game, wait 5 s on end screen, check new game starts; play again, tap elsewhere, check countdown cancels.

---

## Task 19: Add CSS for countdown ring (UI, `src/ui/`)

**Files:**
- Modify `src/ui/EndScreen.css` (or create if missing)

**What:**
Add `.countdown-ring` class with `@keyframes countdown` animation on a pseudo-element (e.g., `::before` with a border that animates around the button). Use CSS tokens.

**Acceptance:**
- Countdown ring visible on "Next night" button.
- Uses CSS tokens.

**Tests:**
- Grep test: `grep -rn 'color: #' src/ui/EndScreen.css` returns nothing.

---

## Task 20: Add CSS for greeting, score, near-miss (UI, `src/ui/`)

**Files:**
- Modify `src/ui/Title.css` (or create if missing)
- Modify `src/ui/EndScreen.css`

**What:**
Add `.ghost-greeting` class (display font Cinzel, `var(--green)`, medium size) for title screen. Add `.ghost-score-small` class (muted color, small size) for title screen. Add `.near-miss-line` class (muted color, italic) for end screen. Add `.ghost-score` class for end screen. All use CSS tokens.

**Acceptance:**
- Classes defined and use CSS tokens.

**Tests:**
- Grep test: `grep -rn 'color: #' src/ui/Title.css src/ui/EndScreen.css` returns nothing.

---

## Task 21: Add speeding heartbeat sound (UI, `src/ui/`)

**Files:**
- Modify `src/ui/sound.ts`

**What:**
Export `speedingHeartbeat()` function that synthesizes a low-pitched thump with 3 beats: 0.9 Hz (pitch 60 Hz), 1.2 Hz (pitch 70 Hz), 1.5 Hz (pitch 80 Hz). Each beat is a short sine wave burst with exponential decay.

**Acceptance:**
- Function plays 3 beats over 2 s with rising pitch.
- Uses Web Audio API.

**Tests:**
- Manual test: hear the heartbeat during reveal (not calm).

---

## Task 22: Ensure calm mode skips cinematic (UI, `src/ui/`)

**Files:**
- Modify `src/ui/RevealScreen.tsx`

**What:**
Check `calm` prop and `window.matchMedia('(prefers-reduced-motion: reduce)').matches`. If either is true, skip cinematic (1 s wait, single vibration, show verdict, play sting).

**Acceptance:**
- Calm mode skips cinematic.
- `prefers-reduced-motion` skips cinematic.

**Tests:**
- Manual test: enable calm mode, play game, check reveal is short.

---

## Task 23: Pass greeting to EndScreen (UI, `src/ui/`)

**Files:**
- Modify `src/ui/PlayAlone.tsx`
- Modify `src/ui/EndScreen.tsx`

**What:**
In PlayAlone, store the greeting from the `greeting` event in state. Pass it as a prop to EndScreen. EndScreen uses it in `updateMemory`.

**Acceptance:**
- Greeting passed from PlayAlone to EndScreen.
- EndScreen includes greeting in memory update.

**Tests:**
- Manual test: play game, check `localStorage` for `hush.memory.v1`, verify `lastGreeting` matches the greeting shown.

---

## Task 24: Wire up "Next night" to restart game (UI, `src/ui/`)

**Files:**
- Modify `src/ui/EndScreen.tsx`
- Modify `src/ui/PlayAlone.tsx` (or the parent component that manages screens)

**What:**
When the countdown reaches 0, call a callback (e.g., `onNextNight`) that increments `currentNight` and navigates back to PlayAlone (or reloads the component with new props).

**Acceptance:**
- Countdown hits 0 → new game starts with incremented night.
- Night 2 has Blackout, night 3 Double, night 4 Silence, night 5+ random.

**Tests:**
- Manual test: play 5 games in a row without touching the screen, verify events.

---

## Task 25: Update existing tests for new controller events (tests) [x]

**Files:**
- Modify `tests/app/play-alone.test.ts` (if it exists)

**What:**
Update tests to handle the new `greeting` event and the extended `end` event with `votes`, `myVote`, and `possessedSeat`.

**Acceptance:**
- All existing tests still pass.

**Tests:**
- Run `npm test` and verify no failures.

---

## Task 26: Add property test for greeting uniqueness (tests) [x]

**Files:**
- Create `tests/game/greeting.prop.test.ts`

**What:**
Use fast-check to generate 1000 random `Memory` objects with different `lastGreeting` values. For each, call `ghostGreeting(memory, names, rng, lang)` and verify `picked !== memory.lastGreeting` (unless the pool size is 1).

**Acceptance:**
- Property test passes for 1000 runs.

**Tests:**
- Run `npm test` and verify the property test passes.

---

## Task 27: Add unit test for memory load/save/update (tests) [x]

**Files:**
- Create `tests/game/memory.test.ts`

**What:**
Unit tests for `loadMemory` with valid JSON, missing key, corrupt JSON, missing required fields. Unit tests for `updateMemory` with example games (human wins, ghost wins, streak continues, streak breaks, abstain, was banished).

**Acceptance:**
- All unit tests pass.

**Tests:**
- Run `npm test` and verify the unit tests pass.

---

## Task 28: Add unit test for near-miss (tests) [x]

**Files:**
- Create `tests/game/near-miss.test.ts`

**What:**
Unit tests with example votes: Possessed tied for most votes, Possessed one vote away, human saw through, human fooled, no near-miss.

**Acceptance:**
- All unit tests pass.

**Tests:**
- Run `npm test` and verify the unit tests pass.

---

## Task 29: Add unit test for ranks (tests) [x]

**Files:**
- Create `tests/game/ranks.test.ts`

**What:**
Unit tests for `rankName(xp, lang)` at each threshold (0, 299, 300, 599, 600, 899, 900, 1199, 1200) for both `'en'` and `'hi'`.

**Acceptance:**
- All unit tests pass.

**Tests:**
- Run `npm test` and verify the unit tests pass.

---

## Task 30: Add unit test for night-based events (tests) [x]

**Files:**
- Create `tests/app/play-alone-night.test.ts`

**What:**
Unit tests for the controller with `night` 1–5. Verify: night 1 → no event, night 2 → `'blackout'`, night 3 → `'double'`, night 4 → `'silence'`, night 5 → calls `pickEvent` (mock or spy).

**Acceptance:**
- All unit tests pass.

**Tests:**
- Run `npm test` and verify the unit tests pass.

---

## Task 31: Grep test for hardcoded colors (tests) [x]

**Files:**
- Create `tests/ui/no-hardcoded-colors.test.ts`

**What:**
Run `grep -rn 'color: #' src/ui/` and verify that the new files (RevealScreen.css, EndScreen.css, Title.css) only use `var(--...)` or have no hardcoded hex colors. The test should exclude files that are known to have hardcoded colors (e.g., vendor files).

**Acceptance:**
- Test passes (no hardcoded hex colors in new files).

**Tests:**
- Run `npm test` and verify the grep test passes.

---

## Task 32: Verify all tests pass (final check) [x]

**Files:**
- None (run all tests)

**What:**
Run `npm test` and verify all tests pass (unit, property, integration, grep).

**Acceptance:**
- All tests pass with no failures.

**Tests:**
- Run `npm test`.

---

## Task 33: Verify build passes (final check) [x]

**Files:**
- None (build)

**What:**
Run `vite build` and verify the build completes with no errors.

**Acceptance:**
- `vite build` exits with code 0.

**Tests:**
- Run `vite build`.

---

## Summary

- **Tasks 1–4:** Pure functions in `src/game/` (memory, greeting, near-miss, ranks).
- **Tasks 5–8:** Controller updates in `src/app/play-alone.ts` (options, events, night logic, vote tracking).
- **Task 9:** i18n strings in `src/ui/i18n/`.
- **Tasks 10–24:** UI updates in `src/ui/` (Title, PlayAlone, RevealScreen, EndScreen, sound, CSS).
- **Tasks 25–31:** Tests in `tests/` (unit, property, grep).
- **Tasks 32–33:** Final checks (all tests pass, build passes).

Each task is independent where possible; tasks with dependencies are ordered correctly. All new strings go in `en.ts` and `hi.ts`. All new UI uses CSS tokens. Pure logic gets tests in `tests/game/` and `tests/app/`. UI changes are verified manually (or with integration tests if time permits).
