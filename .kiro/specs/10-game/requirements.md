---
spec: 10-game
title: Game rules engine
status: draft
owner: Kiro
---

# 10 · Game rules engine (requirements)

## Overview

The game rules engine (`src/game/`) is a pure TypeScript module that runs the HUSH game logic: role assignment, clue generation, challenges, events, player banishment, dawn rule, win detection, XP and badges. It has no DOM, no Web Audio, no IndexedDB—just deterministic game state and logic runnable in Node.

Randomness comes from an injected RNG so tests are deterministic and reproducible.

## Functional requirements (source: R28–R32 in docs/planning/12-hush-game-design.md v5)

### R22: Assign roles

**Input:** `playerCount` (4–8), `rng` (function)

**Function:** `assignRoles(playerCount, rng)`

**Output:** 
- On success: `{ ok: true; state: GameState }` where the state has every candle in the game.
- On error (player count not 4–8): `{ ok: false; error: 'bad-player-count' }`

**Rule:**
- For 4–5 players: exactly 1 Possessed.
- For 6–8 players: exactly 2 Possessed.
- Never return 0 Possessed players.
- All other players are Living. (Note: the UI shows "Human" via i18n, but types use 'Living'.)
- Role assignment is random (uses injected `rng`).
- Candle numbers are 0-based indices everywhere in this module; the UI shows candle + 1.
- **Seats form a ring:** candle i sits between i-1 and i+1 (wrapping).

### R28: Challenges

**Input:** `challengeType` ('song' | 'knocks' | 'catch'), `challengeData` (depends on type), `playerInput`

**Functions:** `checkSong()`, `checkKnocks()`, `checkCatch()` (details in design.md)

**Output:** `true` on success, `false` on failure

**Rule:**
- Each round, every player runs one challenge.
- Three types: song (memory), knocks (listening), catch (speed).
- Win → clear clue; lose → foggy clue.
- Challenges rotate so no two consecutive rounds have the same first challenge type.

### R29: Generate clues

**Input:** `state` (game state), `receiver` (candle index), `rng`

**Function:** `makeClues(state, receiver, rng)`

**Output:** `{ clear: Clue; foggy: Clue }` for one player

**Clue types (5 kinds):**
- Clear clues: `human(a)`, `one-of(a, b)`, `next-to(a)`
- Foggy clues: `one-of(a, b, c)`, `same-side(a, b)`

```typescript
type Clue = 
  | { kind: 'human'; a: number }
  | { kind: 'one-of'; ids: number[] }  // length 2 or 3
  | { kind: 'next-to'; a: number }
  | { kind: 'same-side'; a: number; b: number }
```

**Rules:**
- A clue never names the receiver or a banished player.
- **For Living receivers:** both clear and foggy clues are always true.
- **For Possessed receivers:** each clue is false with about 55% chance (measured in spikes/hush-clues.ts), and still believable.
- **"human" clues are rarer:** weight 0.35, as in spikes/hush-clues.ts (the reference implementation).
- **Pairs and triples are always in ascending order:** reuse the existing `oneOf(a, b)` helper that returns `a < b ? { a, b } : { b, a }`.
- Seats form a ring: "next-to" means the seats on either side, wrapping.

### R30: Dawn

**Input:** `state` (after a vote), `voteCount` (optional, number of votes that have happened)

**Functions:** `winner(state, voteCount?)`, `isDawn(state, voteCount)`

**Output:** 
- `winner`: `'living'`, `'possessed'`, or `null`
- `isDawn`: `boolean` (true if dawn has arrived)

**Rule (5 players; 1 Possessed):**
- **Living wins** (`'living'`): every Possessed player is banished.
- **Possessed wins** (`'possessed'`): the number of Possessed >= the number of Living, OR when the second vote ends and a Possessed is still in the game (dawn).
- **Game continues** (`null`): neither condition is met.
- **Dawn:** when `voteCount >= 2` and at least one Possessed is still in the game and `state.playerCount === 5`, `isDawn` returns `true` and `winner` returns `'possessed'`.
- **Backward compatibility:** calls with one argument (`winner(state)`) behave exactly as before (no dawn rule applied).
- **Pure function:** `winner` never mutates `state`; it returns a string or null based on the current state and vote count.
- **Other player counts (6–8, 2 Possessed):** need their own vote limit; simulate before shipping (out of scope for this spec version).

