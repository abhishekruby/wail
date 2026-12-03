# Requirements: Replay hooks for Play alone

**Version:** 1.0  
**Date:** 2026-12-03  
**Status:** Approved for implementation

## Problem

A playtest reported: "There is no reason to play again." Play alone ends at a static screen with one "Play again" button. The user has no connection to the game's memory, no immediate next step, and no sense of ongoing progress beyond a generic XP bar.

## Solution

Four hooks that make each session feel connected, personal, and momentum-driven:

1. **The Ghost remembers you:** a persistent memory in `localStorage` (nights played, last result, role, votes, win/loss, streak) drives a personal taunt on the title screen and at the start of Play alone. The taunt picks from template pools (first visit, came back after losing, after winning, after being the Possessed, long streak) and never repeats the same line twice in a row.

2. **Heart-stopping reveal:** a 2-3 s cinematic build-up before the role is shown (synthesized WebAudio heartbeat that speeds up, screen pulse, vibration pattern), then the name plate flips to show HUMAN or POSSESSED with a sting sound. Tap to skip. Calm mode: short, no animation. The end screen adds a "near-miss" line from a pure function that looks at the final vote tally and the human's vote: "One vote from catching Sam.", "You saw through Sam. The others didn't listen.", "You were fooled by Sam."

3. **Ghost vs Humans score:** running tally of human wins vs ghost wins, win streak, and named ranks instead of "Level N" (Skeptic, Seeker, Medium, Spirit-reader, Exorcist). Show score and rank on the end screen, small on the title screen.

4. **Next night, new twist:** the end screen's primary button is "Next night" with a 5 s countdown ring that auto-starts the next game (tap anywhere else to cancel; "Back to title" stays). Night number counts up within a session. Each night has a guaranteed twist: night 1 normal, night 2 Blackout, night 3 Double clue, night 4 Silence, then random (using the existing event system). The Ghost announces "Tonight: …" at the start. The controller accepts an optional `forcedEvent` or `night` so the first round uses that event; `pickEvent` stays pure and its tests pass.

## Requirements (EARS notation)

