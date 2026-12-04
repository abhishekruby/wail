# 13 · Rituals: Tasks

**Order: Part A (live bug) → Part B → Part C.**

Each task names exact files, acceptance checks, and test requirements. Do not mark tasks done.

---

## Part A: The Ghost's Letter

### [x] 1. Build the envelope and three-tap interaction (R39, R39.1, R39.2)

**Files:** `src/ui/HoldToSee.tsx`, `src/ui/hold-to-see.css` (new or in `theme.css`)

**Changes:**

- Render entire component as a portal to `document.body` using Preact's `createPortal` to avoid ancestor containing-block traps.
- Show dim layer (`--panel` with 88% opacity), sealed envelope in centre (cream parchment, gold edge `--brass`, red wax seal with planchette mark `--blood`).
- Text below envelope: "Tap the seal three times" (Cormorant Garamond 500, 17px, `--muted`).
- Use pointer events (`onPointerDown`, not `onClick`) to handle taps.
- Track tap count (0-3). Each tap:
  - Increments tap count
  - Adds crack to seal (3 stages, SVG paths)
  - Plays knock sound (low wood knock)
  - Vibrate(50) for taps 1-2, vibrate(100) for tap 3
- After third tap:
  - Seal breaks (cracks cover seal, pieces separate)
  - Envelope flap opens (top edge rotates up, 300 ms, calm mode: instant)
  - Card slides up from envelope (scale 0.95 → 1.0, translateY -20px → 0, 400 ms ease-out, calm mode: instant)
- Card styling: cream parchment (`--cream`), gold border (2px solid `--brass`), border-radius 8px
- Card header: "The Ghost whispers…" (IM Fell English SC, 14px, `--muted`, letter-spacing 0.08em, all caps)

**Acceptance:**

- At 1600×900 and 390×844, envelope and card are centred over entire viewport (not trapped in ancestor box).
- Three taps required; each tap cracks the seal progressively.
- After third tap, card appears with header.
- Works with mouse clicks and touch taps.

**Tests:** Manual check at both resolutions. Unit test for tap count logic (0 → 1 → 2 → 3, then card appears).

---

### [x] 2. Letter-by-letter reveal and dismiss button (R39, R39.3, R39.4)

**Files:** `src/ui/HoldToSee.tsx`, `src/ui/hold-to-see.css`

**Changes:**

