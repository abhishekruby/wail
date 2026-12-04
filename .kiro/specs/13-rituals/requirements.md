# 13 · Rituals: Break the Seal, Tricky Clues, and New Challenges

**Status:** Dec 4, 2026. Priority A (live bug in HoldToSee), then B (clue variety and depth), then C (ritual challenges).

## Context

The owner playtested Play alone on a laptop (1600×900) and found three issues:

1. **Hold to see is broken on desktop (Part A):** The `.fate` reveal (`position: fixed; inset: 0`) renders in a 400×937 box at the far left (rect 0,0,400,937) instead of covering the whole viewport, because an ancestor with `transform`, `filter`, or `contain` creates a containing block. The reveal text is off to the side behind the dim layer. On pointer release after 1 s, `onDone` is called immediately, so the reveal vanishes before the player sees it.

2. **Challenges feel like plain clicking (Part B):** The current 'catch the spirit' challenge is tapping circles. It doesn't feel like a séance ritual; it feels like whack-a-mole.

3. **Clues feel samey (Part C):** The five clue types are mathematically distinct but sound similar in English. Players want eerie variety and trickier deduction.

## Requirements

### Part A: The Ghost's Letter (R39)

**R39** A sealed envelope (cream parchment, gold edge, red wax seal with planchette mark) SHALL sit in the centre of the screen with 'Tap the seal three times' message. EACH tap SHALL crack the seal progressively (3 stages), with a knock sound and short vibration. AFTER the third tap, THE seal SHALL break, the flap SHALL open, and a gold-edged card SHALL slide up out of the envelope like an award-show winner card ('The Ghost whispers…' at the top in small caps). THE role or clue SHALL be written on the card letter by letter (~1.2 s), with names highlighted (Possessed in blood red, player names in brass). THE card SHALL stay until the player taps 'I will remember' (no timeout shorter than 30 s).

**R39.1** THE envelope and card SHALL be centred and fully readable on a 1600×900 laptop window and a 390×844 phone. It SHALL render via a portal to `document.body` to avoid ancestor containing-block traps.

**R39.2** THE component SHALL work with mouse clicks and touch taps using pointer events (`onPointerDown`, `onPointerUp`, `onPointerCancel`).

**R39.3** WHEN calm mode is enabled, THE seal crack and letter-by-letter animations SHALL be instant, but the same three taps are required and the card stays until tapped.

**R39.4** WHEN the reveal is a clue and `clues.length === 0` (blackout or challenge lost), THE Ghost SHALL speak one line in IM Fell English italic (`--spirit`): "The night hides your words" for blackout, "The mist thickens" for challenge lost.

### Part B: Tricky and Eerie Clues (R40, R41)

**R40** EACH clue kind (human, one-of, next-to, same-side, apart, far-from) SHALL have at least 5 eerie phrasings in English and Hindi, stored in `src/ui/clue-text.ts` as phrase pools, AND the formatter SHALL pick one so the same phrasing is not used twice in a row within a game and differs between games (seeded by game seed and round; remember the last index in the replay memory from spec 12).

**R40.1** AFTER showing the eerie phrasing, THE clue panel SHALL show the plain wording in a smaller font below it, so the player can reference the exact logic.

**R40.2** THE HushClue type SHALL be extended with two new kinds using free bits 13-11 of the compact clue box (do not change the 2-byte size or existing encodings):
- **'apart'**: same-side with sub-kind 1, encoded as bits 15-14 = 11 (same-side), bits 13-11 = 001 (sub-kind), bits 10-8 = seat a, bits 7-5 = seat b. Plain wording: "Mia and Sam stand on opposite sides" (exactly one of them is Possessed).
- **'far-from'**: next-to with sub-kind 1, encoded as bits 15-14 = 10 (next-to), bits 13-11 = 001 (sub-kind), bits 10-8 = seat a. Plain wording: "The Possessed does not sit beside Ravi" (neither neighbor of a is Possessed).

**R40.3** THE clue generation in `makeClueBox` SHALL produce all seven clue types with sensible weights so each game mixes kinds. Clear clues: human (weight 0.35), one-of-2 (1.0), next-to (1.0), far-from (0.8). Foggy clues: one-of-3 (1.0), same-side (1.0), apart (0.8).

**R40.4** THE `encodeClueBox` and `decodeClueBox` functions SHALL round-trip all seven clue kinds, verified by a property test that checks every old encoding still works and the new sub-kinds decode correctly.

**R40.5** THE bots' reasoning in `src/game/bots.ts` SHALL apply 'apart' clues (raise suspicion of both names by weight / 2) and 'far-from' clues (lower suspicion of both neighbors by weight).

**R40.6** THE end screen SHALL mark lies for all seven clue types using `isClueTrue` extended to handle 'apart' (true if exactly one of a and b is Possessed) and 'far-from' (true if neither neighbor of a is Possessed).