### R31: Random events

**Input:** `round` (1-based), `previousEvent` (the event from the last round, or null), `rng`

**Function:** `pickEvent(round, previousEvent, rng)`

**Output:** One of `'blackout'`, `'truth'`, `'double'`, `'silence'`, or `null`

**Rule:**
- **None in round 1.**
- **At most one event per round** (may be null).
- **Never the same event twice in a row.**
- Events:
  - `'blackout'`: one player gets no clue.
  - `'truth'`: the Ghost tells everyone one Human.
  - `'double'`: win the challenge, get two clear clues.
  - `'silence'`: 10 seconds, nobody speaks, watch faces (UI-only rule; the event is returned, not enforced).

### R32: XP and badges

**Input:** `result` (game outcome with win/loss, challenges won, votes correct)

**Functions:** 
- `scoreGame(result)` returns XP gained
- `levelFor(xp)` returns the current level for a total XP amount

**Output:** XP number, level number

**XP formula:**
- 50 for playing a game
- +120 for winning
- +40 per challenge won
- +60 per correct vote

**Level formula:**
- 300 XP per level (level 1 = 0–299 XP, level 2 = 300–599 XP, etc.)

**Badges (rule written, storage is in ui/):**
- **First win:** win once.
- **Sharp eye:** vote correctly 5 times in a row.
- **Master liar:** win as Possessed 3 times.
- **Perfect memory:** win the song challenge 10 times.
- **Ghost friend:** play 20 games.

## Property-based requirements

| ID | Property | Test file |
| --- | --- | --- |
| G1 | For every player count 4–8: exactly the right number of Possessed, never 0, all roles valid, same seed produces same shuffle | `tests/game/R22.roles.prop.test.ts` (unchanged) |
| G2 | For any game state: every clue given to a Living player is true; clues have correct Clue structure and never mention receiving or banished candles | `tests/game/R23.true-clues.prop.test.ts` (unchanged) |
| G4 | For any sequence of valid banishments: the game ends within playerCount steps, and the winner matches the rules | `tests/game/R25.game-ends.prop.test.ts` (unchanged) |
| R29 | Clue rules: never names receiver or banished player; Living receivers always get true clear and foggy clues; pairs and triples ascending | `tests/game/R29.clue-rules.prop.test.ts` (new, numRuns 300) |
| R30 | Dawn rule: with 5 players, after the second vote with a Possessed still in, winner(state, 2) returns 'possessed' and isDawn(state, 2) returns true | `tests/game/R30.dawn.prop.test.ts` (new, numRuns 300) |
| R31 | Events: none in round 1, at most one per round, never the same as previous | `tests/game/R31.events.prop.test.ts` (new, numRuns 300) |
| R32 | XP and levels: formula exact; level never goes down as XP grows | `tests/game/R32.xp.prop.test.ts` (new, numRuns 300) |

Property tests run with `numRuns: 300` or more to ensure high coverage.

## Constraints

- **Pure module:** no imports from DOM, Web Audio, IndexedDB, or Web Crypto. Must run in Node.
- **Deterministic with injected RNG:** the `rng` function is `() => number` (returns 0–1 like `Math.random()`). Same seed = same game.
- **Immutable state:** all functions return new state objects; never mutate inputs.
- **Error handling:** validation errors (bad player count, unknown candle, already banished) return `{ ok: false, error: string }`. Never throw for bad input.
- **Candle indexing:** candle numbers are 0-based indices everywhere in this module; the UI shows candle + 1.
- **TypeScript strict mode:** no `any` without explanation.

## Out of scope

- Key exchange and encryption (spec 03).
- UI rendering (spec 08).
- Audio modem and codec (specs 01, 02).
- Late-joiner broadcasts (spec 05).
- Multiplayer controllers (spec 11).
- The Curse (R36): implemented in `src/app/` and `src/ui/`, not in pure game rules.