- After card appears, show role or clue text letter by letter (100 ms per letter, ~1.2 s total).
- Role: IM Fell English SC, 42px, `--brass` for HUMAN, `--blood` for POSSESSED, letter-spacing 0.1em. Subtitle below (Cormorant Garamond 500, 20px, #1a110b ink) appears word by word.
- Clue: eerie phrasing in IM Fell English italic, 24px, `--spirit`, letter by letter. Plain wording below (Cormorant Garamond 500, 17px, #1a110b ink) appears word by word after eerie line completes.
- Key names wrapped in `<span class="key-name">`: "Possessed" = IM Fell English SC, `--blood`; player names = IM Fell English SC, `--brass`.
- Ghost line (clues empty, blackout or lost): IM Fell English italic, 24px, `--spirit`, letter by letter. "The night hides your words" (blackout) or "The mist thickens" (lost).
- After text completes, show "I will remember" button (brass plate style, Cormorant Garamond 700, 17px).
- When button is tapped, fade card, envelope, and dim layer out (300 ms), call `onDone()`. No timeout (stays until tapped).
- Calm mode: no animations (text appears instantly, envelope/card appear instantly), but still requires three taps and button tap.

**Acceptance:**

- Role text animates letter by letter over ~1.2 s (calm mode: instant).
- Clue text animates eerie line, then plain line (calm mode: instant).
- Ghost line appears when clues are empty (blackout or lost).
- Card stays until "I will remember" is tapped, then `onDone` is called.
- Calm mode: instant, but same interaction flow.

**Tests:** Manual check in calm mode and normal mode. Unit test for letter-by-letter timing.

---

### [x] 3. Update HoldToSee call sites with reason prop (R39.4)

**Files:** `src/ui/PlayAlone.tsx`, `src/ui/PlayerScreen.tsx`

**Changes:**

- Update the `HoldToSee` component calls to pass the new `reason` prop for empty clues: `'blackout' | 'lost' | null`.
- In PlayAlone: when setting clues, determine reason: `'blackout'` if the event was blackout and clues are empty, `'lost'` if challenge was lost and clues are empty, `null` otherwise.
- In PlayerScreen: same logic (blackout check, challenge lost check).

**Acceptance:**

- When clues are empty due to blackout, the Ghost says "The night hides your words".
- When clues are empty due to lost challenge, the Ghost says "The mist thickens".
- When clues are present, the reveal shows the clue.

**Tests:** Manual check in Play alone and multiplayer (blackout event, lost challenge).

---

## Part B: Tricky and Eerie Clues

### [x] 4. Add phrase pools to clue-text.ts (R40)

**Files:** `src/ui/clue-text.ts`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`

**Changes:**

- Define phrase pools for each of the 7 clue kinds (human, one-of, next-to, same-side, apart, far-from) in `clue-text.ts`. Each pool has at least 5 English phrasings and 5 Hindi phrasings.
- Example English pools (from design.md): human: ["Ravi's shadow is his own", "A pure heart beats beside you: Mia", ...], one-of (2): ["One of Mia and Sam belongs to me", ...], etc.
- Hindi pools: parallel translations (placeholder strings for now; Kiro will generate them).
- Add a `pickPhrase(kind, seed, lastIndex)` helper that picks a phrase from the pool using the seed (game seed XOR round) and avoids repeating the lastIndex.
- Update `clueText` function to call `pickPhrase` and return the eerie phrasing.
- Add a `clueTextPlain` function that returns the plain wording (existing format: "Mia is human", etc.).

**Acceptance:**

- Each clue kind has at least 5 English phrasings and 5 Hindi phrasings.
- `pickPhrase` returns different phrasings for different seeds and avoids the last index.
- `clueText` returns eerie phrasings.
- `clueTextPlain` returns plain wordings.

**Tests:** Unit test for `pickPhrase` (check that it cycles through phrases and avoids last index). Property test: for any clue and names, `clueText` returns a string, `clueTextPlain` returns a string.

---

### [x] 5. Extend HushClue type with 'apart' and 'far-from' (R40.2)

**Files:** `src/game/types.ts`, `src/game/messages.ts`

**Changes:**

- Extend `HushClue` union in `types.ts`:
  ```ts
  | { kind: 'apart'; a: number; b: number } // exactly one of a, b is Possessed
  | { kind: 'far-from'; a: number } // neither neighbor of a is Possessed
  ```
- Update `encodeClue16` in `messages.ts` to encode 'apart' as bits 15-14 = 11, bits 13-11 = 001, bits 10-8 = a, bits 7-5 = b.
- Update `encodeClue16` to encode 'far-from' as bits 15-14 = 10, bits 13-11 = 001, bits 10-8 = a.
- Update `decodeClue16` to decode these new sub-kinds by checking bits 13-11.

**Acceptance:**

- `HushClue` type includes 'apart' and 'far-from'.
- `encodeClue16` and `decodeClue16` handle the new kinds correctly.
- Existing clue kinds (human, one-of, next-to, same-side) still encode/decode correctly.

**Tests:** Property test: for any HushClue (including new kinds), `decodeClue16(encodeClue16(clue)) === clue`. Unit test: encode/decode examples for 'apart' and 'far-from'.

---

### 6. Update clue generation to include 'apart' and 'far-from' (R40.3)

**Files:** `src/game/clues.ts`

**Changes:**

- Update `candidates` function to generate 'apart' clues (clear: false, foggy: true, weight 0.8) and 'far-from' clues (clear: true, foggy: false, weight 0.8).
- Apart: for each pair (a, b) where a < b and both are alive (not receiver, not banished), add `{ kind: 'apart', a, b }`.
- Far-from: for each alive player a (not receiver), add `{ kind: 'far-from', a }`.
- Update `pick` function to use the weights: human (0.35), one-of-2 (1.0), next-to (1.0), far-from (0.8), one-of-3 (1.0), same-side (1.0), apart (0.8).

**Acceptance:**

- `makeClues` can generate 'apart' and 'far-from' clues.
- Weights are applied correctly (human is rarer, apart and far-from are slightly rarer than one-of).

**Tests:** Property test: for any game state, `makeClues` returns a clear and foggy clue, both are valid HushClue shapes. Unit test: generate 1000 clues, check that 'human' appears ~20% of the time (weight 0.35 / (0.35 + 1.0 + 1.0 + 0.8) ≈ 11%, but human is in clear pool only, so ~20% of clear clues).

---

### 7. Update isClueTrue for 'apart' and 'far-from' (R40.6)

**Files:** `src/game/clues.ts`

**Changes:**

- Extend `isClueTrue` to handle 'apart':
  ```ts
  case 'apart':
    const aPossessed = roles[clue.a] === 'Possessed';
    const bPossessed = roles[clue.b] === 'Possessed';
    return aPossessed !== bPossessed; // XOR
  ```
- Extend `isClueTrue` to handle 'far-from':
  ```ts
  case 'far-from':
    const n = roles.length;
    const left = (clue.a + n - 1) % n;
    const right = (clue.a + 1) % n;
    return roles[left] !== 'Possessed' && roles[right] !== 'Possessed';
  ```

**Acceptance:**

- `isClueTrue` correctly checks 'apart' (true if exactly one of a, b is Possessed).
- `isClueTrue` correctly checks 'far-from' (true if neither neighbor of a is Possessed).

**Tests:** Unit test: example roles, example 'apart' and 'far-from' clues, check truth values. Property test: for any roles and HushClue, `isClueTrue` returns a boolean.

---

### 8. Update bot reasoning for 'apart' and 'far-from' (R40.5)

**Files:** `src/game/bots.ts`

**Changes:**

- Extend `Bots.apply` to handle 'apart':
  ```ts
  case 'apart':
    sus[clue.a] = sus[clue.a]! + w / 2;
    sus[clue.b] = sus[clue.b]! + w / 2;
    break;
  ```
- Extend `Bots.apply` to handle 'far-from':
  ```ts
  case 'far-from':
    const n = this.roles.length;
    const left = (clue.a + n - 1) % n;
    const right = (clue.a + 1) % n;
    sus[left] = Math.max(0, sus[left]! - w);
    sus[right] = Math.max(0, sus[right]! - w);
    break;
  ```

**Acceptance:**

- Bots apply 'apart' clues by raising suspicion of both names by half weight.
- Bots apply 'far-from' clues by lowering suspicion of both neighbors.

**Tests:** Unit test: bot with 'apart' clue, check that suspicion of both names increases. Bot with 'far-from' clue, check that suspicion of both neighbors decreases.

---

### 9. Update clue-text.ts to format 'apart' and 'far-from' (R40)

**Files:** `src/ui/clue-text.ts`

**Changes:**

- Add cases to `clueText` and `clueTextForSeat` for 'apart' and 'far-from':
  ```ts
  case 'apart':
    return pickPhrase('apart', seed, lastIndex, name(clue.a), name(clue.b));
  case 'far-from':
    return pickPhrase('far-from', seed, lastIndex, name(clue.a));
  ```
- Add plain text versions in `clueTextPlain`:
  ```ts
  case 'apart':
    return t.clueApartNames(name(clue.a), name(clue.b)); // "Mia and Sam stand on opposite sides"
  case 'far-from':
    return t.clueFarFromName(name(clue.a)); // "The Possessed does not sit beside Ravi"
  ```

**Acceptance:**

- `clueText` returns eerie phrasings for 'apart' and 'far-from'.
- `clueTextPlain` returns plain wordings for 'apart' and 'far-from'.

**Tests:** Unit test: format 'apart' and 'far-from' clues, check that the output strings are correct.

---

### [x] 10. Build clue journal in CluePanel (R41)

**Files:** `src/ui/CluePanel.tsx`, `src/ui/clue-panel.css` (new or in `theme.css`)

**Changes:**

- Change CluePanel from a single clue display to a journal (array of `{ round: number; clue: HushClue | null; cursed: boolean }`).
- Each round is a collapsible section: round label (Cormorant Garamond 600, 15px, `--muted`), eerie phrasing (IM Fell English italic, 20px, `--spirit`), plain wording below (Cormorant Garamond 500, 15px, `--muted`).
- Extract name chips from each clue (e.g., 'human' clue mentions one name, 'one-of' mentions 2 or 3 names). Each chip is a small brass rectangle (22px height, `--brass` border, Cormorant Garamond 600, 14px, #1a110b text).
- Tapping a chip cycles its mark: unknown (no icon) → trusted (green checkmark ✓, 10px, #4a7c59, top-right corner) → suspect (red X ✗, 10px, `--blood`, top-right corner) → unknown.
- Marks are stored in component state (a Map: name → 'trusted' | 'suspect' | 'unknown'), not persisted.
- Current round is open by default; past rounds are collapsed (tap the round label to expand/collapse).

**Acceptance:**

- CluePanel shows all clues from the game, grouped by round.
- Each round is collapsible.
- Tapping a name chip cycles its mark.
- Marks are local only (reset each game).

**Tests:** Manual check: play a game, see clues accumulate, tap name chips, see marks change. Unit test for mark cycling logic.

---

### [x] 11. Update PlayAlone and PlayerScreen to pass clue journal to CluePanel (R41)

**Files:** `src/ui/PlayAlone.tsx`, `src/ui/PlayerScreen.tsx`

**Changes:**

- Maintain a state array `roundClues: Array<{ round: number; clue: HushClue | null; cursed: boolean }>` in PlayAlone and PlayerScreen.
- When a clue is received, append it to `roundClues` with the current round number.
- Pass `roundClues` and `names` to `CluePanel`.

**Acceptance:**

- CluePanel shows all clues from the current game.
- When a new clue arrives, it appears in the journal.

**Tests:** Manual check: play a game, see clues accumulate in the panel.

---

## Part C: Rituals

### [x] 12. Extend ChallengeType and remove 'catch' (R42.5)

**Files:** `src/game/types.ts`, `src/game/challenges.ts`

**Changes:**

- Change `ChallengeType` from `'song' | 'knocks' | 'catch'` to `'spell' | 'flame' | 'sigil' | 'lying' | 'wisps' | 'knocks' | 'song'`.
- Remove `generateCatch` and `checkCatch` from `challenges.ts`.
- Update `CHALLENGES` array to `['spell', 'flame', 'sigil', 'lying', 'wisps', 'knocks', 'song']`.

**Acceptance:**

- `ChallengeType` includes the 7 ritual types.
- Old 'catch' type is removed.

**Tests:** Unit test: check that CHALLENGES array has 7 elements. TypeScript compilation succeeds (ChallengeType is correct).

---

### [x] 13. Add pickRitual function (R42.3)

**Files:** `src/game/challenges.ts`

**Changes:**

- Add `pickRitual(night: number, lastTwo: ChallengeType[], rng: RNG): ChallengeType` function.
- Exclude the most recent ritual from lastTwo (lastTwo[lastTwo.length - 1]) from the CHALLENGES array.
- Pick a random ritual from the remaining ones using rng.
- Return the chosen ritual.

**Acceptance:**

- `pickRitual` returns a ChallengeType that is not the most recent one in lastTwo.
- Given an empty lastTwo, any ritual can be picked.

**Tests:** Unit test: pickRitual with lastTwo = ['spell'], check that the result is not 'spell'. Property test: for any lastTwo and rng, pickRitual returns a valid ChallengeType.

---

### [x] 14. Add generators and checkers for 6 rituals (R42.4)

**Files:** `src/game/challenges.ts`

**Changes:**

- Add data types:
  ```ts
  export type SpellData = { word: string; letters: number[] };
  export type FlameData = { gusts: number };
  export type SigilData = { path: Array<{ x: number; y: number }>; tolerance: number };
  export type LyingCandleData = { count: number; liar: number };
  export type WispsData = { pale: number; red: number };
  ```
- Update `ChallengeData` union to include all types.
- Add generators (from design.md):
  - `generateSpell(night, rng): SpellData` (word from pool, letters = indices 0-25)
  - `generateFlame(night, rng): FlameData` (gusts = 2, 4, or 6)
  - `generateSigil(night, rng): SigilData` (path = makePath helper, tolerance = 30, 20, or 15)
  - `generateLyingCandle(night, rng): LyingCandleData` (count = 5, 6, or 7, liar = random index)
  - `generateWisps(night, rng): WispsData` (pale = 4, 6, or 8, red = pale + 2)
- Add checkers:
  - `checkSpell(data, input: number[]): boolean` (exact match)
  - `checkFlame(onTimeMs: number): boolean` (>= 4800 ms)
  - `checkSigil(traced: Array<{ x: number; y: number }>, data: SigilData): number` (percent traced, win if >= 85)
  - `checkLyingCandle(data, tapped: number): boolean` (tapped === liar)
  - `checkWisps(paleTapped, redTapped, data): boolean` (paleTapped >= pale && redTapped === 0)
- Add near-miss helpers:
  - `checkSpellNearMiss(data, input): number` (count correct prefix)
  - `checkFlameNearMiss(onTimeMs): number` (seconds held)
  - `checkSigilNearMiss(percent): number` (percent traced)
  - `checkWispsNearMiss(paleTapped, redTapped): { pale: number; red: number }`
- Add `makePath(shape: 'spiral' | 'zigzag' | 'loop', rng): Array<{ x: number; y: number }>` helper (generates 8-12 normalized points).

**Acceptance:**

- Each ritual has a generator that returns valid data.
- Each ritual has a checker that returns a boolean or a number (percent for sigil).
- Near-miss helpers return meaningful feedback.

**Tests:**

- Unit test: generate spell data, check that letters are valid indices 0-25. Generate flame data, check that gusts is 2, 4, or 6. Generate sigil data, check that path has 8-12 points. Generate lying candle data, check that liar < count. Generate wisps data, check that red = pale + 2.
- Property test: for any spell data, checkSpell(data, data.letters) returns true. For any lying candle data, checkLyingCandle(data, data.liar) returns true.
- Unit test: checkFlame(4800) returns true, checkFlame(4700) returns false. checkSigil(traced, data) returns 0-100. checkWisps(4, 0, {pale: 4, red: 6}) returns true, checkWisps(3, 0, {pale: 4, red: 6}) returns false, checkWisps(4, 1, {pale: 4, red: 6}) returns false.

---

### [x] 15. Build ritual intro cards and result cards (R42)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/challenge-screen.css` (new or in `theme.css`)

**Changes:**

- Before the countdown, show an intro card for 1.5 s: wood panel background (`--wood`), brass border (2px solid `--brass`), border-radius 12px. Icon at top (SVG, 64px, `--brass` or `--spirit`), ritual name below (IM Fell English SC, 32px, `--cream`, letter-spacing 0.08em), one-line rule (Cormorant Garamond 500, 20px, `--muted`). Fade in with scale 0.95 → 1.0 over 300 ms, hold 1.5 s, fade out.
- After the ritual ends, show a result card for 1.5 s:
  - Success: "The seal breaks!" (IM Fell English italic, 36px, `--spirit`), vibrate(200), low whoosh sound, pale glow burst.
  - Failure: "The Ghost laughs" (IM Fell English italic, 36px, `--blood`), vibrate(100), low cackle sound, brief red flash.
  - Near-miss line below (Cormorant Garamond 500, 18px, `--muted`), if applicable.
  - Fade in, hold 1.5 s, fade out, then `onResult(won)`.

**Acceptance:**

- Intro card appears before every ritual, shows the ritual name and rule.
- Result card appears after every ritual, shows success or failure message and near-miss line.

**Tests:** Manual check: play each ritual, see intro and result cards. Calm mode: no animations.

---

### [x] 16. Build Spell the Name ritual (R42.1, R42.2)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/challenge-screen.css`

**Changes:**

- Add `SpellPlay` subcomponent.
- Show an arc of 26 letters (A-Z, IM Fell English SC, 20px, `--cream`, arranged in a 160° arc, radius 240px).
- Planchette (heart-shaped pointer, wood fill, brass stroke, 48px wide) snaps to each letter in data.letters, holds 600 ms, then moves to next (ease-in-out tween, calm mode: instant snap).
- Each letter glows (`--spirit` text-shadow) while planchette points to it, then fades to `--muted`.
- After sequence ends, planchette disappears, letters return to `--cream`.
- Player taps letters in order. Each tap plays a low tone (C4, E4, G4, C5 cycling), letter glows briefly.
- If wrong letter, end immediately with failure.
- If sequence complete, success.
- 10 s timeout.
- Near-miss: "So close: N of M correct" if the player got the first N letters right.

**Acceptance:**

- Planchette snaps to each letter in sequence.
- Letters glow when pointed to.
- Player can tap letters; correct sequence wins, wrong letter fails.
- Near-miss line appears if player got some letters right.

**Tests:** Manual check: play spell ritual at night 1, 3, 5. Check that difficulty increases (3, 4, 5 letters). Calm mode: instant snap.

---

### [x] 17. Build Steady the Flame ritual (R42.1, R42.2)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/challenge-screen.css`

**Changes:**

- Add `FlamePlay` subcomponent.
- Show a candle (tall brass holder, 80px height, flame at top 24px tall, `--candle` glow) at a random position.
- Flame drifts in a Perlin noise pattern (or simple sine wave: `x += sin(t) * 2`, `y += cos(t * 0.7) * 2` per frame).
- Every 1-2 s, a gust jerks the flame 60-120px in a random direction over 200 ms, then it resumes drifting. Gusts = data.gusts (2, 4, or 6).
- A brass ring (stroke, no fill, 80px diameter) appears around the flame when pointer is within 40px of flame centre. Ring fills clockwise (0% to 100% over 5 s) while pointer stays on flame. If pointer leaves, arc drains at 2× speed.
- Win if arc reaches 100% before 10 s timeout.
- Near-miss: "So close: N of 5 seconds" if arc reached at least 80%.

**Acceptance:**

- Flame drifts and gusts jerk it.
- Brass ring fills while pointer is on flame, drains when off.
- Win if 5 s held, fail otherwise.
- Near-miss line appears if 4 s held.

**Tests:** Manual check: play flame ritual at night 1, 3, 5. Check that gusts increase (2, 4, 6). Calm mode: no particles.

---

### [x] 18. Build Trace the Sigil ritual (R42.1, R42.2)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/challenge-screen.css`

**Changes:**

- Add `SigilPlay` subcomponent.
- Show a faint path (stroke: 3px, `--line`, dashed or solid) with a start marker (small brass circle) and end marker (small spirit glow circle). Path is data.path (array of normalized points).
- Player drags from start to end. As pointer moves, a thicker ink line (`--spirit`, 4px stroke) follows it.
- Path fades out over 7 s (opacity 1.0 → 0.0).
- After 7 s or when player reaches end marker, check coverage: for each path segment, calculate minimum distance from ink line. If total coverage >= 85%, win.
- Near-miss: "So close: N% traced" if 70% <= coverage < 85%.

**Acceptance:**

- Path appears with start and end markers.
- Ink line follows pointer.
- Path fades out over 7 s.
- Win if 85% coverage, fail otherwise.
- Near-miss line appears if 70-84% coverage.

**Tests:** Manual check: play sigil ritual at night 1, 3, 5. Check that path complexity increases (spiral, zigzag, loop). Check that tolerance decreases (30, 20, 15).

---

### [x] 19. Build The Lying Candle ritual (R42.1, R42.2)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/challenge-screen.css`

**Changes:**

- Add `LyingCandlePlay` subcomponent.
- Show 5 to 7 candles (data.count) in a horizontal row. Each flickers at 1 Hz (on 400 ms, off 400 ms), except one liar candle (data.liar index) which flickers at 0.8 Hz (on 500 ms, off 500 ms) or 1.3 Hz (on 300 ms, off 300 ms).
- Player taps one candle. If it's the liar, win. Otherwise, fail.
- 8 s timeout.
- No near-miss.

**Acceptance:**

- 5-7 candles flicker in rhythm, one is off-beat.
- Player can tap a candle; correct tap wins, wrong tap fails.
- Difficulty increases with night (5, 6, 7 candles).

**Tests:** Manual check: play lying candle ritual at night 1, 3, 5. Check that count increases (5, 6, 7). Check that the liar flickers off-beat.

---

### [x] 20. Build Banish the Wisps ritual (R42.1, R42.2)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/challenge-screen.css`

**Changes:**

- Add `WispsPlay` subcomponent.
- Spawn pale wisps (`--spirit`, 32px diameter, soft glow) and red wisps (`--blood`, 32px diameter, no glow) at random times (every 400-800 ms). Each drifts across the screen at 60 px/s and despawns when it leaves the opposite edge.
- Player taps wisps. Tapping a pale wisp scores +1 (vibrate(20), tick sound). Tapping a red wisp ends immediately with failure.
- Win if player taps N pale wisps with no red wisps tapped in 8 s. N = data.pale (4, 6, or 8).
- Near-miss: "So close: N of M pale, K red struck" if player tapped at least M-1 pale but also tapped a red, or ran out of time.

**Acceptance:**

- Pale and red wisps drift across the screen.
- Player can tap wisps; pale wisps score, red wisps fail.
- Win if N pale wisps tapped with no red, fail otherwise.
- Near-miss line appears if close.
- Difficulty increases with night (4, 6, 8 pale wisps).

**Tests:** Manual check: play wisps ritual at night 1, 3, 5. Check that pale count increases (4, 6, 8). Check that tapping a red wisp fails immediately.

---

### [x] 21. Restyle Keep Count and Song (R42.1, R42.6)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/challenge-screen.css`

**Changes:**

- Update `KnocksPlay` subcomponent:
  - Replace door icon with brass plate (120×80px, `--brass` background, bevelled edges, inset shadow).
  - As each knock plays, a tally mark (vertical line, 3px wide, `--cream`) appears on the plate, engraved style (inset shadow).
  - After knocks end, the plate shows the total count in IM Fell English SC (32px, #1a110b engraved text).
  - Three choices appear below as brass chips (same style as before): [count - 1, count, count + 1], shuffled.
- Update `SongPlay` subcomponent:
  - Replace rune buttons with an arc of 4 runes (moon, star, sun, sparkle) arranged in a 90° arc.
  - Planchette points to each rune in sequence (same as Spell), then disappears.
  - Player taps runes in order. Each tap glows the rune with `--spirit` and plays its tone.

**Acceptance:**

- Knocks shows brass plate with tally marks appearing as Ghost knocks, then choices.
- Song shows rune arc with planchette pointing to sequence, then player taps runes.

**Tests:** Manual check: play knocks and song rituals. Check that brass plate and rune arc match spirit-board design.

---

### [x] 22. Update PlayAlone to use pickRitual and pass night number (R42.3, R42.6)

**Files:** `src/app/play-alone.ts`, `src/ui/PlayAlone.tsx`

**Changes:**

- Maintain `lastTwo: ChallengeType[]` state in PlayAloneController (or in PlayAlone component state).
- When generating a challenge, call `pickRitual(night, lastTwo, rng)` to get the kind, then generate data using the appropriate generator (generateSpell, generateFlame, etc.).
- After the challenge ends, update lastTwo (push the new kind, keep only the last 2).
- Pass `{ kind, data, night }` to ChallengeScreen component.

**Acceptance:**

- Challenges never repeat the same ritual twice in a row.
- Difficulty increases with night number (3 → 4 → 5 letters, 2 → 4 → 6 gusts, etc.).

**Tests:** Manual check: play 5 games in a row, check that rituals vary and never repeat. Check that night counter increments (stored in sessionStorage). Property test: for any night and lastTwo, pickRitual returns a valid ChallengeType.

---

### [x] 23. Update PlayerScreen to use pickRitual (R42.3, R42.6)

**Files:** `src/ui/PlayerScreen.tsx`

**Changes:**

- Maintain `lastTwo: ChallengeType[]` state in PlayerScreen.
- When a challenge starts (after hush), call `pickRitual(night, lastTwo, rng)` to get the kind, then generate data using the appropriate generator.
- After the challenge ends, update lastTwo.
- Pass `{ kind, data, night }` to ChallengeScreen component.

**Acceptance:**

- Multiplayer players see varied rituals, never the same ritual twice in a row.
- Difficulty increases with night number.

**Tests:** Manual check: play multiplayer, see rituals vary. Check that night counter is shared (stored in sessionStorage).

---

### [x] 24. Update EndScreen to use night number and show rituals (R42.2)

**Files:** `src/ui/EndScreen.tsx`

**Changes:**

- Display the current night number at the top of the end screen (e.g., "Night 3" in IM Fell English SC, 24px, `--muted`).
- When "Play again" is tapped, increment the night number in sessionStorage before starting a new game.

**Acceptance:**

- EndScreen shows the current night number.
- After each game, the night number increments.

**Tests:** Manual check: play 3 games, see night counter go 1 → 2 → 3. Check that night counter persists across page refresh (sessionStorage).

---

### [x] 25. Add i18n strings for rituals and clues (R40, R42)

**Files:** `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`

**Changes:**

- Add strings for ritual names, rules, success/failure messages, near-miss lines.
- Add strings for eerie clue phrasings (at least 5 per kind, 7 kinds, 2 languages = 70 strings).
- Add strings for plain clue wordings: `clueApartNames`, `clueFarFromName`.
- Add strings for Ghost lines in HoldToSee: `clueEmptyBlackout`, `clueEmptyLost`.

**Acceptance:**

- All ritual strings are in en.ts and hi.ts.
- All clue phrasing strings are in en.ts and hi.ts.
- Kiro hook keeps en.ts and hi.ts in sync (same keys).

**Tests:** Manual check: switch language to Hindi, see that all ritual names and clue phrasings are in Hindi. Unit test: check that en.ts and hi.ts have the same keys.

---

### [ ] 26. Test all tests pass and CSS is valid (final task)

**Files:** all files, `src/ui/theme.css`, `src/ui/challenge-screen.css`, `src/ui/hold-to-see.css`, `src/ui/clue-panel.css`

**Changes:**

- Run `npm test` to ensure all unit tests and property tests pass.
- Run `npx stylelint src/**/*.css` (or equivalent) to check that CSS is valid.
- Manually check that all spirit-board tokens are used (no `#050605`, `#7cff9e`, `Inter`, `Cinzel`, or `Courier` in product code).

**Acceptance:**

- All tests pass (existing tests + new tests from tasks 1-25).
- CSS is valid (no syntax errors).
- Only spirit-board tokens are used in product code.

**Tests:** `npm test` exits with code 0. CSS linter exits with code 0.

---

## Part D: The Verdict

### [x] 27. Add votes-tally event and acknowledge wait in play-alone.ts (R43, R43.2)

**Files:** `src/app/play-alone.ts`

**Changes:**

- After all players vote (or vote timer ends), collect all votes into an array `votes: Array<{ from: number; to: number }>`.
- Emit a new event `{ kind: 'votes-tally', votes }`.
- Call `await this.acknowledge()` to wait for the UI to show the tally and the player to tap 'Continue'.
- After the tally acknowledgement, proceed to the banish logic (determine who has the most votes, tie-break if needed).
- After emitting the `'reveal'` event (HUMAN or POSSESSED), call `await this.acknowledge()` to wait for the player to tap 'Continue' on the reveal screen.
- After emitting the `'challenge-result'` event (success or failure), call `await this.acknowledge()` to wait for the player to tap 'Continue' on the challenge result screen.
- After emitting status messages like "your clue will be foggy" or "your clue will be clear", call `await this.acknowledge()` to wait for the player to tap 'Continue'.

**Acceptance:**

- The controller emits `'votes-tally'` with the full list of votes.
- The controller waits for `acknowledge()` after tally, reveal, challenge result, and status messages.
- The game does not proceed until the player taps 'Continue' on each screen.

**Tests:** Unit test: mock the controller, emit `'votes-tally'`, check that it waits for acknowledgement. Property test: for any game state, the controller emits events in the correct order (tally → reveal → next round).

---

## Part F: Ritual Polish 1 of 2

### [x] F1. Build shared ritual stage with consistent layout (R42.7)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/rituals.css` (new)

**Changes:**

- Create a shared ritual stage that wraps every ritual's play phase:
  - Full-screen walnut layer (`--bg`)
  - At the top: ritual title (IM Fell English SC, 22px, `--brass`), one-line rule (Cormorant Garamond 16px, `--cream`)
  - Brass timer bar that depletes over the ritual's time limit (not implemented yet, placeholder)
  - In the middle: square play area of size `min(86vw, 62vh, 520px)`, centred, subtle brass border (1px solid `--brass`), darker wood inside (`--bg-2`)
  - Under it: one feedback line (progress like "2 / 4", "So close", etc., Cormorant Garamond 600, 17px, `--brass`)
- Everything centred at 390×844 and 1600×900; nothing stuck to left edge.
- Add `onProgress` callback to all ritual components so they can update the feedback line.

**Acceptance:**

- Every ritual uses the same stage wrapper.
- Play area is a perfect square, centred, with brass border.
- Feedback line shows ritual-specific progress.
- Layout is centred at both 390×844 (portrait phone) and 1600×900 (desktop).

**Tests:** Manual check at both resolutions. All rituals appear centred with consistent layout.

---

### [x] F2. Polish Spell the Name with BoardHeader and hit targets (R42.1, R42.8)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/rituals.css`

**Changes:**

- Replace the custom arc with the composed `BoardHeader` SVG from `src/ui/board-motifs.tsx`, scaled to the play area width.
- Each letter gets an invisible circular hit target (36px diameter) at its exact arc position, computed from the same geometry as board-motifs (arc radius, start angle, span).
- Show phase: planchette (about 56px) glides to each letter of the word (0.8 s each, ease-in-out), that letter glows (`--brass` glow circle, 40px diameter, opacity 0.4). Rule reads "Watch the planchette".
- Input phase: rule reads "Your turn". Tapping a letter makes it glow brass and fills a word row under the board (shown as underscores from the start, e.g. `V E _ _`, IM Fell English SC, 24px, `--muted` → `--brass`).
- Wrong letter: shake the board (4px left-right, 0.4s, calm mode off), flash it blood-red (border-color), end ritual as lost with "So close: n of N letters".
- Feedback line shows "Watch the planchette", then "Your turn", then "n / N".

**Acceptance:**

- BoardHeader arc is used, letters are evenly spaced.
- Hit targets are invisible circles, 36px diameter, centred on each letter.
- Planchette glides smoothly (or instantly in calm mode).
- Word row fills as letters are tapped.
- Wrong letter shakes the board and flashes blood-red.

**Tests:** Manual check: play spell ritual, see BoardHeader arc, tap letters, see word fill. Try wrong letter, see shake and red flash.

---

### [x] F3. Polish Steady the Flame with real CSS candle (R42.1, R42.8)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/rituals.css`

**Changes:**

- Replace the emoji/SVG candle with a real CSS candle:
  - Wax body: 36px wide, 120px tall, linear gradient (ivory to beige), bottom-centre of target area, `border-radius: 2px 2px 4px 4px`, `box-shadow: 0 4px 8px rgba(0, 0, 0, 0.4)`
  - Wick: 3px wide, 10px tall, `--bg-2`, centred at top of wax
  - Flame: 28px wide, 56px tall, radial gradient (`--candle` at centre, transparent at edges), `border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%`, animated flicker (scaleY 1.0 → 1.08), warm glow (`filter: drop-shadow(0 0 12px rgba(255, 179, 71, 0.6))`)
- Target glow (soft circle, radius 56px) drifts smoothly (smooth noise or sine wave path).
- Sudden gusts (jumps) more often on later nights (data.gusts).
- Ring around target fills while pointer is on-target (strokeDashoffset animation), drains while off (2× speed).
- Win when 5.0 s total on-target before 10 s limit.
- Feedback line shows "n.n s / 5.0 s".
- Rule reads "Keep your finger on the flame".

**Acceptance:**

- Candle looks like a real candle (wax, wick, flame glow).
- Flame drifts smoothly, gusts jerk it.
- Brass ring fills while holding, drains while off.
- Feedback line updates in real-time.

**Tests:** Manual check: play flame ritual, see real candle, hold finger on flame, see ring fill. Try letting go, see ring drain.

---

### [ ] F4. Update i18n strings for new ritual rules (R42.8)

**Files:** `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`

**Changes:**

- Update ritual rule strings:
  - `ritualSpellRule`: "Watch the planchette" (en), "प्लैंचेट को देखो" (hi)
  - `ritualFlameRule`: "Keep your finger on the flame" (en), "लौ पर अपनी उंगली रखो" (hi)

**Acceptance:**

- Updated strings appear in both en.ts and hi.ts.
- Kiro hook keeps the files in sync.

**Tests:** Manual check: switch language, see new strings.

---

## Part D: The Verdict

---

### [x] 28. Build VoteTallyScreen component (R43)

**Files:** `src/ui/VoteTallyScreen.tsx`, `src/ui/play-alone.css`

**Changes:**

- Create a new `VoteTallyScreen` component that receives `{ votes: Array<{ from: number; to: number }>, names: string[], onContinue: () => void }`.
- Show a wood panel background (`--wood`), centred card (max-width 600px).
- Header: "The votes are cast" (IM Fell English SC, 28px, `--cream`, letter-spacing 0.08em).
- Reveal each vote one by one (~0.9 s each):
  - A brass arrow (SVG, 32px wide, `--brass` stroke, pointing right) fades in.
  - A tally line appears: "Mia → Sam" (Cormorant Garamond 500, 20px, `--cream`).
  - Name plates (brass rectangles, IM Fell English SC, 14px, #1a110b text) update with running counts: "Sam: 2", "Ravi: 1".
  - Tick sound and vibrate(30) for each vote reveal.
- After all votes are revealed, hold for 1.5 s.
- Determine who has the most votes. If tied, the Ghost picks one (use the same tie-break logic as the controller).
- Show final line: "The table has chosen… Sam" (IM Fell English italic, 24px, `--spirit`), drumroll or heartbeat sound (3 beats, low, 300 ms each).
- If tied, show "The Ghost breaks the tie" (IM Fell English italic, 24px, `--spirit`) for 1.5 s before the final line.
- After the final line is shown, wait 1.5 s, then show 'Continue' button (brass plate style, Cormorant Garamond 700, 17px).
- When 'Continue' is tapped, call `onContinue()`.
- Calm mode: instant reveal (no arrow animation, no drumroll sound), but same interaction flow.

**Acceptance:**

- VoteTallyScreen shows each vote one by one with arrows and tally lines.
- Name plates update with running counts.
- Final line appears after all votes, with drumroll sound.
- If tied, "The Ghost breaks the tie" appears before the final line.
- 'Continue' button appears after the final line, and the tally stays until tapped.
- Calm mode: instant reveal, no animations.

**Tests:** Manual check: play a game, vote, see tally screen. Check that votes appear one by one, name plates update, final line appears. Check tie-break logic (create a game with a tie, see that the Ghost breaks the tie).

---

### [x] 29. Update PlayAlone.tsx to show VoteTallyScreen (R43.2)

**Files:** `src/ui/PlayAlone.tsx`

**Changes:**

- Listen for the `'votes-tally'` event from the controller.
- When the event is received, set state to show `VoteTallyScreen` with the votes and names.
- When the player taps 'Continue' on the tally screen, call `controller.acknowledge()` and hide the tally screen.
- The game proceeds to the reveal screen.

**Acceptance:**

- After voting, the tally screen appears.
- After the player taps 'Continue', the tally screen disappears and the game proceeds.

**Tests:** Manual check: play a game, vote, see tally screen, tap 'Continue', see reveal screen.

---

### [x] 30. Update RevealScreen to wait for Continue button (R43.1)

**Files:** `src/ui/RevealScreen.tsx`, `src/ui/play-alone.css`

**Changes:**

- After the reveal (HUMAN or POSSESSED) is shown, wait at least 2 s, then show 'Continue' button (brass plate style, Cormorant Garamond 700, 17px).
- The reveal stays until the player taps 'Continue'.
- When 'Continue' is tapped, call `onContinue()` (which calls `controller.acknowledge()`).

**Acceptance:**

- The reveal screen shows HUMAN or POSSESSED, waits at least 2 s, then shows 'Continue' button.
- The reveal stays until the player taps 'Continue'.

**Tests:** Manual check: play a game, see reveal screen, wait 2 s, see 'Continue' button, tap it, proceed to next round.

---

### [x] 31. Update ChallengeScreen to wait for Continue button (R43.1)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/challenge-screen.css`

**Changes:**

- After the challenge result card (success or failure) is shown, wait at least 2 s, then show 'Continue' button (brass plate style, Cormorant Garamond 700, 17px).
- The result card stays until the player taps 'Continue'.
- When 'Continue' is tapped, call `onResult(won)` (which eventually calls `controller.acknowledge()`).

**Acceptance:**

- The challenge result card shows success or failure, waits at least 2 s, then shows 'Continue' button.
- The result card stays until the player taps 'Continue'.

**Tests:** Manual check: play a challenge, see result card, wait 2 s, see 'Continue' button, tap it, proceed to next step.

---

### [x] 32. Add i18n strings for vote tally (R43)

**Files:** `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`

**Changes:**

- Add strings for vote tally screen:
  - `votesCast`: "The votes are cast"
  - `tableChosen`: "The table has chosen… {name}"
  - `ghostBreaksTie`: "The Ghost breaks the tie"
  - `continue`: "Continue"
- Add strings for reveal and challenge result screens (if not already present):
  - `tapToContinue`: "Tap to continue" (unused, we use a button instead)

**Acceptance:**

- All vote tally strings are in en.ts and hi.ts.
- Kiro hook keeps en.ts and hi.ts in sync (same keys).

**Tests:** Manual check: switch language to Hindi, see that vote tally strings are in Hindi.

---

### [x] 33. Update R26 test helpers to acknowledge new wait points (R43.3)

**Files:** `tests/app/play-alone-helpers.test.ts`

**Changes:**

- Update the `autoAcknowledge` helper (or equivalent) to automatically acknowledge the new wait points:
  - After `'votes-tally'` event, call `controller.acknowledge()`.
  - After `'reveal'` event, call `controller.acknowledge()`.
  - After `'challenge-result'` event, call `controller.acknowledge()`.
  - After status message events (e.g., "your clue will be foggy"), call `controller.acknowledge()`.
- This ensures that existing property tests (R26) continue to pass without manual intervention.

**Acceptance:**

- Existing R26 property tests pass with the new acknowledge wait points.
- The helper automatically acknowledges all new wait points.

**Tests:** Run `npm test tests/app/play-alone-helpers.test.ts` (or equivalent), check that all tests pass.

---

## Task Count

33 tasks total:

- **Part A (live bug):** 3 tasks (1-3)
- **Part B (tricky clues):** 8 tasks (4-11)
- **Part C (rituals):** 15 tasks (12-26)
- **Part D (the verdict):** 7 tasks (27-33)


---

## Part F: Ritual Polish 2 of 2

### [x] F1. Update Trace the Sigil with larger path, start label, and glow (Part F)

**Changes:**
- Sigil path fills play area with 24px padding via `touch-action: none; padding: 24px` on container
- Start marker: larger pulsing brass dot (r=0.02) with "start" label below using SVG text element
- Traced ink line: thicker (stroke-width 0.005) with spirit glow using SVG filter (feGaussianBlur + merge)
- Feedback line shows "Traced N%" updating live as player traces
- Pulsing animation via CSS keyframes (disabled in calm mode)

**Acceptance:** Sigil path larger, start dot pulses with label, traced ink glows spirit color, feedback shows percentage.

---

### [x] F2. Update The Lying Candle with arc layout, no white boxes, watch phase (Part F)

**Changes:**
- Candles placed on 120° arc using absolute positioning with calculated x/y percentages
- Smaller candles (36×72px), no background boxes, transparent button backgrounds
- Phase 1 (4s): "Watch the rhythm…", candles flicker, player cannot tap
- Phase 2 (8s): "Which candle lies?", candles keep flickering, player can tap
- Correct tap: keep candle lit, vibrate(200), delay 800ms before onDone
- Wrong tap: gutter out wrong candle, show liar lit, vibrate(100), delay 800ms
- Calm mode: candles stay lit but phases still happen

**Acceptance:** 5-7 candles on arc, no white boxes, 4s watch then 8s answer, feedback line updates.

---

### [x] F3. Update Count the Knocks with door panel and 3x3 grid (Part F)

**Changes:**
- Replace brass plate with large wooden door panel (dark wood gradient, brass border, inset shadow)
- Door pulses on each knock (scale + shadow animation, calm mode: none)
- Knock count shown on door (48px brass text with shadow)
- After knocks: 3x3 grid of brass number plates (1-9), not [count-1, count, count+1]
- Each plate: 72×72px brass gradient, engraved number, hover lift effect
- Feedback: "Listen" → "n knocks" → "Which number?"

**Acceptance:** Door panel pulses, count shown, 3x3 grid appears, all 9 numbers visible.

---

### [x] F4. Remove 'wisps' and 'song' from pickRitual rotation (Part F)

**Changes:**
- Updated `pickRitual` to use fixed rotation: `['spell', 'flame', 'sigil', 'lying', 'knocks']`
- Excluded 'wisps' and 'song' from rotation (code kept but never picked)
- Updated R28 test to use rotation array instead of CHALLENGES

**Acceptance:** pickRitual returns only spell/flame/sigil/lying/knocks, test passes.

---

### [x] F5. Show "{name} was…" above verdict in RevealScreen (Part F)

**Changes:**
- Added `name: string` prop to RevealScreenProps
- Show "{name} was…" above verdict in brass (600 24px Cormorant Garamond)
- Wrapped in verdict-container with flex column layout
- Updated PlayAlone to pass name prop: `names[revealSeat] || `Seat ${revealSeat + 1}``
- Added CSS for verdict-container and verdict-name to theme.css

**Acceptance:** Reveal shows name above HUMAN/POSSESSED verdict in brass color, centred.

---

**Part F Summary:** All 5 ritual polish tasks completed. Trace the Sigil now shows traced percentage with pulsing start dot and glowing ink trail. The Lying Candle has proper arc layout with 4s watch phase before 8s answer phase. Count the Knocks shows a wooden door that pulses, then a 3x3 grid of all numbers 1-9. Rotation excludes wisps and song. Reveal screen shows player name above verdict.


---

### [x] F6. Fix three ritual issues at 390×844 (Part F follow-up)

**Files:** `src/ui/ChallengeScreen.tsx`, `src/ui/rituals.css`

**Changes:**

1. **Steady the Flame:** Add visible glow target - a soft warm radial gradient circle (112px diameter, candle-coloured rgba(255, 179, 71, 0.4→0.2→transparent), visible against dark background). Progress ring always visible (empty brass ring at opacity 0.3, fills with brass-hi stroke when holding, drains when off). Candle flame (wax, wick, flickering flame glow) sits inside the glow target.

2. **The Lying Candle:** Place all 5-7 candles evenly on one 120° arc across play area (absolute positioning with calculated x/y percentages). Two phases: watch phase (4s, "Watch the rhythm…", player cannot tap, candles flicker), answer phase (8s, "Which candle lies?", player can tap, candles keep flickering). All flames stay lit and flickering until player taps. After tap: correct one stays lit and flares (vibrate 200), wrong one gutters out and liar is shown lit (vibrate 100). 800ms delay before onDone.

3. **Trace the Sigil:** Move hint text ("Trace from brass to light") out of play area into feedback line (shown before tracing starts, then replaced with "Traced N% · Ns" while tracing). Play area uses full square with 24px padding.

**Acceptance:**

- Steady the Flame: glow target circle and progress ring always visible, candle drifts inside glow.
- The Lying Candle: 5-7 candles on arc, 4s watch phase then 8s answer, flames stay lit until tap, correct/wrong visual feedback.
- Trace the Sigil: hint in feedback line (not covering sigil), percentage and time shown while tracing.

**Tests:** Manual check at 390×844: all three rituals match design intent, no overlapping text, clear visual targets.

---

### [x] F7. Fix ritual timeout bug (Part F bug fix)

**Bug:** A ritual can hang forever if the player does not tap. Cause: phase-change effects clear pending timeouts; timeout callbacks read stale closures.

**Fix:** Each ritual uses a dedicated effect for its time-limit timer that starts when the timed phase begins and clears only on unmount or when finished. Use a `finishedRef` to ensure `onDone` is called exactly once. Read latest player input through refs, not closure state. Never clear a pending step's timer from a different effect's cleanup.

**Files:** `src/ui/ChallengeScreen.tsx`

**Changes:**

- **SpellPlay:** 10s timeout after show phase ends. Dedicated effect watches `phase === 'input'`, starts timer, reads `inputRef.current` on timeout, uses `finishedRef` guard.
- **FlamePlay:** 10s timeout from start. Dedicated effect starts timer once, reads `onTimeMsRef.current` on timeout, uses `finishedRef` guard.
- **SigilPlay:** 7s timeout after tracing starts. Dedicated effect watches `started`, starts timer, reads `tracedRef.current` on timeout, uses `finishedRef` guard.
- **LyingCandlePlay:** 8s timeout after watch phase ends. Dedicated effect watches `phase === 'answer'`, starts timer, uses `finishedRef` guard.
- **KnocksPlay:** 12s timeout after knocks end. Dedicated effect watches `!playing`, starts timer, uses `finishedRef` guard.
- **SongPlay:** 9s timeout after play phase starts. Dedicated effect watches `phase === 'play'`, starts timer, reads `inputRef.current` on timeout, uses `finishedRef` guard.
- **WispsPlay:** 8s timeout from start. Dedicated effect starts timer once, reads `paleTappedRef` and `redTappedRef` on timeout, uses `finishedRef` guard.

**Acceptance:** Every ritual ends by its time limit no matter what the player does. Timeout callbacks use the real current state (via refs). `onDone` is called exactly once per ritual.

**Tests:** Manual check: start each ritual, do nothing, see it end after the correct timeout with the correct near-miss line.


---

### [x] F8. Fix five bugs at 390×844 (Part F follow-up)

**Files:** `src/ui/EndScreen.tsx`, `src/ui/PlayAlone.tsx`, `src/ui/CluePanel.tsx`, `src/game/ranks.ts`, `tests/game/ranks.test.ts`, `tests/game/memory.test.ts`

**Changes:**

1. **EndScreen clue text (bug 1):** `clueTextForSeat` now returns `{ text, index }`, but EndScreen used it as a string. Fixed: use `.text` property.

2. **Clue journal round numbers (bug 2):** 'clue-ready' handler read `round` from closure, so every entry was "ROUND 0". Fixed: keep round in a ref (`roundRef`), update on 'round-start', use `roundRef.current` in 'clue-ready'.

3. **Clue journal collapsed (bug 3):** `openRounds` was initialized with `new Set([roundClues.length])` at mount (when it's 0), so the latest round was never open. Fixed: initialize with `roundClues[roundClues.length - 1]!.round`, add `useEffect` to open the latest round when new clues arrive.

4. **End screen score (bug 4):** After a game, "Humans 0 · Ghost 0" was shown because `scoreLine` used initial `memory` state, not updated memory. Fixed: calculate `updatedMemory` immediately (before render), use it for `scoreLine`, save it in the effect.

5. **End screen XP bar (bug 5):** After "+250 XP gained" at Skeptic, the bar fill was 0% because it used `(xp % 300) / 300`, which is wrong for ranks with different ranges (Seeker: 600, Medium: 1100, Spirit-reader: 2000). Fixed: add `rankProgress(xp)` helper in `ranks.ts` that returns `{ rank, pct }` where pct is progress within the current rank (0-100%). Added tests for `rankProgress`.

**Acceptance:**

- EndScreen shows each seat's clues correctly (not empty).
- Clue journal shows "ROUND 1", "ROUND 2", etc., not all "ROUND 0".
- Latest round in clue journal is open by default during talk.
- End screen shows the correct score after the game just played (e.g., "Humans 1 · Ghost 0" after a Living win).
- XP bar shows progress within the current rank (e.g., 250 XP at Skeptic = 83%).

**Tests:**

- Existing `tests/game/memory.test.ts` already covers `updateMemory` incrementing humanWins/ghostWins.
- Added tests for `rankProgress` in `tests/game/ranks.test.ts`: 0% at start of rank, 50% at middle, 83% for 250/300, 100% at Exorcist, correct percentages for all ranks.

