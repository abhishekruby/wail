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

- [x] Update `src/game/types.ts` for HUSH (R29, R30, R31, R32):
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

- [x] Update `src/game/rules.ts` (R30):
  - Keep `'Living'` and `'Possessed'` unchanged.
  - Extend `winner(state, voteCount?)` to accept optional `voteCount` parameter.
  - Implement dawn rule: with 5 players and `voteCount >= 2` and a Possessed still in, return `'possessed'`.
  - Calls with one argument behave exactly as before (no dawn rule applied).
  - Add separate pure function `isDawn(state, voteCount): boolean` that returns true when dawn has arrived.
  - **winner stays pure:** never mutate `state`, return values only.
  - Update JSDoc with dawn rule and backward compatibility note.
  - _Requirements: Keep all existing tests R22, R23, R25 passing unchanged; pure functions only._

### 11. Create clues.ts with HUSH clue engine

- [x] Create `src/game/clues.ts` (R29):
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

- [x] Create `src/game/events.ts` (R31):
  - Export `type Event = 'blackout' | 'truth' | 'double' | 'silence'`.
  - Export `pickEvent(round, previousEvent, rng)` that returns `Event | null`.
  - If `round === 1`, return `null`.
  - Build a list of possible events, remove `previousEvent` from it.
  - With `rng`, decide whether to return an event or `null` (at most one per round, e.g., 60% chance of an event).
  - If returning an event, pick one randomly from the filtered list.
  - JSDoc with examples.
  - _Requirements: Pure, deterministic with injected RNG._

### 13. Create progress.ts

- [x] Create `src/game/progress.ts` (R32):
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

- [x] Create `src/game/challenges.ts` (stub for now, full logic later):
  - Export `type ChallengeType = 'song' | 'knocks' | 'catch'`.
  - Export `checkSong(pattern, input)` that returns boolean (stub: always `true` for now).
  - Export `checkKnocks(count, input)` that returns boolean (stub: always `true` for now).
  - Export `checkCatch(timing, input)` that returns boolean (stub: always `true` for now).
  - JSDoc stating these are stubs.
  - _Requirements: Pure, no imports from outside src/game/._
  - _Note: Full challenge logic will be implemented when designing the UI._

## Layer 5: Property tests for HUSH

### 15. Create R29.clue-rules.prop.test.ts

- [x] Create `tests/game/R29.clue-rules.prop.test.ts`:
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

- [x] Create `tests/game/R30.dawn.prop.test.ts`:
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

- [x] Create `tests/game/R31.events.prop.test.ts`:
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

- [x] Create `tests/game/R32.xp.prop.test.ts`:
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


---

## Layer 6: Multiplayer messages and sessions (v2, Dec 2)

### 19. Update types for multiplayer (src/game/types.ts, R20–R25)

- [x] Update `src/game/types.ts` for multiplayer messages (R20–R25, R35):
  - Add message type constants (MESSAGE_TYPE_JOIN through MESSAGE_TYPE_END).
  - Add Event type: `'blackout' | 'truth' | 'double' | 'silence'`.
  - Add NextPhase type: `'roles' | 'clue' | 'reveal' | 'end'`.
  - Add decoded message types: JoinMessage, RolesMessage, HushMessage, ClueMessage, RevealMessage, EndMessage.
  - Add DecodeResult<T> and EncodeResult types.
  - Add JSDoc comments: HushMessage is THE hush (R35) the Ghost sends before every other message; spec 05-broadcast will send this encoded message.
  - _Requirements: TypeScript strict mode, backward-compatible exports for existing tests (keep 'Living' | 'Possessed')._

### 20. Implement message encoding (src/game/messages.ts, R20–R25)

