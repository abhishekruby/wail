---
spec: 10-game
title: Game rules engine
status: draft
owner: Kiro
---

# 10 · Game rules engine (design)

## Architecture

The game engine is split into multiple files in `src/game/`:

- **`types.ts`:** pure data types (GameState, Role, Clue, etc.)
- **`rules.ts`:** core logic (assignRoles, banish, winner)
- **`clues.ts`:** clue generation (makeClues) with 5 HUSH clue types
- **`challenges.ts`:** challenge logic (checkSong, checkKnocks, checkCatch)
- **`events.ts`:** random event picker (pickEvent)
- **`progress.ts`:** XP and badge logic (scoreGame, levelFor, badge checkers)

All files are deterministic, immutable, and have no external dependencies.

## Data structures

### Role

```typescript
type Role = 'Living' | 'Possessed'
```

**Note:** The UI shows "Human" for the Living role via i18n, but the internal type remains `'Living'` for backward compatibility with existing tests and spikes.

### Clue

Clues are structured data, not strings. They are encrypted and sent on air; the UI renders them as words.

```typescript
type Clue = 
  | { kind: 'human'; a: number }
  | { kind: 'one-of'; ids: number[] }  // length 2 or 3
  | { kind: 'next-to'; a: number }
  | { kind: 'same-side'; a: number; b: number }
```

**Five HUSH clue types:**
- **Clear clues:** `human(a)`, `one-of(a, b)`, `next-to(a)`
- **Foggy clues:** `one-of(a, b, c)`, `same-side(a, b)`

**Rules:**
- A clue never mentions the receiving candle and never mentions a banished candle.
- **For Living receivers:** clues are always true.
- **For Possessed receivers:** each clue is false with about 55% chance, and still believable.
- **"human" clues are rarer:** weight 0.35 (as in spikes/hush-clues.ts).
- **Pairs and triples are always in ascending order:** use helper `oneOf(a, b)` that ensures `a < b`.
- **Seats form a ring:** "next-to" means seats i-1 and i+1, wrapping.

### GameState

The game state holds:
- `roles`: readonly Role array, one per candle (index 0..n-1)
- `banished`: ReadonlySet of candle indices that are banished
- `playerCount`: the initial player count (4–8)

```typescript
type GameState = {
  readonly roles: readonly Role[];
  readonly banished: ReadonlySet<number>;
  readonly playerCount: number;
}
```

A player is "in the game" if their candle index is not in the `banished` set.

**Candle indexing:** candle numbers are 0-based indices everywhere in this module; the UI shows candle + 1.

## Function signatures

### assignRoles

```typescript
function assignRoles(
  playerCount: number,
  rng: () => number
): { ok: true; state: GameState } | { ok: false; error: 'bad-player-count' }
```

**Algorithm (unchanged, except Role name):**
1. Validate `playerCount` is 4–8; if not, return `{ ok: false, error: 'bad-player-count' }`.
2. Determine count of Possessed: 1 for 4–5, 2 for 6–8.
3. Create an array of `playerCount` roles: `Possessed` count + rest `Living`.
4. Shuffle using Fisher-Yates with the injected `rng`.
5. Return `{ ok: true, state: { roles: shuffled, banished: new Set(), playerCount } }`.

### makeClues (new, replaces makeOmen)

```typescript
function makeClues(
  state: GameState,
  receiver: number,
  rng: () => number
): { clear: Clue; foggy: Clue }
```

**Algorithm:**
1. Build the world: seats form a ring, so neighbor of i is `(i + 1) % n` and `(i - 1 + n) % n`.
2. Generate candidates: all possible clues that never name the receiver or any banished player.
3. Split candidates into clear shapes (human, one-of-2, next-to) and foggy shapes (one-of-3, same-side).
4. **For Living receiver:** pick one clear clue and one foggy clue, both true.
5. **For Possessed receiver:** for each clue, with 55% chance return a false one (still believable), otherwise a true one.
6. **Weight for "human" clues:** 0.35, as in spikes/hush-clues.ts.
7. Use the existing helper `oneOf(a, b)` to ensure pairs are always `a < b`.
8. Return `{ clear: ..., foggy: ... }`.

**Reference implementation:** spikes/hush-clues.ts (read it, do not import it).

### banish

```typescript
function banish(
  state: GameState,
  candle: number
): { ok: true; role: Role; state: GameState } | { ok: false; error: 'unknown-candle' | 'already-banished' }
```

**Algorithm (unchanged):**
1. Validate that `candle` is a valid index (0 to playerCount-1). If not, return `{ ok: false, error: 'unknown-candle' }`.
2. Check if `candle` is already in `state.banished`. If so, return `{ ok: false, error: 'already-banished' }`.
3. Create a new `GameState` with a new `banished` set including `candle`.
4. Return `{ ok: true, role: state.roles[candle], state: newState }`.

### winner (extended for dawn)

```typescript
function winner(state: GameState, voteCount?: number): 'living' | 'possessed' | null
```

