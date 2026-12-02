---
spec: 10-game
title: Game rules engine
status: draft
owner: Kiro
---

# 10 · Game rules engine (tasks)

## Overview

Tasks are small, independent, and each produces one file or one test. Complete them in order. Each builds on the previous layer.

Tasks 1–8 were completed in the first version (Séance, with Living/Possessed roles and 2 clue types). Tasks 9+ extend the engine for HUSH (Human/Possessed roles, 5 clue types, dawn, events, XP, badges).

## Layer 1: Types (completed)

- [x] 1. Create `src/game/types.ts` with types
  - Export `type Role = 'Living' | 'Possessed'`
  - Export `type Clue = { kind: 'not-possessed'; candle: number } | { kind: 'one-of-possessed'; a: number; b: number }`
  - Export `type RNG = () => number`
  - Export `type GameState = { readonly roles: readonly Role[]; readonly banished: ReadonlySet<number>; readonly playerCount: number }`
  - Export `type GameError = { ok: false; error: string }`
  - Export `type RoleResult = { ok: true; state: GameState } | GameError`
  - Export `type OmenResult = ReadonlyMap<number, Clue>`
  - Export `type BanishResult = { ok: true; role: Role; state: GameState } | GameError`
  - Add JSDoc comments for each type explaining purpose and constraints.
  - _Requirements: TypeScript strict mode, no dependencies._

## Layer 2: Core logic (completed)

- [x] 2. Implement `assignRoles(playerCount, rng)` in `src/game/rules.ts`
  - Validate `playerCount` is 4–8; return `{ ok: false, error: 'bad-player-count' }` if not.
  - Determine Possessed count: 1 for 4–5, 2 for 6–8.
  - Create role array and shuffle with Fisher-Yates using `rng`.
  - Return `{ ok: true, state: { roles, banished: new Set(), playerCount } }`.
  - JSDoc with examples.
  - _Requirements: Pure, immutable, deterministic with injected RNG._

- [x] 3. Implement `makeOmen(state, rng)` in `src/game/rules.ts`
  - For each living candle (not banished), generate one clue.
  - **Living players:** clue is always true.
    - `'not-possessed'` names a Living candle still in the game.
    - `'one-of-possessed'` has at least one Possessed candle still in the game.
  - **Possessed players:** clue may be false (use `rng` to decide).
    - A false `'not-possessed'` clue names a Possessed candle (protects a partner).
  - Never name the receiving candle or any banished candle.
  - In `'one-of-possessed'`, `a` and `b` are always different.
  - Return `ReadonlyMap<number, Clue>` mapping candle index to clue.
  - JSDoc with examples.
  - _Requirements: Pure, immutable, deterministic with injected RNG._

- [x] 4. Implement `banish(state, candle)` in `src/game/rules.ts`
  - Validate `candle` is a valid index (0 to playerCount-1).
  - Check if already banished; return `{ ok: false, error: 'already-banished' }` if so.
  - Return `{ ok: false, error: 'unknown-candle' }` for out-of-range candle.
  - Create new GameState with updated `banished` set.
  - Return `{ ok: true, role: ..., state: ... }` on success.
  - JSDoc with examples.
  - _Requirements: Pure, immutable, no mutations, never throw for bad input._

- [x] 5. Implement `winner(state)` in `src/game/rules.ts`
  - Count living Possessed and living Living players.
  - Return `'living'` if no Possessed remain.
  - Return `'possessed'` if Possessed >= Living (>= covers the equal case).
  - Return `null` otherwise.
  - JSDoc with examples.
  - _Requirements: Pure, deterministic._

## Layer 3: Property tests (completed)

- [x] 6. Create `tests/game/R22.roles.prop.test.ts` (test assignRoles)
  - Use `fc.integer({ min: 4, max: 8 })` to generate player counts.
  - Use seeded RNG (write a small seeded generator like mulberry32 inside the test file).
  - Property 1: For each count in 4–8, exactly the right number of Possessed appear.
    - Verify role array length equals playerCount.
    - Verify count of `'Possessed'` is 1 for 4–5, 2 for 6–8.
  - Property 2: Never 0 Possessed; at least one `'Possessed'` in every result.
  - Property 3: All roles are valid; every element is `'Living'` or `'Possessed'`.
  - Property 4: Deterministic; same seed produces same roles twice.
  - _Requirements: Vitest + fast-check, inject deterministic RNG._
  - _numRuns: 200_
  - Run with: `fc.assert(fc.property(...), { numRuns: 200 })`

