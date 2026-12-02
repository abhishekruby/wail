# Spec 06: Play Alone

**Status:** Draft  
**Owner:** Kiro  
**Created:** 2026-12-02

## Purpose

Build the complete Play alone experience for HUSH: 1 human player + 4 bots on one device. This is what judges play first on a laptop with no microphone. It must be **fun within 30 seconds**.

## Scope

- `src/game/bots.ts`: Bot suspicion logic (pure)
- `src/game/challenges.ts`: Song, knocks, catch implementations (pure)
- `src/app/play-alone.ts`: Game controller with modem in memory (no DOM)
- `src/ui/`: Full game screens (PlayAlone, HoldToSee, ChallengeScreen, RevealScreen, EndScreen, HushOverlay)
- `src/ui/sound.ts`: Web Audio helpers for drone, heartbeat, ghost voice, etc.
- `tests/app/R26.play-alone.test.ts`: Full game integration test
- `tests/game/R28.challenges.prop.test.ts`: Challenge win rules (property tests)
- `tests/game/bots.prop.test.ts`: Bot logic properties

## Key features

1. **Bots that feel real:** Suspicion-based logic, pressure quiet players, defend when cornered, vote with noise
2. **Challenges earn clues:** Song (memory), knocks (listening), catch (speed) → win = clear clue, lose = foggy clue
3. **Real modem in memory (R26):** Human's clues go through ggwave encode → decode, no microphone
4. **The Curse (R36):** Possessed bot may curse once; ghost-like tones mix into waveform, causing real modem failure
5. **Dawn rule (R30):** After 2 votes, if Possessed survives, Ghost wins
6. **XP and badges (R32):** Save to localStorage, level up, earn badges (First win, Sharp eye, Master liar, etc.)
7. **Full cinematic flow:** Hush ritual (R35), hold-to-see, talk with quick-say buttons, vote with arrows, reveal with heartbeat and jump-scare, end screen

## Why this matters

- **Judges see this first.** The first 30 seconds decide if they keep playing: Title → Play alone → (How to play) → Role reveal → Challenge → Clue. That is the critical path.
- **Proves R26:** The protocol works without a mic or network. The modem test is real.
- **Proves the game is fun:** Bots that accuse, defend, and pressure. A cinematic reveal. XP that makes you want to play again.

## Source of truth

- Requirements R26, R28–R32, R35, R36 in `docs/planning/04-prd.md` and `docs/planning/12-hush-game-design.md` v5
- Design reference: `spikes/feel.ts`, `spikes/hush-bots.ts`, `spikes/hush-challenges.ts`, `spikes/hush-audio.ts` (read for pacing and logic, write fresh code)

## Dependencies

- Spec 04-hush-app: app shell, i18n, Ghost errors, settings
- Spec 07-haunted-table: 3D table API
- Spec 10-game: roles, clues, events, progress

## Tasks overview

28 tasks, ordered so pure logic and tests come first, then the controller, then UI screens:

1. **Pure logic (tasks 1–4):** Challenges, bots, property tests (run in Node, no DOM)
2. **Controller (tasks 5–6):** Play alone controller, integration test
3. **UI (tasks 7–24):** Sound module, components, main screen, i18n, CSS
4. **Polish (tasks 25–28):** URL flag, notices, smoke test, final checklist

## How to test

```bash
# Property tests (pure logic)
npx vitest run tests/game/R28.challenges.prop.test.ts
npx vitest run tests/game/bots.prop.test.ts

# Integration test (full game with modem in memory)
npx vitest run tests/app/R26.play-alone.test.ts

# Manual smoke test
npm run dev
# Navigate to Play alone, play through a full game
# Or use ?fast for rapid testing:
# http://localhost:5173?fast
```

## Success criteria

- [ ] All property tests green (300 runs each)
- [ ] Integration test R26 passes (full game, clue through modem, curse makes clue fail)
- [ ] Manual smoke test: Play alone → Role → Challenge → Clue → Talk → Vote → Reveal → End → Play again
- [ ] No console errors or warnings
- [ ] XP and badges save to localStorage
- [ ] Calm mode disables animations and jump-scare
- [ ] Low-power and no-WebGL notices show once
- [ ] `?fast` flag shortens timers for testing
- [ ] The game works under `/wail/` base path (all paths relative)

## Notes

- The design reference in `spikes/` is prototype code. Read for pacing, bot logic, and challenge flow, but write fresh production code.
- Keep the prototype's feel: silence before every Ghost message, quick-say buttons, bots that pressure quiet players, the cinematic reveal.
- Judges play this first on a laptop. The first 30 seconds decide if they keep playing.
- A first game should take about 5 minutes (2 rounds, 35 s talk, 10 s challenges, reveals). `?fast` mode lets a game finish in under 1 minute for testing.

## Open questions

None. All design decisions are in `design.md`.

## Files

```
src/
  game/
    bots.ts                   Bot suspicion logic (new)
    challenges.ts             Song, knocks, catch (extend stub)
  app/
    play-alone.ts             Game controller (new)
  ui/
    PlayAlone.tsx             Main game screen (replace placeholder)
    HoldToSee.tsx             Hold-to-reveal (new)
    ChallengeScreen.tsx       Song, knocks, catch UI (new)
    RevealScreen.tsx          Cinematic reveal (new)
    EndScreen.tsx             Winner, XP, badges (new)
    HushOverlay.tsx           Hush ritual (new)
    StepBar.tsx               Role, Clue, Talk, Vote (new)
    StatusLine.tsx            Short messages (new)
    CluePanel.tsx             Pinned clue (new)
    Chat.tsx                  Last 3–4 messages (new)
    Actions.tsx               Quick-say buttons (new)
    sound.ts                  Web Audio helpers (new)
    progress.ts               Load/save progress (new)
    i18n/en.ts, hi.ts         Add Play alone strings
tests/
  app/
    R26.play-alone.test.ts    Integration test (new)
  game/
    R28.challenges.prop.test.ts  Property tests (new)
    bots.prop.test.ts         Property tests (new)
```