- [x] Create `src/game/messages.ts`:
  - Import types from `src/game/types.ts`.
  - Implement `encodeJoin(publicKey: Uint8Array): Uint8Array`.
  - Implement `encodeRoles(gameId: Uint8Array, players: Array<{ fingerprint: Uint8Array; sealedRole: Uint8Array }>): Uint8Array`.
  - Implement `encodeHush(round: number, next: NextPhase): Uint8Array`.
  - Implement `encodeClue(round: number, event: Event | null, players: Array<{ fingerprint: Uint8Array; sealedClues: Uint8Array }>): Uint8Array`.
  - Implement `encodeReveal(candle: number, role: Role): Uint8Array`.
  - Implement `encodeEnd(winner: 'living' | 'possessed', roles: Role[], isDawn: boolean): Uint8Array`.
  - Use `Uint8Array` for all buffers.
  - Write type byte first, then fields in fixed offsets or as length-prefixed arrays.
  - For variable-length arrays (players in roles/clue), write count byte first, then each entry with its own length prefix if needed.
  - Never throw; return bytes.
  - JSDoc with examples.
  - _Requirements: Pure, immutable, deterministic._

### 21. Implement message decoding (src/game/messages.ts, R20–R25)

- [x] Update `src/game/messages.ts`:
  - Implement `decodeJoin(bytes: Uint8Array): DecodeResult<JoinMessage>`.
  - Implement `decodeRoles(bytes: Uint8Array): DecodeResult<RolesMessage>`.
  - Implement `decodeHush(bytes: Uint8Array): DecodeResult<HushMessage>`.
  - Implement `decodeClue(bytes: Uint8Array): DecodeResult<ClueMessage>`.
  - Implement `decodeReveal(bytes: Uint8Array): DecodeResult<RevealMessage>`.
  - Implement `decodeEnd(bytes: Uint8Array): DecodeResult<EndMessage>`.
  - Check `bytes.length` before reading.
  - Check type byte matches expected type.
  - Parse length-prefixed arrays carefully (read count, then read each entry).
  - If any field is out of bounds, return `{ ok: false, error: 'malformed' }`.
  - Never throw; return `{ ok: false, error: string }` on any error.
  - JSDoc with examples.
  - _Requirements: Pure, never throws, all errors are values._

### 22. Property test: message round-trip (tests/game/M1.message-round-trip.prop.test.ts, M1)

- [x] Create `tests/game/M1.message-round-trip.prop.test.ts`:
  - Import `encode*` and `decode*` from `src/game/messages.ts`.
  - Import fast-check arbitraries: `fc.uint8Array`, `fc.integer`, `fc.oneof`, `fc.constant`.
  - Write one property test per message type (6 tests total):
    - `join`: generate random 65-byte public key, encode, decode, check equality.
    - `roles`: generate random gameId, player count 4–8, random sealed boxes, encode, decode, check equality.
    - `hush`: generate random round and next phase, encode, decode, check equality.
    - `clue`: generate random round, event, player count 4–8, random sealed boxes, encode, decode, check equality.
    - `reveal`: generate random candle and role, encode, decode, check equality.
    - `end`: generate random winner, roles array (4–8), isDawn, encode, decode, check equality.
  - Run with `fc.asyncProperty` and `{ numRuns: 50 }`.
  - _Requirements: Vitest + fast-check, inject deterministic RNG, structural checks on decoded data._

### 23. Implement GhostSession (src/game/session.ts, R20–R25)