| ID | Requirement |
| --- | --- |
| **R39** | WHEN Play alone starts, THE SYSTEM SHALL load a versioned memory object from `localStorage` (key `hush.memory.v1`); IF the parse fails or the key is missing, the memory SHALL default to `{ nights: 0, lastWinner: null, lastRole: null, lastVotedFor: null, lastPossessed: null, lastFooled: false, streak: 0, humanWins: 0, ghostWins: 0, lastGreeting: '' }`. The load SHALL never throw. |
| **R40** | WHEN the title screen renders, THE SYSTEM SHALL call a pure function `ghostGreeting(memory, names, rng, lang)` that picks a greeting from template pools (first visit, came back after losing, after winning, after being the Possessed, long streak); IF the picked line equals `memory.lastGreeting`, it SHALL pick again until different. The greeting SHALL appear as the Ghost's line on the title screen. |
| **R41** | WHEN Play alone starts, THE SYSTEM SHALL pass the memory and RNG to the controller; the controller SHALL call `ghostGreeting` again and emit the line in a `greeting` event so the UI can show it. |
| **R42** | WHEN RevealScreen mounts, THE SYSTEM SHALL run a 2-3 s cinematic: a synthesized WebAudio heartbeat that speeds up (3 beats over 2 s, pitch rising), screen pulse (brightness or scale oscillation), vibration pattern (3 pulses: 100 ms, 50 ms gap, 100 ms, 50 ms gap, 100 ms), then flip the name plate to show HUMAN or POSSESSED with a sting sound. IF calm mode is on OR `prefers-reduced-motion` is detected, the cinematic SHALL be short (1 s, no animation, single vibration). The user MAY tap anywhere to skip to the verdict. |
| **R43** | WHEN the end event arrives, THE SYSTEM SHALL call a pure function `nearMiss(votes, roles, myVote, myRole, names, t)` that returns a string (examples: "One vote from catching Sam.", "You saw through Sam. The others didn't listen.", "You were fooled by Sam.", or null if no near-miss). The end screen SHALL show the line if not null. |
| **R44** | WHEN the game ends, THE SYSTEM SHALL update the memory: increment `nights`, set `lastWinner`, `lastRole`, `lastVotedFor`, `lastPossessed`, `lastFooled` (true if human voted for a Living or did not vote for the Possessed), update `streak` (increment if same side won, else reset to 0), increment `humanWins` or `ghostWins`, and store the greeting shown. The memory SHALL be saved to `localStorage` (key `hush.memory.v1`) without throwing. |
| **R45** | THE SYSTEM SHALL replace the current level number display with named ranks: `rankName(xp)` returns "Skeptic" (0–299 XP), "Seeker" (300–599), "Medium" (600–899), "Spirit-reader" (900–1199), "Exorcist" (1200+). The title screen and end screen SHALL show the rank name. |
| **R46** | THE SYSTEM SHALL show the Ghost vs Humans score on the title screen (small, e.g., "Humans 3 • Ghost 2 • Streak 2") and on the end screen below the XP bar. |
| **R47** | WHEN the end screen renders, THE PRIMARY button SHALL be "Next night" with a 5 s countdown ring animation. WHEN the countdown reaches 0, THE SYSTEM SHALL start a new Play alone session automatically. IF the user taps anywhere else on the screen OR taps "Back to title", the countdown SHALL cancel and the button text SHALL change to "Play again". |
| **R48** | THE SYSTEM SHALL track a session-scoped `night` counter (starts at 1, increments with each Play alone session within the same tab session, stored in a module-level variable). The controller SHALL accept an optional `forcedEvent` or `night` parameter. IF `night` is 1, no event; IF `night` is 2, event is `'blackout'`; IF `night` is 3, event is `'double'`; IF `night` is 4, event is `'silence'`; IF `night >= 5`, the controller calls `pickEvent(round, previousEvent, rng)` as usual. The Ghost SHALL announce the event at the start of the game (e.g., "Tonight: Blackout."). |
| **R49** | EVERY string added for greetings, near-miss lines, rank names, and the Ghost's event announcements SHALL live in `src/ui/i18n/en.ts` and `src/ui/i18n/hi.ts`, kept in sync by the existing Kiro hook. |
| **R50** | ALL new UI elements (greeting line, heartbeat cinematic, near-miss line, score display, countdown ring, rank name) SHALL use the CSS tokens from `.kiro/steering/haunted-ui.md` (never hardcoded hex colors). |

## Out of scope

- Multi-device memory sync (each device has its own memory).
- Persistent stats for badges like "Sharp eye" (requires tracking correct votes across all games; deferred).
- Voice synthesis for the Ghost's greeting (plain text only for now).
- Countdown ring with real SVG animation (CSS animation is acceptable for v1).

## Acceptance criteria

1. Load the memory from `localStorage` on title screen and Play alone start; default gracefully if missing or corrupt.
2. The title screen shows a Ghost greeting picked from templates; Play alone shows the same greeting at the start.
3. The greeting never repeats the same line twice in a row (checked in a property test).
4. RevealScreen plays a 2-3 s cinematic (heartbeat, pulse, vibration, flip, sting); calm mode is 1 s with no animation; tap skips to verdict.
5. The end screen shows a near-miss line if applicable (checked with example votes in a unit test).
6. Memory updates after each game (checked in a unit test with example games).
7. Rank names replace level numbers on the title and end screens.
8. The title screen shows the Ghost vs Humans score.
9. The end screen's "Next night" button has a 5 s countdown; tapping elsewhere cancels it; reaching 0 starts a new game.
10. Night 2 always has Blackout, night 3 Double, night 4 Silence; night 5+ uses `pickEvent` (checked in a unit test).
11. All strings are in `en.ts` and `hi.ts`; the i18n hook keeps them in sync.
12. All new UI uses CSS tokens (no hardcoded hex colors; checked in a grep test).
13. `npm test` passes (all existing tests still pass, new tests added).
14. `vite build` passes (no build errors).