- [x] 7. Create `tests/game/R23.true-clues.prop.test.ts` (test makeOmen)
  - Generate a GameState with known roles and no banished using generators.
  - Call `makeOmen(state, rng)` with deterministic RNG.
  - Property 1: Every clue to a Living player is true.
    - If clue is `{ kind: 'not-possessed'; candle: X }`, then `state.roles[X]` must be `'Living'`.
    - If clue is `{ kind: 'one-of-possessed'; a: X; b: Y }`, then at least one of `state.roles[X]` or `state.roles[Y]` must be `'Possessed'`.
  - Property 2: Clues have correct structure.
    - Every clue is exactly one of the two Clue shapes; no other shapes.
  - Property 3: Clues never name the receiving candle.
    - For each candle and its clue, the clue does not reference that candle index.
  - Property 4: Clues never mention banished candles.
    - Any candle mentioned in a clue must not be in `state.banished`.
  - _Requirements: Vitest + fast-check, inject deterministic RNG, structural checks on Clue object._
  - _numRuns: 200_
  - Run with: `fc.assert(fc.property(...), { numRuns: 200 })`

- [x] 8. Create `tests/game/R25.game-ends.prop.test.ts` (test winner and game flow)
  - Generate a GameState with known roles using generators.
  - Simulate banishing players in a random order (use `rng` to pick which live candles to banish).
  - Property 1: Any sequence of valid banishments reaches a winner within playerCount steps.
    - After each banishment, check `winner(state)`.
    - Verify that `winner(state)` eventually returns `'living'` or `'possessed'` (not null) within playerCount steps.
  - Property 2: Winner matches the rules.
    - If all Possessed are banished, `winner` returns `'living'`.
    - If Possessed count >= Living count, `winner` returns `'possessed'`.
    - Otherwise, `winner` returns `null`.
  - Property 3: Final state matches the returned winner.
    - If `'living'` was returned, all Possessed must be banished.
    - If `'possessed'` was returned, Possessed must be >= Living.
  - _Requirements: Vitest + fast-check, inject deterministic RNG, simulate realistic game play._
  - _numRuns: 200_
  - Run with: `fc.assert(fc.property(...), { numRuns: 200 })`

## Layer 4: HUSH extensions

### 9. Update types for HUSH

- [ ] Update `src/game/types.ts` for HUSH (R29, R30, R31, R32):
  - Keep `type Role = 'Living' | 'Possessed'` unchanged (UI shows "Human" via i18n).
  - Extend `Clue` type with 5 kinds:
    ```typescript
    type Clue = 
      | { kind: 'human'; a: number }
      | { kind: 'one-of'; ids: number[] }  // length 2 or 3
      | { kind: 'next-to'; a: number }
      | { kind: 'same-side'; a: number; b: number }
    ```
  - Add types for challenges, events, XP:
    ```typescript
    type ChallengeType = 'song' | 'knocks' | 'catch'
    type Event = 'blackout' | 'truth' | 'double' | 'silence'
    type GameResult = {
      won: boolean;
      challengesWon: number;
      votesCorrect: number;
    }
    type PlayerStats = {
      gamesPlayed: number;
      gamesWon: number;
      gamesWonAsPossessed: number;
      songChallengesWon: number;
      consecutiveCorrectVotes: number;
    }
    type Badge = 'first-win' | 'sharp-eye' | 'master-liar' | 'perfect-memory' | 'ghost-friend'
    ```
  - Update JSDoc for all changed types.
  - _Requirements: TypeScript strict mode, backward-compatible exports for existing tests (keep 'Living' | 'Possessed')._

### 10. Update rules.ts for dawn