- [x] Create `src/game/session.ts`:
  - Import types from `src/game/types.ts`, `src/game/rules.ts`, `src/game/clues.ts`.
  - Import keyx functions from `src/pipeline/keyx.ts` exactly as spec 03 defines: `createKeyPair`, `exportPublicKey`, `importPublicKey`, `fingerprint`, `deriveSharedKey(myPrivate, theirPublic, gameId)`, `seal(key, iv, plaintext)`, `open(key, iv, sealed)`, `ivFor(type, round, candle)`.
  - Implement `GhostSession` class with async constructor (generates gameId and key pair):
    - Constructor: takes `rng: RNG`, generates gameId (4 random bytes), generates Ghost key pair with `createKeyPair`, initializes empty joins map.
    - `addJoin(joinPayload: Uint8Array): Promise<{ ok: true; candle: number } | { ok: false; error: 'full' | 'duplicate' | 'malformed' }>`: decode join, check fingerprint not seen, check not full (max 8), add to map, derive shared key with `deriveSharedKey`, return candle index.
    - `buildRoles(): Promise<Uint8Array>`: call `assignRoles`, seal each role per-player using `seal` and `ivFor`, encode with `encodeRoles`, return payload.
    - `buildHush(round: number, next: NextPhase): Uint8Array`: encode with `encodeHush`, return payload. JSDoc: "This is THE hush (R35) the Ghost sends before every other message; spec 05-broadcast will send this encoded message."
    - `buildClue(round: number, event: Event | null, challengeResults: Map<number, boolean>): Promise<Uint8Array>`: for each alive player, call `makeClues`, build JSON array [clear, foggy] or [clear] or [foggy] based on challenge result and event (double, blackout), seal per-player, encode with `encodeClue`, return payload.
    - `buildReveal(candle: number): Uint8Array`: encode with `encodeReveal`, return payload.
    - `buildEnd(winner: 'living' | 'possessed', isDawn: boolean): Uint8Array`: encode with `encodeEnd`, return payload.
  - Store state: `roles`, `state: GameState`, `voteCount`, `round`.
  - Store shared keys in a `Map<string, CryptoKey>` keyed by fingerprint hex string.
  - For Possessed players in `buildRoles`, include the other Possessed candle if there are 2 Possessed.
  - JSDoc with examples.
  - _Requirements: Pure logic, stateful class, async constructor, all crypto via src/pipeline/keyx.ts._

### 24. Implement PlayerSession (src/game/session.ts, R20–R25, R36)

- [x] Update `src/game/session.ts`:
  - Implement `PlayerSession` class with:
    - `makeJoin(): Promise<{ publicKey: Uint8Array; joinPayload: Uint8Array }>`: generate key pair using `createKeyPair`, export public key with `exportPublicKey`, encode with `encodeJoin`, return public key and payload.
    - `readRoles(rolesPayload: Uint8Array, ghostPublicKey: Uint8Array): Promise<{ ok: true; role: Role; candle: number; otherPossessed?: number } | { ok: false; error: string }>`: decode roles, find own box by fingerprint with `fingerprint`, derive shared key with `deriveSharedKey`, unseal with `open` and `ivFor`, parse role (0 = Living, 1 = Possessed), store role and candle, return result.
    - `readClue(cluePayload: Uint8Array, challengeWon: boolean, round: number): Promise<{ ok: true; clue: Clue | null } | { ok: false; error: string }>`: decode clue, find own box by fingerprint, unseal, parse JSON array [clear, foggy] or [clear] or [foggy], pick clear if challengeWon else foggy, store clue for round, update `lastMessageRound`, return result.
    - `checkCursed(round: number): boolean`: if `lastMessageRound > round` and no clue was stored for `round`, mark round as cursed and return true; else return false.
  - Store state: `keyPair`, `sharedKey`, `candle`, `role`, `otherPossessed`, `cluesByRound: Map<number, Clue | null>`, `cursedRounds: Set<number>`, `lastMessageRound`.
  - `readClue` updates `lastMessageRound` every time it is called (even if the box is not found).
  - `checkCursed` is called by the UI or controller to check if a round was cursed; it marks the round internally so the check is idempotent.
  - JSDoc with examples.
  - _Requirements: Pure logic, stateful class, all crypto via src/pipeline/keyx.ts, curse detection (R36)._

### 25. Property test: player isolation (tests/game/M2.player-isolation.prop.test.ts, M2)

- [x] Create `tests/game/M2.player-isolation.prop.test.ts`:
  - Import `GhostSession`, `PlayerSession` from `src/game/session.ts`.
  - Import keyx functions from `src/pipeline/keyx.ts`.
  - Write a property test:
    - Generate 4–8 key pairs with `createKeyPair`.
    - Create a Ghost session, add all joins with `addJoin`.
    - Build roles message with `buildRoles`.
    - For each player:
      - Create a PlayerSession.
      - Call `readRoles(rolesPayload, ghostPublicKey)`.
      - Check that the result is `{ ok: true }` and the candle matches the player's index.
  - Run with `fc.asyncProperty` and `{ numRuns: 50 }`.
  - _Requirements: Vitest + fast-check, inject deterministic RNG, structural checks on decoded data._