**Algorithm:**
1. Count Possessed players still in the game: `livingPossessed = roles.filter((r, i) => r === 'Possessed' && !state.banished.has(i)).length`.
2. Count Living players still in the game: `livingLiving = roles.filter((r, i) => r === 'Living' && !state.banished.has(i)).length`.
3. If `livingPossessed === 0`, return `'living'` (all possessed banished).
4. **Dawn rule (5 players only):** if `voteCount >= 2` and `livingPossessed > 0` and `state.playerCount === 5`, return `'possessed'`.
5. If `livingPossessed >= livingLiving`, return `'possessed'` (possessed equals or outnumbers living).
6. Otherwise, return `null` (game continues).
7. **Backward compatibility:** if `voteCount` is not provided, skip the dawn check (step 4).

**Pure function:** never mutates `state`. Returns a string or null based on the current state and optional vote count.

### isDawn

```typescript
function isDawn(state: GameState, voteCount: number): boolean
```

**Algorithm:**
1. Count Possessed players still in the game.
2. If `state.playerCount === 5` and `voteCount >= 2` and at least one Possessed is still in, return `true`.
3. Otherwise, return `false`.

**UI use:** the UI can call `isDawn(state, votes)` to show "Dawn is coming" messaging.

### pickEvent

```typescript
function pickEvent(
  round: number,
  previousEvent: Event | null,
  rng: () => number
): Event | null

type Event = 'blackout' | 'truth' | 'double' | 'silence'
```

**Algorithm:**
1. If `round === 1`, return `null` (no events in round 1).
2. Build a list of possible events: `['blackout', 'truth', 'double', 'silence']`.
3. Remove `previousEvent` from the list (never the same event twice in a row).
4. With `rng`, decide whether to return an event or `null` (at most one per round).
5. If returning an event, pick one randomly from the filtered list.
6. Return the chosen event or `null`.

### scoreGame

```typescript
function scoreGame(result: GameResult): number

type GameResult = {
  won: boolean;
  challengesWon: number;
  votesCorrect: number;
}
```

**Algorithm:**
1. Start with 50 XP (played).
2. If `result.won`, add 120.
3. Add `40 * result.challengesWon`.
4. Add `60 * result.votesCorrect`.
5. Return the total.

### levelFor

```typescript
function levelFor(xp: number): number
```

**Algorithm:**
1. Each level requires 300 XP.
2. Level = `Math.floor(xp / 300) + 1`.
3. Level 1 = 0–299 XP, level 2 = 300–599 XP, etc.

### Badge checkers (pure functions, storage is in ui/)

```typescript
function checkFirstWin(stats: PlayerStats): boolean
function checkSharpEye(stats: PlayerStats): boolean
function checkMasterLiar(stats: PlayerStats): boolean
function checkPerfectMemory(stats: PlayerStats): boolean
function checkGhostFriend(stats: PlayerStats): boolean

type PlayerStats = {
  gamesPlayed: number;
  gamesWon: number;
  gamesWonAsPossessed: number;
  songChallengesWon: number;
  consecutiveCorrectVotes: number;
}
```

**Rules:**
- **First win:** `stats.gamesWon >= 1`
- **Sharp eye:** `stats.consecutiveCorrectVotes >= 5`
- **Master liar:** `stats.gamesWonAsPossessed >= 3`
- **Perfect memory:** `stats.songChallengesWon >= 10`
- **Ghost friend:** `stats.gamesPlayed >= 20`

## Challenges

Three challenge types: song (memory), knocks (listening), catch (speed). Each returns `true` on success, `false` on failure.

```typescript
function checkSong(pattern: number[], input: number[]): boolean
function checkKnocks(count: number, input: number): boolean
function checkCatch(timing: number[], input: number[]): boolean
```

**Rules:**
- **Song:** player must repeat the ghost's pattern exactly.
- **Knocks:** player must count the knocks correctly.
- **Catch:** player must tap at the right times (within a tolerance).

Detailed logic in `src/game/challenges.ts` (to be designed when implementing).

## Immutability and testing

- All functions return new objects; never mutate the input `state`.
- Functions are pure: same inputs always produce the same outputs (given the same `rng` sequence).
- Tests inject deterministic RNG functions (seeded or replaying a sequence) to control randomness and verify properties.

## RNG interface

```typescript
type RNG = () => number  // returns [0, 1) like Math.random()
```

Callers (tests and app code) provide the RNG:

```typescript
const deterministicRng = seededRandom(seed);
const roles = assignRoles(5, deterministicRng);
```

## Validation strategy

- **On bad input:** return `{ ok: false, error: string }` or throw on internal invariants.
- **On state errors:** return `{ ok: false, error: string }` with a descriptive message.
- **Never show partial state:** a failed operation returns the original state unchanged.

## Notes on clue design

Clues are the heart of the social game. The five HUSH clue types provide different levels of information:
- **Clear clues (smaller suspect pool):** human, one-of-2, next-to
- **Foggy clues (larger suspect pool):** one-of-3, same-side

The clue engine must:
- Be believable (even false clues must sound plausible).
- Never directly reveal a player's own candle number.
- Never mention a banished candle.
- Always be true for Living players (this is the difference: Living cannot lie).
- Use the weighted random picker with "human" weight 0.35, as in spikes/hush-clues.ts.

For Possessed players, a believable false clue might be:
- `{ kind: 'human'; a: 5 }` (when candle 5 is actually Possessed; protects a partner).
- `{ kind: 'one-of'; ids: [2, 7] }` (when both are Living, or other false combinations).
- `{ kind: 'same-side'; a: 2; b: 5 }` (when they are on different sides).

The generation logic uses the RNG to pick which false clues to tell, so a Possessed player gets a mix of truths and lies.