- [ ] Update `src/game/rules.ts` (R30):
  - Keep `'Living'` and `'Possessed'` unchanged.
  - Extend `winner(state, voteCount?)` to accept optional `voteCount` parameter.
  - Implement dawn rule: with 5 players and `voteCount >= 2` and a Possessed still in, return `'possessed'`.
  - Calls with one argument behave exactly as before (no dawn rule applied).
  - Add separate pure function `isDawn(state, voteCount): boolean` that returns true when dawn has arrived.
  - **winner stays pure:** never mutate `state`, return values only.
  - Update JSDoc with dawn rule and backward compatibility note.
  - _Requirements: Keep all existing tests R22, R23, R25 passing unchanged; pure functions only._

### 11. Create clues.ts with HUSH clue engine

- [ ] Create `src/game/clues.ts` (R29):
  - Export helper `oneOf(a, b)` that returns IDs in ascending order.
  - Export `makeClues(state, receiver, rng)` that returns `{ clear: Clue; foggy: Clue }`.
  - Build the world: seats form a ring, so neighbor of i is `(i + 1) % n` and `(i - 1 + n) % n`.
  - Generate candidates: all possible clues that never name the receiver or any banished player.
  - Split candidates into clear shapes (human, one-of-2, next-to) and foggy shapes (one-of-3, same-side).
  - For Living receiver: pick one clear clue and one foggy clue, both true.
  - For Possessed receiver: for each clue, with 55% chance return a false one (still believable), otherwise a true one.
  - Use weighted random picker: "human" weight 0.35, all others weight 1.0.
  - Reference implementation: `spikes/hush-clues.ts` (read it, do not import it).
  - Helper `isTrue(clue, state)` to check if a clue is factually true.
  - JSDoc with examples and rules.
  - _Requirements: Pure, immutable, deterministic with injected RNG, no imports from outside src/game/._

### 12. Create events.ts

- [ ] Create `src/game/events.ts` (R31):
  - Export `type Event = 'blackout' | 'truth' | 'double' | 'silence'`.
  - Export `pickEvent(round, previousEvent, rng)` that returns `Event | null`.
  - If `round === 1`, return `null`.
  - Build a list of possible events, remove `previousEvent` from it.
  - With `rng`, decide whether to return an event or `null` (at most one per round, e.g., 60% chance of an event).
  - If returning an event, pick one randomly from the filtered list.
  - JSDoc with examples.
  - _Requirements: Pure, deterministic with injected RNG._

### 13. Create progress.ts

- [ ] Create `src/game/progress.ts` (R32):
  - Export `scoreGame(result)` that returns XP number.
    - 50 for playing, +120 for winning, +40 per challenge won, +60 per correct vote.
  - Export `levelFor(xp)` that returns level number.
    - 300 XP per level: `Math.floor(xp / 300) + 1`.
  - Export badge checkers (each returns boolean):
    - `checkFirstWin(stats)`: `stats.gamesWon >= 1`
    - `checkSharpEye(stats)`: `stats.consecutiveCorrectVotes >= 5`
    - `checkMasterLiar(stats)`: `stats.gamesWonAsPossessed >= 3`
    - `checkPerfectMemory(stats)`: `stats.songChallengesWon >= 10`
    - `checkGhostFriend(stats)`: `stats.gamesPlayed >= 20`
  - JSDoc with examples.
  - _Requirements: Pure, no side effects, storage is in `ui/`._

### 14. Create challenges.ts (stub)

- [ ] Create `src/game/challenges.ts` (stub for now, full logic later):
  - Export `type ChallengeType = 'song' | 'knocks' | 'catch'`.
  - Export `checkSong(pattern, input)` that returns boolean (stub: always `true` for now).
  - Export `checkKnocks(count, input)` that returns boolean (stub: always `true` for now).
  - Export `checkCatch(timing, input)` that returns boolean (stub: always `true` for now).
  - JSDoc stating these are stubs.
  - _Requirements: Pure, no imports from outside src/game/._
  - _Note: Full challenge logic will be implemented when designing the UI._

## Layer 5: Property tests for HUSH

### 15. Create R29.clue-rules.prop.test.ts