### 26. Property test: tamper detection (tests/game/M3.tamper-detection.prop.test.ts, M3)

- [x] Create `tests/game/M3.tamper-detection.prop.test.ts`:
  - Import `GhostSession`, keyx functions, `decodeRoles`, `open`, `ivFor`.
  - Write a property test:
    - Generate a key pair and a Ghost session.
    - Add the join, build roles message.
    - Decode the roles message, extract the first player's sealed box.
    - Generate a random bit position (0 to `sealedBox.length * 8 - 1`).
    - Flip that bit in a copy of the sealed box.
    - Try to unseal the tampered box with the correct shared key and IV.
    - Check that the result is `{ ok: false }`.
  - Run with `fc.asyncProperty` and `{ numRuns: 50 }`.
  - _Requirements: Vitest + fast-check, inject deterministic RNG._

### 27. Property test: curse detection (tests/game/M4.curse-detection.prop.test.ts, M4)

- [x] Create `tests/game/M4.curse-detection.prop.test.ts`:
  - Import `PlayerSession`, `GhostSession`, message encoders/decoders.
  - Write a property test:
    - Generate a player session and a ghost session.
    - Simulate roles message (player reads it).
    - Simulate clues for rounds 1, 2, 3, but skip round 2 (do not call `readClue` for round 2).
    - Simulate receiving a clue message for round 3 (this sets `lastMessageRound = 3`).
    - Call `checkCursed(2)` on the player session.
    - Check that it returns `true` (round 2 was cursed).
    - Check that `checkCursed(1)` and `checkCursed(3)` return `false` (not cursed).
  - Run with `fc.asyncProperty` and `{ numRuns: 50 }`.
  - _Requirements: Vitest + fast-check, inject deterministic RNG, curse detection (R36)._

### 28. Unit test: frame size validation (tests/game/messages.test.ts)

- [x] Create `tests/game/messages.test.ts`:
  - Import `encodeClue`, `encodeRoles`, `encodeJoin`, `encodeHush`, `encodeReveal`, `encodeEnd` from `src/game/messages.ts`.
  - Write unit tests:
    - Generate a clue message for 8 players with realistic sealed boxes (4 B fingerprint + 36 B sealed clues each).
    - Encode it with `encodeClue`.
    - Check that `encoded.length <= 360` (3 frames × 120 bytes usable per frame).
    - Check that join fits in 1 frame (66 B ≤ 120 B).
    - Check that roles for 8 players fits in 2 frames (190 B ≤ 240 B).
    - Check that hush, reveal, end all fit in 1 frame (3–11 B ≤ 120 B).
  - _Requirements: Vitest, unit tests, frame limits from `.kiro/steering/protocol.md`._

### 29. Update existing tests (if needed)

- [x] Run existing tests: `npx vitest run tests/game`.
  - If any test fails due to type changes, update it.
  - If any test is missing (R29, R30, R31, R32), create it per the requirements doc.
  - _Requirements: G1, G2, G4, R29, R30, R31, R32._

### 30. Integration: update play-alone controller (src/app/play-alone.ts, optional)

- [x] **Skipped: not needed** — Play alone does not need sealed messages; it uses the game rules directly in memory.

### 31. Verify keyx API exists (src/pipeline/keyx.ts)

- [x] Before starting tasks 23–27, verify that `src/pipeline/keyx.ts` exists and exports:
  - `createKeyPair(): Promise<{ publicKey: CryptoKey; privateKey: CryptoKey }>`
  - `exportPublicKey(keyPair: { publicKey: CryptoKey }): Promise<Uint8Array>`
  - `importPublicKey(bytes: Uint8Array): Promise<{ ok: true; publicKey: CryptoKey } | { ok: false; error: 'bad-public-key' }>`
  - `fingerprint(publicKeyBytes: Uint8Array): Promise<Uint8Array>`
  - `deriveSharedKey(myPrivate: CryptoKey, theirPublic: Uint8Array, gameId: Uint8Array): Promise<CryptoKey>`
  - `seal(key: CryptoKey, iv: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array>`
  - `open(key: CryptoKey, iv: Uint8Array, sealed: Uint8Array): Promise<{ ok: true; plaintext: Uint8Array } | { ok: false; error: string }>`
  - `ivFor(messageType: number, round: number, candle: number): Uint8Array`
  - If `src/pipeline/keyx.ts` does not exist, stop and report: "keyx API not found; implement spec 03 first."
  - _Requirements: Spec 03 crypto extended._