**R41** THE clue panel SHALL keep a journal of every clue the player received this game, grouped by round. WHEN the player taps a name chip in the journal, THE chip SHALL cycle between three marks: trusted (green checkmark), suspect (red X), unknown (no mark). These marks SHALL be local only (not sent on the air).

### Part C: Rituals (R42)

**R42** EACH challenge SHALL be replaced by a ritual (R28 rotates challenges; rituals are the new challenge types). EACH ritual SHALL:
- Take 6-10 s to complete.
- Work with mouse and touch input using one verb (tap, hold, trace).
- Use spirit-board visual language (wood, brass, cream, `--spirit` glow, planchette, candles, runes).
- Emit sound + vibration + particles (calm mode: no shake/particles, sound off respects settings).
- Show a 1.5 s intro card before the countdown: ritual name, one-line rule, icon.
- Show a big result at the end: "The seal breaks!" (success) or "The Ghost laughs" (failure) in IM Fell English italic.
- Include a near-miss line when the player was close: "So close: one letter wrong", "So close: 4 of 5 correct".

**R42.1** THE six rituals are:
1. **Spell the Name:** The planchette glides over the board to 3 letters (night 1) up to 5 (night 4+) of an eerie word (VEIL, MIST, BONE, HUSH, OMEN, GRAVE, DUSK, ECHO, LOST, WAIL), letters fade after showing. The player taps the letters in order. Rule: "Spell what the Ghost showed." Near-miss: "So close: N of M correct."
2. **Steady the Flame:** A candle flame drifts slowly across a board; the player keeps their pointer/finger on it for 5 s. A ring fills while on it and drains when off; gusts jerk the flame away (more gusts on later nights). Rule: "Hold the flame steady for 5 seconds." Near-miss: "So close: N of 5 seconds."
3. **Trace the Sigil:** A faint rune path (spiral, zigzag, loop, triangle) appears; the player traces it from start to end within a tolerance in 7 s. Ink follows the pointer. Rule: "Trace the sigil before it fades." Near-miss: "So close: N% traced."
4. **The Lying Candle:** 5 to 7 candles flicker in a rhythm (1 knock per second); one is off-beat (flickers at 0.8 Hz or 1.3 Hz). The player taps the off-beat candle. Rule: "Find the candle that lies." Near-miss: none (binary).
5. **Banish the Wisps:** Pale wisps (`--spirit`) and red wisps (`--blood`) drift across the screen. The player taps only the pale ones. Win = tap N pale with no red in 8 s. Rule: "Banish the pale wisps only." Near-miss: "So close: N of M pale, N red struck."
6. **Keep the Count and Song (from existing challenges):** Restyled to match the spirit-board look. Count knocks: show a brass door plate with carved tally marks appearing as the Ghost knocks. Song: show four runes (moon, star, sun, sparkle) arranged in an arc; the planchette points to each in sequence.

**R42.2** DIFFICULTY SHALL rise with the night number (spec 12 defines night as a persistent count across games):
- Night 1-2: easy (3 letters, 5 candles, simple sigil, 2 gusts, 4 wisps).
- Night 3-4: medium (4 letters, 6 candles, zigzag sigil, 4 gusts, 6 wisps).
- Night 5+: hard (5 letters, 7 candles, spiral sigil, 6 gusts, 8 wisps).

**R42.3** RITUALS SHALL never repeat the same type twice in a row. THE play-alone controller and multiplayer PlayerScreen SHALL pick rituals through one shared `pickRitual(night, lastTwo, rng)` function in `src/game/challenges.ts`, which returns a ChallengeType. The lastTwo array holds the previous two ritual types (e.g., `['spell', 'flame']`); the picker excludes the most recent one.

**R42.4** EACH ritual SHALL have a pure generator and checker in `src/game/challenges.ts`:
- `generateSpell(night, rng): SpellData` with `{ word: string; letters: number[] }` (word chosen from pool, letters = indices 0-25 for A-Z).
- `checkSpell(data, input: number[]): boolean` returns true if input matches data.letters exactly.
- `generateFlame(night, rng): FlameData` with `{ gusts: number }`.
- `checkFlame(onTimeMs: number): boolean` returns true if onTimeMs >= 4800 (allowing 200 ms margin).
- `generateSigil(night, rng): SigilData` with `{ path: Array<{ x: number; y: number }>, tolerance: number }`.
- `checkSigil(traced: Array<{ x: number; y: number }>, data: SigilData): number` returns percent traced (0-100). Win if >= 85%.
- `generateLyingCandle(night, rng): LyingCandleData` with `{ count: number; liar: number }` (liar is index 0..count-1).
- `checkLyingCandle(data, tapped: number): boolean` returns true if tapped === data.liar.
- `generateWisps(night, rng): WispsData` with `{ pale: number; red: number }`.
- `checkWisps(paleTapped: number, redTapped: number, data: WispsData): boolean` returns true if paleTapped >= data.pale && redTapped === 0.
- Keep existing knocks and song generators and checkers; add `checkKnocksNearMiss(data, input)` and `checkSongNearMiss(data, input)` that return how many correct.