- [ ] Create `tests/game/R29.clue-rules.prop.test.ts`:
  - Generate a GameState with known roles and banished players using fast-check arbitraries.
  - For each receiver, call `makeClues(state, receiver, rng)` with deterministic RNG.
  - Property 1: Never names the receiver.
    - For each clue (clear and foggy), check that the clue does not reference the receiver's candle index.
  - Property 2: Never names a banished player.
    - Any candle mentioned in a clue must not be in `state.banished`.
  - Property 3: Living receivers always get true clear and foggy clues.
    - If `state.roles[receiver] === 'Living'`, then both clues must be factually true (use `isTrue` helper from clues.ts).
  - Property 4: Pairs and triples are in ascending order.
    - For `'one-of'` clues, check `ids[0] < ids[1]` (and `ids[1] < ids[2]` for triples).
    - For `'same-side'` clues, check `a < b`.
  - _Requirements: Vitest + fast-check, inject deterministic RNG, structural checks on Clue object._
  - _numRuns: 300_
  - Run with: `fc.assert(fc.property(...), { numRuns: 300 })`

### 16. Create R30.dawn.prop.test.ts

- [ ] Create `tests/game/R30.dawn.prop.test.ts`:
  - Generate game scenarios with 5 players using fast-check arbitraries.
  - Simulate banishing players and check `winner(state, voteCount)` after each vote.
  - Property 1: With 5 players, after the second vote with a Possessed still in, winner returns `'possessed'`.
  - Property 2: When dawn happens, `isDawn(state, 2)` returns `true`.
  - Property 3: Dawn does not happen before the second vote, or if no Possessed remain.
  - Property 4: Calls with one argument (`winner(state)`) behave exactly as before (no dawn rule applied).
  - Property 5: Dawn does not happen with 6–8 players (different rule; out of scope for now, so just verify winner is null or follows the >= rule).
  - _Requirements: Vitest + fast-check, inject deterministic RNG, simulate realistic game play._
  - _numRuns: 300_
  - Run with: `fc.assert(fc.property(...), { numRuns: 300 })`

### 17. Create R31.events.prop.test.ts

- [ ] Create `tests/game/R31.events.prop.test.ts`:
  - Use fast-check to generate round numbers (1 to 10) and previous events.
  - Call `pickEvent(round, previousEvent, rng)` with deterministic RNG.
  - Property 1: None in round 1 (always returns `null` when `round === 1`).
  - Property 2: At most one per round (always returns `Event | null`, never an array).
  - Property 3: Never the same as previous (if `previousEvent` is not null, the returned event must be different or null).
  - Property 4: All returned events are valid (`'blackout'`, `'truth'`, `'double'`, `'silence'`, or `null`).
  - _Requirements: Vitest + fast-check, inject deterministic RNG._
  - _numRuns: 300_
  - Run with: `fc.assert(fc.property(...), { numRuns: 300 })`

### 18. Create R32.xp.prop.test.ts

- [ ] Create `tests/game/R32.xp.prop.test.ts`:
  - Use fast-check to generate `GameResult` objects (won, challengesWon, votesCorrect).
  - Call `scoreGame(result)` and verify the formula is exact:
    - `50 + (won ? 120 : 0) + 40 * challengesWon + 60 * votesCorrect`
  - Use fast-check to generate XP values (0 to 10,000) and call `levelFor(xp)`.
  - Property 1: Formula is exact (for a known result, the XP matches the formula).
  - Property 2: Level never goes down as XP grows (for XP1 < XP2, `levelFor(XP1) <= levelFor(XP2)`).
  - Property 3: Level boundaries are correct (e.g., 299 XP = level 1, 300 XP = level 2, 599 XP = level 2, 600 XP = level 3).
  - _Requirements: Vitest + fast-check, pure functions._
  - _numRuns: 300_
  - Run with: `fc.assert(fc.property(...), { numRuns: 300 })`

## Notes

- Tasks 1–8 are completed and working (Séance version with 'Living' | 'Possessed').
- Tasks 9–18 extend the engine for HUSH.
- **Role type stays 'Living' | 'Possessed':** existing tests R22, R23, R25 continue to pass unchanged; the UI shows "Human" via i18n.
- **winner stays pure:** never mutates state, takes optional voteCount parameter, calls with one argument behave as before.
- Each task produces one file or updates one file, and is independently testable.
- Property tests use fast-check with `numRuns: 300` for HUSH (higher than the original 200 for more coverage).
- Use seeded RNG generators inside test files (e.g., mulberry32); there is no shared seededRandom helper.
- Reference implementation for clues: `spikes/hush-clues.ts` (read it, do not import it into product code).