### 32. Fix multiplayer clue logic (done)

- [x] Fix `GhostSession.buildClue(round, event)` to remove `challengeResults` parameter.
  - For each alive player, the sealed box holds JSON `{ clear: HushClue[], foggy: HushClue[] }`.
  - Normally: one clear clue, one foggy clue.
  - On 'double': two different clear clues (call makeClues twice), one foggy clue.
  - For the blackout target (one random alive player chosen with session rng): both arrays empty.
  - _Requirements: Pure logic, deterministic with injected RNG._

- [x] Fix `PlayerSession.readClue(payload, challengeWon, round)` to return `{ ok: true; clues: HushClue[] }`.
  - Opens the sealed box and returns `clear` if `challengeWon`, else `foggy` (an array, possibly empty).
  - Never throws; returns `{ ok: false; error: string }` on any failure.
  - Stores first clue (or null if empty) for curse detection.
  - _Requirements: Pure logic, all crypto via src/pipeline/keyx.ts._

- [x] Update tests M1, M2, M4 to call `buildClue` without `challengeResults` and handle array return.
  - M1: update comment.
  - M2: update comment.
  - M4: remove `challengeResults` from all three tests.
  - M4: add three new tests:
    - `player gets clear clues on challenge win, foggy on loss`
    - `double event gives two clear clues on challenge win`
    - `blackout event gives no clues to the target`
  - _Requirements: Vitest + fast-check, inject deterministic RNG._

- [x] Update design.md v2 section to reflect the fix.
  - `buildClue(round, event)`: no challengeResults parameter.
  - Each sealed box holds JSON `{ clear: HushClue[], foggy: HushClue[] }`.
  - `PlayerSession.readClue`: returns array, picks clear or foggy based on challengeWon.
  - _Requirements: Keep all M* tests passing with strict assertions._


### 33. Compact clue box (R33, message size optimization)

**Problem:** Clue messages are unplayably long (measured with real ggwave, speed 'fast', 3 passes):
- 4 players: 289 bytes → 69 s
- 5 players: 420 bytes → 97 s
- 8 players: 711 bytes → 156 s
**Cause:** Each clue box is sealed JSON `{"clear":[...],"foggy":[...]}` of about 80 bytes per player.

- [x] Add `encodeClueBox(box)` and `decodeClueBox(bytes)` in `src/game/messages.ts`.
  - Binary format: 1 byte clear count, then 1–2 bytes per clear clue, 1 byte foggy count, then 1–2 bytes per foggy clue.
  - Each clue is encoded as one 16-bit big-endian value (2 bytes max). Kind bits 15-14, then fields in remaining bits:
    - **kind 0 (human):** bits 15-14 = 00, bits 13-11 = 0, bits 10-8 = seat a → 2 bytes
    - **kind 1 (one-of):** bits 15-14 = 01, bits 13-11 = count (2 or 3), bits 10-8 = id[0], bits 7-5 = id[1], bits 4-2 = id[2] (zero if count=2) → 2 bytes
    - **kind 2 (next-to):** bits 15-14 = 10, bits 13-11 = 0, bits 10-8 = seat a → 2 bytes
    - **kind 3 (same-side):** bits 15-14 = 11, bits 13-11 = 0, bits 10-8 = seat a, bits 7-5 = seat b → 2 bytes
  - `decodeClueBox` never throws; returns `{ ok: false, error: string }` on bad bytes.
  - JSDoc with examples.
  - _Requirements: Pure, immutable, never throws._