**R42.5** THE ChallengeType union SHALL be extended to `'spell' | 'flame' | 'sigil' | 'lying' | 'wisps' | 'knocks' | 'song'`. The old 'catch' type is removed.

**R42.6** THE play-alone controller (`src/app/play-alone.ts`) and multiplayer PlayerScreen (`src/ui/PlayerScreen.tsx`) SHALL generate the challenge data using the night number and store it. The ChallengeScreen component SHALL receive `{ kind, data, night }` as props and render the appropriate ritual.

**R42.7** WHEN a ritual ends, THE ChallengeScreen SHALL show the result card for 1.5 s, then call `onResult(won)` where `won` is determined by the ritual's checker.

### Part G: Playtest Feedback (R44)

**R44** ON the cream card in HoldToSee, ALL text SHALL use dark ink (`--bg` or dark brass/muted) at high contrast (WCAG AA, 4.5:1 minimum) for readability, with POSSESSED and cursed lines in `--blood`. NO text-shadow or glow SHALL appear on the cream card.

**R44.1** AFTER every ritual ends, THE result card SHALL show three parts: headline ("The seal breaks!" or "The Ghost laughs"), feedback line (what the player did versus what was needed, e.g., "You traced 42%. The Ghost needed 85%."), and reward line ("Your clue will be sharp." or "Your clue will be foggy."). THEN 'Continue' button.

**R44.2** THE 'sigil' ritual SHALL be excluded from the pickRitual rotation (keep code for re-enable later), so only 'spell', 'flame', 'lying', and 'knocks' are picked.

