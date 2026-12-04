# 13 · Rituals: Break the Seal, Tricky Clues, and New Challenges

**Status:** Dec 4, 2026. Priority A (live bug in HoldToSee), then B (clue variety and depth), then C (ritual challenges).

## Context

The owner playtested Play alone on a laptop (1600×900) and found three issues:

1. **Hold to see is broken on desktop (Part A):** The `.fate` reveal (`position: fixed; inset: 0`) renders in a 400×937 box at the far left (rect 0,0,400,937) instead of covering the whole viewport, because an ancestor with `transform`, `filter`, or `contain` creates a containing block. The reveal text is off to the side behind the dim layer. On pointer release after 1 s, `onDone` is called immediately, so the reveal vanishes before the player sees it.

2. **Challenges feel like plain clicking (Part B):** The current 'catch the spirit' challenge is tapping circles. It doesn't feel like a séance ritual; it feels like whack-a-mole.

3. **Clues feel samey (Part C):** The five clue types are mathematically distinct but sound similar in English. Players want eerie variety and trickier deduction.

## Requirements

### Part A: Break the Seal (Hold to see, R39)

**R39** WHEN the player holds on the wax seal for 1 s, THE seal SHALL break with a visible crack animation (a ring fills around it, calm mode: instant), the parchment SHALL open, and the role or clue text SHALL appear letter by letter over ~1.2 s (IM Fell English SC for key names, Possessed in `--blood`, names in `--brass`, Ghost's voice line in IM Fell English italic), AND the reveal SHALL stay on screen until the player taps "I will remember" or 15 s pass, THEN `onDone` is called.

**R39.1** IF the player releases the pointer before 1 s, THEN the seal SHALL show a small shake and the message "The seal holds", AND the hold timer SHALL reset to 0.

**R39.2** THE `.fate` reveal SHALL be positioned to cover the entire viewport at all screen sizes (1600×900 desktop, 390×844 phone), never trapped in a narrow ancestor box. It SHALL render as a portal to `document.body` or by removing the containing-block property from ancestors.

**R39.3** WHEN calm mode is enabled, THE seal break and letter-by-letter animations SHALL be instant (no transitions), but the reveal SHALL still stay until tapped or 15 s pass.

**R39.4** THE HoldToSee component SHALL work with mouse and touch input, using pointer events (`onPointerDown`, `onPointerUp`, `onPointerCancel`, `setPointerCapture`).

**R39.5** WHEN the reveal is a clue and `clues.length === 0` (blackout or challenge lost), THE Ghost SHALL speak one line in IM Fell English italic (`--spirit`): "The night hides your words" for blackout, "The mist thickens" for challenge lost.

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

## Out of Scope

- Animating the planchette's glide to letters in Spell (show letters statically in an arc, the player taps them).
- Rituals over real sound in multiplayer (challenges stay local on each phone; spec 05 already sends per-player clue boxes).
- More than 7 rituals (6 is enough variety for the first ship).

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