- [x] Update `GhostSession.buildClue` in `src/game/session.ts`.
  - Change `JSON.stringify(box)` to `encodeClueBox(box)` before sealing.
  - _Requirements: Keep existing tests M1, M2, M4 passing unchanged._

- [x] Update `PlayerSession.readClue` in `src/game/session.ts`.
  - Change `JSON.parse(...)` to `const result = decodeClueBox(plaintext); if (!result.ok) return { ok: false, error: result.error }; const box = result.box;`.
  - Return shape stays `{ ok: true; clues: HushClue[] }`, so `src/app/multiplayer.ts` does not change.
  - _Requirements: Keep existing tests M1, M2, M4 passing unchanged._

- [x] Update `PlayerSession.openClue` in `src/game/session.ts`.
  - Change `JSON.parse(...)` to `const result = decodeClueBox(plaintext); if (!result.ok) return { ok: false, error: result.error }; const box = result.box;`.
  - Used by `src/app/multiplayer.ts` for opening clue boxes.
  - _Requirements: Keep existing multiplayer integration working._

- [x] Add shared pure function `makeClueBox(state, seat, event, blackoutTarget, rng)` in `src/game/session.ts` (exported).
  - If `seat === blackoutTarget`, return `{ clear: [], foggy: [] }`.
  - If `event === 'double'`, call `makeClues` twice, return `{ clear: [clue1.clear, clue2.clear], foggy: [clue1.foggy] }`.
  - Otherwise, call `makeClues` once, return `{ clear: [clear], foggy: [foggy] }`.
  - Use this in `GhostSession.buildClue` to replace the inline logic.
  - JSDoc: "Shared by Ghost session (multiplayer) and play-alone controller (spec 06)."
  - _Requirements: Pure, immutable, deterministic with injected RNG._

- [x] Create `tests/game/R33.clue-box-compact.prop.test.ts`.
  - Property test: for any valid box generated by fast-check covering every box shape the game makes, `decodeClueBox(encodeClueBox(box)) === box`.
  - Generate all box shapes:
    - Normal (1 clear, 1 foggy)
    - Double (2 clear, 1 foggy)
    - Blackout (0 clear, 0 foggy)
    - Every clue kind (human, one-of with count 2 and 3, next-to, same-side) with seats 0–7
  - Run with `fc.assert(fc.property(...), { numRuns: 50 })`.
  - _Requirements: Vitest + fast-check, structural checks on decoded box, cover every box shape._

- [x] Create `tests/game/messages-size.test.ts`.
  - Unit test: build real messages using real session logic:
    - Create `GhostSession.create` (8 and 5 players).
    - Add 8 (and 5) `PlayerSession` joins.
    - Call `buildRoles()`.
    - Call `buildClue(1, null)` and `buildClue(1, 'double')`.
    - Check real byte length: `<= 240` for 8 players, `<= 160` for 5 players.
  - _Requirements: Vitest, unit tests, frame limits from `.kiro/steering/protocol.md`, use real messages._

- [x] Update `docs/planning/12-hush-game-design.md` clue row (if it states the box is JSON).
  - Change "sealed JSON" to "sealed binary (1–2 bytes per clue, R33)".
  - _Requirements: Keep the game design doc accurate._

**Done-when:**
- `encodeClueBox` and `decodeClueBox` exist in `src/game/messages.ts` and handle all 4 clue kinds.
- `makeClueBox` exported from `src/game/session.ts` and used by `buildClue`.
- `GhostSession.buildClue` and `PlayerSession.readClue` use the compact encoding.
- Property test proves round-trip equality for any valid box.
- Size test proves 8-player message ≤ 240 bytes and 5-player ≤ 160 bytes.
- All existing tests (M1, M2, M4, R*) pass unchanged.
- Game design doc updated if it mentioned JSON.

**Files changed:**
- `src/game/messages.ts` (add `encodeClueBox`, `decodeClueBox`)
- `src/game/session.ts` (add `makeClueBox`, update `buildClue` and `readClue`)
- `tests/game/R33.clue-box-compact.prop.test.ts` (new)
- `tests/game/messages-size.test.ts` (new)
- `docs/planning/12-hush-game-design.md` (update clue row if needed)