**R44.3 (Part G2):** TWO brain-game rituals SHALL be added: 'riddle' (The Ghost's Riddle) and 'sequence' (What Comes Next?). BOTH SHALL use a shared ritual stage with 4 large brass answer plates arranged in a 2×2 grid in the play area, 15 s time limit, and work with mouse and touch. THE pickRitual rotation SHALL become: riddle, sequence, spell, flame, lying, knocks (6 rituals, no sigil or wisps).

**R44.3.1 (riddle):** THE riddle ritual SHALL generate a short eerie arithmetic word problem from templates with numbers chosen by RNG and difficulty by night. Night 1: one step, small numbers (e.g., "Seven candles burn. The Ghost snuffs three. How many burn now?"). Night 2-3: two steps (e.g., "Seven candles burn. The Ghost snuffs three, then lights four more. How many burn now?"). Night 4+: two steps with multiplication (e.g., "Seven candles burn. The Ghost snuffs three, then lights twice as many as remain. How many burn now?"). THE answer choices SHALL be: the right answer, off-by-one higher, off-by-one lower, and a common wrong-order result (e.g., 3+4 instead of 7-3+4), all shuffled. THE feedback line SHALL read "You chose N; the answer was M." (failure) or "You chose the right answer." (success).

**R44.3.2 (sequence):** THE sequence ritual SHALL generate a number or letter pattern of 4-5 items and ask for the next item. Night 1: simple steps (e.g., 2, 4, 6, 8, ?). Night 2+: alternating steps (e.g., 1, 3, 2, 4, 3, ?), doubling (e.g., 2, 4, 8, 16, ?), or letters skipping (e.g., A, C, E, G, ?). THE answer choices SHALL be: the right answer, off-by-one, the previous item, and a common wrong pattern (e.g., next letter with no skip). THE feedback line SHALL read "The sequence was N; the answer was M." (failure) or "You found the pattern." (success).

**R44.3.3 (purity):** THE generators `generateRiddle(night, rng)` and `generateSequence(night, rng)` SHALL be pure functions in `src/game/challenges.ts` returning `{ question: string; choices: number[]; answer: number }` (riddle) and `{ items: Array<number | string>; choices: Array<number | string>; answer: number | string }` (sequence). THE checkers `checkRiddle(data, input)` and `checkSequence(data, input)` SHALL return boolean. THE property tests SHALL verify: the answer is always among the 4 choices, exactly one choice is correct, all choices are distinct, numbers stay small (<100), sequences have 4-5 items and 4 choices.

**R44.3.4 (harness):** THE harness at `spikes/ritual-harness.html` SHALL be able to show riddle and sequence rituals via `?kind=riddle` and `?kind=sequence`, calling `generateRitual` from the same export used by ChallengeScreen.

**R44.4 (Part G3, sharper clues):** THE CLEAR clue (the reward for winning the ritual) for a Living receiver SHALL become a sharp pointer: with probability 0.7 a 'one-of' with exactly 2 seats, one of which is the Possessed and the other a random Living seat other than the receiver (eerie phrasing: "One of two hands holds the knife: Mia or Sam", "The Ghost whispers two names: Mia… or Sam", "Between Mia and Sam, one belongs to me"); otherwise a 'human' clue clearing one other seat. THE clue MUST always be true for Living receivers (keep that rule). THE FOGGY clue (after losing) SHALL stay vague (one-of with 3 seats, same-side, next-to, far-from, apart) and true for Living receivers. POSSESSED receivers SHALL keep the existing lie rate. BOTS SHALL treat 2-seat one-of clues as sharp accusations (full weight for both names, not weight / seats.length).

**R44.4 (Part G3, sharper clues):** THE CLEAR clue (the reward for winning the ritual) for a Living receiver SHALL become a sharp pointer: with probability 0.7 a 'one-of' with exactly 2 seats, one of which is the Possessed and the other a random Living seat other than the receiver (eerie phrasing: "One of two hands holds the knife: Mia or Sam", "The Ghost whispers two names: Mia… or Sam", "Between Mia and Sam, one belongs to me"); otherwise a 'human' clue clearing one other seat. THE clue MUST always be true for Living receivers (keep that rule). THE FOGGY clue (after losing) SHALL stay vague (one-of with 3 seats, same-side, next-to, far-from, apart) and true for Living receivers. POSSESSED receivers SHALL keep the existing lie rate. BOTS SHALL treat 2-seat one-of clues as sharp accusations (full weight for both names, not weight / seats.length).

---

### Part D: The Verdict (R43)

**R43** AFTER everyone has voted, THE table SHALL display a vote tally that reveals each vote one by one (~0.9 s per vote) as a brass arrow from voter to target plus a line in a tally list (e.g., "Mia → Sam"), with running counts displayed on each name plate. AFTER all votes are shown, THE tally SHALL hold for 1.5 s on a final line: "The table has chosen… Sam" with a drumroll or heartbeat sound. WHEN votes are tied, THE Ghost breaks the tie and shows "The Ghost breaks the tie" before the final line. THE tally SHALL stay visible until the reveal starts.

**R43.1** PACING: THE reveal screen (HUMAN/POSSESSED), challenge result screen, and status messages like "your clue will be foggy" SHALL stay on screen until the player taps a 'Continue' button (minimum 2 s before the button appears). They SHALL never auto-skip faster than the player can read.

**R43.2** THE play-alone controller (`src/app/play-alone.ts`) SHALL wait for UI acknowledgement after the vote tally and after the reveal, using the existing `acknowledge()` pattern. The controller SHALL emit one `'votes-tally'` event containing the full list of votes `Array<{ from: number; to: number }>`. Bot vote logic SHALL remain unchanged (bots vote in `Bots.vote`).

**R43.3** THE helper functions in `tests/app/play-alone-helpers.test.ts` (R26 test infrastructure) SHALL be updated to acknowledge the new wait points (after tally, after reveal), so existing property tests pass.

## Out of Scope

- Animating the planchette's glide to letters in Spell (show letters statically in an arc, the player taps them).
- Rituals over real sound in multiplayer (challenges stay local on each phone; spec 05 already sends per-player clue boxes).
- More than 7 rituals (6 is enough variety for the first ship).
- Vote tally in multiplayer PlayerScreen (Part D is Play alone only; multiplayer can follow the same pattern later).

## Success Criteria

1. **Desktop and phone:** Hold to see works at 1600×900 and 390×844. The reveal is centred, stays until tapped, and shows Ghost lines for empty clues.
2. **Clue variety:** Every new game uses different eerie phrasings; apart and far-from clues generate and decode correctly; bots reason about them; end screen marks lies.
3. **Rituals ship:** All 6 rituals implemented, tested with property tests (spell, sigil, wisps checkers), and visually match the spirit-board design. Play alone and multiplayer PlayerScreen both use `pickRitual`.
4. **All tests pass:** Existing protocol and clue tests pass; new property tests for clue encoding, ritual generation, and difficulty scaling pass.
5. **Calm mode:** Every animation respects calm mode; rituals work without particles or shaking.

## Dependencies

- Spec 11 (spirit-board design): tokens, fonts, component patterns.
- Spec 12 (game design v5): night counter, memory, clue generation.
- `src/game/challenges.ts`, `src/game/clues.ts`, `src/game/session.ts` (makeClueBox), `src/game/messages.ts` (compact clue box).
- `src/ui/HoldToSee.tsx`, `src/ui/ChallengeScreen.tsx`, `src/ui/CluePanel.tsx`, `src/ui/EndScreen.tsx`, `src/ui/clue-text.ts`.
