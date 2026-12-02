---
inclusion: always
---

# Structure

```
src/
  game/           Pure game rules: roles, clues, bots, challenges, messages, sessions (pure)
  app/            Controllers: broadcast, play-alone, multiplayer; no DOM (pure logic)
  ui/             Preact screens, components, theme, i18n
  ui/table/       Three.js 3D candlelit table scene
  pipeline/       Card serialize/parse, compress, lock/unlock (pure, unchanged)
  protocol/       Frames, chunking, reassembly, CRC-32, replay guard (pure, unchanged)
  modem/          Modem interface, GgwaveModem, PassthroughModem (unchanged)
  audio/          Mic AudioWorklet, playback, analyser (unchanged)
tests/            *.test.ts and *.prop.test.ts, mirrors src/
spikes/           Throwaway planning code and design prototypes, not product
docs/             Planning, field tests, Kiro write-up
```

## Layer rules (enforced)

- **`src/game/` and `src/app/` are pure:** no DOM, no Preact, no Web Audio, no IndexedDB imports. They must run in Node for testing.
- **`src/game/` never imports from `src/app/` or `src/ui/`.**
- **`src/app/` never imports from `src/ui/`.** It may import from `game/`, `pipeline/`, `protocol/`, `modem/`, and `audio/`.
- **`src/ui/` may import from any layer below it:** `app/`, `game/`, `pipeline/`, `protocol/`, `modem/`, `audio/`.
- **Layers only call downward:** `ui/` → `app/` → `game/` → `pipeline/`/`protocol/` → `modem/` → `audio/`.

## Module and file rules

- **One exported concept per file.** A file named `clues.ts` exports clue generation; `bots.ts` exports bot logic; `rules.ts` exports role assignment, banish, and winner check.
- **File names in kebab-case:** `play-alone.ts`, `ghost-voice.ts`, `hush-ritual.ts`.
- **Preact components in PascalCase:** `HowToPlay.tsx`, `ChallengeScreen.tsx`, `EndScreen.tsx`.
- **Frame constants live only in `src/protocol/constants.ts`.**
- **Property tests:** `tests/<area>/<REQ-ID>.<short-name>.prop.test.ts`. Each EARS requirement gets at least one property test named after its ID.

## What belongs where

### `src/game/` (pure rules, no side effects)

- `rules.ts`: `assignRoles`, `banish`, `winner` (the core state machine)
- `types.ts`: `GameState`, `Role`, `PlayerState`
- `clues.ts`: clue generation (5 clue types: human, one-of-2, next-to, one-of-3, same-side), always true for humans
- `bots.ts`: bot decision-making (what to say, who to vote for, reply logic)
- `challenges.ts`: song, knocks, catch challenge logic (each returns a boolean win/loss)
- `messages.ts`: game message types (join, roles, hush, clue, reveal, end) and serialization
- `session.ts`: the Ghost session and the player session for multiplayer (pure state machines)
- `progress.ts`: XP, level, badges (pure functions; storage is in `ui/`)

### `src/app/` (controllers, no DOM)

- `broadcast.ts`: the broadcast carousel (hush frame, then every frame for 3 cycles, a new salt per repeat)
- `play-alone.ts`: single-device game loop with bots, the Ghost's messages passed through the real modem in memory
- `multiplayer.ts`: Be the Ghost and Join (send and receive over sound)
- State management, event streams, challenge orchestration, talk timers

### `src/ui/` (Preact screens and components)

- `Title.tsx`: Play alone / Play with friends / How to play / settings (sound, calm mode, language)
- `HowToPlay.tsx`: 4 short slides, skippable
- `PlayWithFriends.tsx`: Be the Ghost / Join, candle circle as players join
- `Table.tsx`: main game HUD (step bar, status, chat, pinned clue, actions)
- `Challenge.tsx`: song / knocks / catch challenges with Ready → 3-2-1 → play
- `Reveal.tsx`: dim, heartbeat, HUMAN or POSSESSED, jump-scare on caught Possessed (calm mode off)
- `End.tsx`: winner, roles, XP bar, badges, Play again, teaser
- `Hush.tsx`: the Hush ritual overlay (R35)
- `HoldToSee.tsx`: hold-to-reveal for roles and clues
- `ErrorScreen.tsx`: Ghost-voiced errors (R33)
- `theme.css`: CSS custom properties, global styles
- `i18n/en.ts`, `i18n/hi.ts`: all user-facing strings, kept in sync by a Kiro hook

### `src/ui/table/` (three.js scene)

- `scene.ts`: the 3D candlelit séance table, hooded figures, ghost orb, name tags, vote arrows
- `effects.ts`: bloom, smoke, orb pulse, dust particles
- Design reference: `spikes/hush-scene.ts`

## Removed from Wail

- `src/store/`: removed (no IndexedDB for messages; progress saved in `localStorage` only)
- Old Wail screens: `Compose`, `Crypt`, `Altar`, `Séance` (renamed and rebuilt for HUSH)

## Naming conventions

- Screens: `*.tsx` (PascalCase)
- Utilities and helpers: `*-utils.ts`, `*-helpers.ts`
- Types only: `types.ts` (avoid `index.ts` with mixed exports)
