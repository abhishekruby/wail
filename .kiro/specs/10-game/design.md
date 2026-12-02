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


---

# v2: multiplayer messages and sessions (Dec 2)

## Architecture

The game engine is extended with two new modules in `src/game/`:

- **`messages.ts`:** encode and decode for 6 message types (join, roles, hush, clue, reveal, end) — **new**
- **`session.ts`:** GhostSession and PlayerSession state machines — **new**

All files remain deterministic, immutable, and have no external dependencies beyond `src/pipeline/` for cryptography (spec 03).

## New types (add to `src/game/types.ts`)

```typescript
/**
 * Message type constants.
 */
export const MESSAGE_TYPE_JOIN = 0;
export const MESSAGE_TYPE_ROLES = 1;
export const MESSAGE_TYPE_HUSH = 2;
export const MESSAGE_TYPE_CLUE = 3;
export const MESSAGE_TYPE_REVEAL = 4;
export const MESSAGE_TYPE_END = 5;

/**
 * Event enum for round events.
 */
export type Event = 'blackout' | 'truth' | 'double' | 'silence';

/**
 * What comes next in the game (for hush message).
 */
export type NextPhase = 'roles' | 'clue' | 'reveal' | 'end';

/**
 * Decoded join message.
 */
export type JoinMessage = {
  publicKey: Uint8Array; // 65 bytes uncompressed ECDH P-256 public key
};

/**
 * Decoded roles message.
 */
export type RolesMessage = {
  gameId: Uint8Array; // 4 bytes
  players: Array<{
    fingerprint: Uint8Array; // 4 bytes
    sealedRole: Uint8Array;  // sealed box (1 B plaintext + 16 B tag, or 2 B + 16 B tag for Possessed with partner)
  }>;
};

/**
 * Decoded hush message (R35).
 * This is THE hush message the Ghost sends before every other message (roles, clue, reveal).
 * Spec 05-broadcast will send this encoded message over sound, not a frame of its own.
 */
export type HushMessage = {
  round: number;
  next: NextPhase;
};

/**
 * Decoded clue message.
 */
export type ClueMessage = {
  round: number;
  event: Event | null;
  players: Array<{
    fingerprint: Uint8Array; // 4 bytes
    sealedClues: Uint8Array; // sealed box (clear + foggy clues as JSON, about 20 B + 16 B tag)
  }>;
};

/**
 * Decoded reveal message.
 */
export type RevealMessage = {
  candle: number;
  role: Role;
};

/**
 * Decoded end message.
 */
export type EndMessage = {
  winner: 'living' | 'possessed';
  roles: Role[];
  isDawn: boolean;
};

/**
 * Result type for message decoding.
 */
export type DecodeResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Result type for message encoding (never fails, always produces bytes).
 */
export type EncodeResult = Uint8Array;
```

## `src/game/messages.ts` — Message encoding and decoding

Each message type has an `encode` function (pure, returns `Uint8Array`) and a `decode` function (pure, returns `DecodeResult<T>`).

### Binary clue box encoding (R33)

```typescript
export function encodeClueBox(box: { clear: HushClue[]; foggy: HushClue[] }): Uint8Array
export function decodeClueBox(bytes: Uint8Array): { ok: true; box: { clear: HushClue[]; foggy: HushClue[] } } | { ok: false; error: string }
```

**Binary format:**
- Byte 0: clear clue count (0–2)
- For each clear clue: 1–2 bytes (kind + seats, see encoding below)
- Byte N: foggy clue count (0–1)
- For each foggy clue: 1–2 bytes (same encoding)

**Clue encoding (2 bytes per clue, 16-bit big-endian value):**
- Kind in bits 15-14 (top 2 bits of the 16-bit value), then fields in remaining bits
- **human (kind 0):** bits 15-14 = 00, bits 13-11 = 0, bits 10-8 = seat a → 2 bytes
- **one-of (kind 1):** bits 15-14 = 01, bits 13-11 = count (2 or 3), bits 10-8 = id[0], bits 7-5 = id[1], bits 4-2 = id[2] (zero if count=2) → 2 bytes
- **next-to (kind 2):** bits 15-14 = 10, bits 13-11 = 0, bits 10-8 = seat a → 2 bytes
- **same-side (kind 3):** bits 15-14 = 11, bits 13-11 = 0, bits 10-8 = seat a, bits 7-5 = seat b → 2 bytes

**Examples:**
- Empty box (blackout target): `[0, 0]` (2 bytes)
- Normal box (1 clear, 1 foggy): at most 1 + 2 + 1 + 2 = 6 bytes
- Double box (2 clear, 1 foggy): at most 1 + 2 + 2 + 1 + 2 = 8 bytes

**Rules:**
- `encodeClueBox` never throws; always produces valid bytes.
- `decodeClueBox` never throws; returns `{ ok: false, error: string }` on bad bytes (wrong count, out-of-range seats, truncated data).
- Sealed with AES-GCM: plaintext (2–8 bytes) + 16 B tag = 18–24 bytes per box.

**Target message size (8 players):**
- Type (1 B) + round (1 B) + event (1 B) + count (1 B) + 8 × (fingerprint 4 B + length 1 B + sealed 24 B) = 4 + 232 = 236 bytes
- Fits in 2 data frames (240 B usable, 120 B per frame).

### Message format

**Wire format:**
- First byte: message type (0–5)
- Remaining bytes: message-specific fields (see table below)

| Message | Type byte | Fields |
| --- | --- | --- |
| join | 0 | publicKey (65 B) |
| roles | 1 | gameId (4 B) + array of [fingerprint (4 B) + sealedRole (17 or 18 B)] |
| hush | 2 | round (1 B) + next (1 B: 1=roles, 2=clue, 3=reveal, 4=end) |
| clue | 3 | round (1 B) + event (1 B: 0=none, 1–4=event) + array of [fingerprint (4 B) + sealedClues (variable, about 36 B)] |
| reveal | 4 | candle (1 B) + role (1 B: 0=Living, 1=Possessed) |
| end | 5 | winner (1 B: 0=living, 1=possessed) + roles (1 B per player, max 8) + isDawn (1 B: 0 or 1) |

### Function signatures

```typescript
// Join
export function encodeJoin(publicKey: Uint8Array): EncodeResult;
export function decodeJoin(bytes: Uint8Array): DecodeResult<JoinMessage>;

// Roles
export function encodeRoles(gameId: Uint8Array, players: Array<{ fingerprint: Uint8Array; sealedRole: Uint8Array }>): EncodeResult;
export function decodeRoles(bytes: Uint8Array): DecodeResult<RolesMessage>;

// Hush
export function encodeHush(round: number, next: NextPhase): EncodeResult;
export function decodeHush(bytes: Uint8Array): DecodeResult<HushMessage>;

// Clue
export function encodeClue(round: number, event: Event | null, players: Array<{ fingerprint: Uint8Array; sealedClues: Uint8Array }>): EncodeResult;
export function decodeClue(bytes: Uint8Array): DecodeResult<ClueMessage>;

// Reveal
export function encodeReveal(candle: number, role: Role): EncodeResult;
export function decodeReveal(bytes: Uint8Array): DecodeResult<RevealMessage>;

// End
export function encodeEnd(winner: 'living' | 'possessed', roles: Role[], isDawn: boolean): EncodeResult;
export function decodeEnd(bytes: Uint8Array): DecodeResult<EndMessage>;
```

### Encoding algorithm (generic)

1. Create a buffer large enough for the message (use `Uint8Array`).
2. Write type byte at offset 0.
3. Write fields at fixed offsets or as variable-length arrays (prefix each array with its length as 1 byte if needed).
4. Return the buffer.

### Decoding algorithm (generic)

1. Check that `bytes.length >= 1`; if not, return `{ ok: false, error: 'too-short' }`.
2. Read type byte at offset 0; check it matches the expected type; if not, return `{ ok: false, error: 'wrong-type' }`.
3. Read fields at fixed offsets or parse variable-length arrays (read length prefix, then read that many entries).
4. If any field is out of bounds or malformed, return `{ ok: false, error: 'malformed' }`.
5. Return `{ ok: true, data: ... }`.

**Key rule:** decoding never throws. All errors are values.

### Example: encodeJoin

```typescript
export function encodeJoin(publicKey: Uint8Array): EncodeResult {
  const bytes = new Uint8Array(1 + 65);
  bytes[0] = MESSAGE_TYPE_JOIN;
  bytes.set(publicKey, 1);
  return bytes;
}
```

### Example: decodeJoin

```typescript
export function decodeJoin(bytes: Uint8Array): DecodeResult<JoinMessage> {
  if (bytes.length < 66) {
    return { ok: false, error: 'too-short' };
  }
  if (bytes[0] !== MESSAGE_TYPE_JOIN) {
    return { ok: false, error: 'wrong-type' };
  }
  const publicKey = bytes.slice(1, 66);
  return { ok: true, data: { publicKey } };
}
```

### Example: encodeRoles (with per-player sealed boxes)

```typescript
export function encodeRoles(
  gameId: Uint8Array,
  players: Array<{ fingerprint: Uint8Array; sealedRole: Uint8Array }>
): EncodeResult {
  // Calculate total size: 1 (type) + 4 (gameId) + 1 (player count) + sum of (4 + sealedRole.length) per player
  let totalSize = 1 + 4 + 1;
  for (const p of players) {
    totalSize += 4 + p.sealedRole.length;
  }
  
  const bytes = new Uint8Array(totalSize);
  let offset = 0;
  
  bytes[offset++] = MESSAGE_TYPE_ROLES;
  bytes.set(gameId, offset);
  offset += 4;
  bytes[offset++] = players.length;
  
  for (const p of players) {
    bytes.set(p.fingerprint, offset);
    offset += 4;
    bytes[offset++] = p.sealedRole.length; // length prefix for variable-length sealed box
    bytes.set(p.sealedRole, offset);
    offset += p.sealedRole.length;
  }
  
  return bytes;
}
```

### Example: decodeRoles

```typescript
export function decodeRoles(bytes: Uint8Array): DecodeResult<RolesMessage> {
  if (bytes.length < 6) { // 1 type + 4 gameId + 1 count
    return { ok: false, error: 'too-short' };
  }
  if (bytes[0] !== MESSAGE_TYPE_ROLES) {
    return { ok: false, error: 'wrong-type' };
  }
  
  const gameId = bytes.slice(1, 5);
  const playerCount = bytes[5]!;
  
  const players: Array<{ fingerprint: Uint8Array; sealedRole: Uint8Array }> = [];
  let offset = 6;
  
  for (let i = 0; i < playerCount; i++) {
    if (offset + 4 + 1 > bytes.length) {
      return { ok: false, error: 'malformed' };
    }
    const fingerprint = bytes.slice(offset, offset + 4);
    offset += 4;
    const sealedLen = bytes[offset++]!;
    if (offset + sealedLen > bytes.length) {
      return { ok: false, error: 'malformed' };
    }
    const sealedRole = bytes.slice(offset, offset + sealedLen);
    offset += sealedLen;
    players.push({ fingerprint, sealedRole });
  }
  
  return { ok: true, data: { gameId, players } };
}
```

**Apply this pattern to all 6 message types.** The other messages are simpler (hush, reveal, end have fixed-size fields).

## `src/game/session.ts` — Session state machines

Two classes: `GhostSession` (for the host) and `PlayerSession` (for each player).

### Key exchange API (spec 03-crypto)

The session modules use the following functions from `src/pipeline/keyx.ts` (assumed to exist per spec 03):

```typescript
// Generate an ECDH P-256 key pair
export async function createKeyPair(): Promise<{ publicKey: Uint8Array; privateKey: CryptoKey }>;

// Export public key to raw bytes (65 bytes)
export async function exportPublicKey(keyPair: { publicKey: CryptoKey }): Promise<Uint8Array>;

// Import a public key from raw bytes
export async function importPublicKey(bytes: Uint8Array): Promise<{ ok: true; publicKey: CryptoKey } | { ok: false; error: 'bad-public-key' }>;

// Compute the first 4 bytes of SHA-256 of the public key
export async function fingerprint(publicKeyBytes: Uint8Array): Promise<Uint8Array>;

// Derive a shared AES-256-GCM key from an ECDH private key and a peer's public key
export async function deriveSharedKey(myPrivate: CryptoKey, theirPublic: Uint8Array, gameId: Uint8Array): Promise<CryptoKey>;

// Seal plaintext with AES-256-GCM using a shared key and a deterministic IV
export async function seal(key: CryptoKey, iv: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array>;

// Unseal ciphertext with AES-256-GCM
export async function open(key: CryptoKey, iv: Uint8Array, sealed: Uint8Array): Promise<{ ok: true; plaintext: Uint8Array } | { ok: false; error: string }>;

// Derive a deterministic IV from message type, round, and candle
export function ivFor(messageType: number, round: number, candle: number): Uint8Array;
```

**Note:** These functions are defined in spec 03-crypto. Use them exactly as specified. No fallback stubs.

### Shared pure function: makeClueBox (R33, exported)

```typescript
export function makeClueBox(
  state: GameState,
  seat: number,
  event: Event | null,
  blackoutTarget: number | null,
  rng: RNG
): { clear: HushClue[]; foggy: HushClue[] }
```

**Algorithm:**
1. If `seat === blackoutTarget`, return `{ clear: [], foggy: [] }` (blackout target gets no clues).
2. If `event === 'double'`, call `makeClues(state, seat, rng)` twice to get two different clear clues and one foggy clue: `{ clear: [clue1.clear, clue2.clear], foggy: [clue1.foggy] }`.
3. Otherwise (normal case), call `makeClues(state, seat, rng)` once: `{ clear: [clear], foggy: [foggy] }`.

**Use:** `GhostSession.buildClue` uses it; spec 06 (Play alone) will reuse it to generate clue boxes for bots.

### GhostSession

```typescript
export class GhostSession {
  private gameId: Uint8Array;
  private ghostKeyPair: { publicKey: Uint8Array; privateKey: CryptoKey };
  private joins: Map<string, { fingerprint: Uint8Array; publicKey: Uint8Array; candle: number }>;
  private roles: Role[] | null = null;
  private round: number = 0;
  private voteCount: number = 0;
  private state: GameState | null = null;
  private rng: RNG;
  private sharedKeys: Map<string, CryptoKey> = new Map(); // fingerprint hex → shared AES key
  
  async constructor(rng: RNG) {
    this.gameId = new Uint8Array(4);
    // Fill gameId with 4 random bytes from rng
    for (let i = 0; i < 4; i++) {
      this.gameId[i] = Math.floor(rng() * 256);
    }
    this.joins = new Map();
    this.rng = rng;
    
    // Generate Ghost's key pair
    const kp = await createKeyPair();
    this.ghostKeyPair = { publicKey: await exportPublicKey(kp), privateKey: kp.privateKey };
  }
  
  /**
   * Add a join message. Returns the assigned candle index on success.
   */
  async addJoin(joinPayload: Uint8Array): Promise<{ ok: true; candle: number } | { ok: false; error: 'full' | 'duplicate' | 'malformed' }> {
    const decoded = decodeJoin(joinPayload);
    if (!decoded.ok) {
      return { ok: false, error: 'malformed' };
    }
    
    const fpBytes = await fingerprint(decoded.data.publicKey);
    const fpStr = Buffer.from(fpBytes).toString('hex');
    
    if (this.joins.has(fpStr)) {
      return { ok: false, error: 'duplicate' };
    }
    
    if (this.joins.size >= 8) {
      return { ok: false, error: 'full' };
    }
    
    const candle = this.joins.size;
    this.joins.set(fpStr, { fingerprint: fpBytes, publicKey: decoded.data.publicKey, candle });
    
    // Derive shared key (ECDH + HKDF, using src/pipeline/keyx.ts)
    const imported = await importPublicKey(decoded.data.publicKey);
    if (!imported.ok) {
      return { ok: false, error: 'malformed' };
    }
    const sharedKey = await deriveSharedKey(this.ghostKeyPair.privateKey, decoded.data.publicKey, this.gameId);
    this.sharedKeys.set(fpStr, sharedKey);
    
    return { ok: true, candle };
  }
  
  /**
   * Build roles message after all players joined.
   */
  async buildRoles(): Promise<Uint8Array> {
    const playerCount = this.joins.size;
    const roleResult = assignRoles(playerCount, this.rng);
    if (!roleResult.ok) {
      throw new Error(roleResult.error);
    }
    this.state = roleResult.state;
    this.roles = Array.from(roleResult.state.roles);
    
    // Build per-player sealed boxes
    const players: Array<{ fingerprint: Uint8Array; sealedRole: Uint8Array }> = [];
    
    for (const [fpStr, join] of this.joins) {
      const { candle, fingerprint } = join;
      const role = this.roles[candle]!;
      
      // For Possessed, include the other Possessed candle if there are 2
      let plainBytes: Uint8Array;
      if (role === 'Possessed') {
        const otherPossessed = this.roles.findIndex((r, i) => r === 'Possessed' && i !== candle);
        if (otherPossessed !== -1) {
          plainBytes = new Uint8Array([1, otherPossessed]); // 1 = Possessed, then partner candle
        } else {
          plainBytes = new Uint8Array([1]); // 1 = Possessed, no partner
        }
      } else {
        plainBytes = new Uint8Array([0]); // 0 = Living
      }
      
      const sharedKey = this.sharedKeys.get(fpStr)!;
      const iv = ivFor(MESSAGE_TYPE_ROLES, 0, candle);
      const sealed = await seal(sharedKey, iv, plainBytes);
      
      players.push({ fingerprint, sealedRole: sealed });
    }
    
    return encodeRoles(this.gameId, players);
  }
  
  /**
   * Build hush message.
   * This is THE hush message (R35) the Ghost sends before every other message (roles, clue, reveal).
   * Spec 05-broadcast will send this encoded message over sound, not a frame of its own.
   */
  buildHush(round: number, next: NextPhase): Uint8Array {
    return encodeHush(round, next);
  }
  
  /**
   * Build clue message (R33: compact binary encoding).
   * Each sealed box holds binary-encoded { clear: HushClue[], foggy: HushClue[] } via encodeClueBox:
   * - Normally: one clear clue, one foggy clue
   * - On 'double': two different clear clues, one foggy clue
   * - For the blackout target (one random alive player): both arrays empty
   * 
   * The player picks clear if they won the challenge, else foggy.
   */
  async buildClue(round: number, event: Event | null): Promise<Uint8Array> {
    if (!this.state) {
      throw new Error('No state');
    }
    
    // Pick blackout target (one random alive player)
    let blackoutTarget: number | null = null;
    if (event === 'blackout') {
      const alive: number[] = [];
      for (let i = 0; i < this.state.playerCount; i++) {
        if (!this.state.banished.has(i)) {
          alive.push(i);
        }
      }
      if (alive.length > 0) {
        blackoutTarget = alive[Math.floor(this.rng() * alive.length)]!;
      }
    }
    
    const players: Array<{ fingerprint: Uint8Array; sealedClues: Uint8Array }> = [];
    
    for (const [fpStr, join] of this.joins) {
      const { candle, fingerprint } = join;
      
      if (this.state.banished.has(candle)) {
        continue; // Skip banished players
      }
      
      // Use shared makeClueBox to get the box
      const box = makeClueBox(this.state, candle, event, blackoutTarget, this.rng);
      
      // Encode box as compact binary (R33)
      const plainBytes = encodeClueBox(box);
      
      const sharedKey = this.sharedKeys.get(fpStr)!;
      const iv = ivFor(MESSAGE_TYPE_CLUE, round, candle);
      const sealed = await seal(sharedKey, iv, plainBytes);
      
      players.push({ fingerprint, sealedClues: sealed });
    }
    
    return encodeClue(round, event, players);
  }
  
  /**
   * Build reveal message.
   */
  buildReveal(candle: number): Uint8Array {
    if (!this.roles) {
      throw new Error('No roles');
    }
    const role = this.roles[candle]!;
    return encodeReveal(candle, role);
  }
  
  /**
   * Build end message.
   */
  buildEnd(winner: 'living' | 'possessed', isDawn: boolean): Uint8Array {
    if (!this.roles) {
      throw new Error('No roles');
    }
    return encodeEnd(winner, this.roles, isDawn);
  }
  
  private pickBlackoutTarget(): number {
    // Pick a random alive player
    const alive: number[] = [];
    for (let i = 0; i < this.state!.playerCount; i++) {
      if (!this.state!.banished.has(i)) {
        alive.push(i);
      }
    }
    return alive[Math.floor(this.rng() * alive.length)]!;
  }
}
```

**Note:** `GhostSession` constructor is async (generates key pair). Caller must await.

### PlayerSession

```typescript
export class PlayerSession {
  private keyPair: { publicKey: Uint8Array; privateKey: CryptoKey } | null = null;
  private sharedKey: CryptoKey | null = null;
  private candle: number | null = null;
  private role: Role | null = null;
  private otherPossessed: number | null = null;
  private cluesByRound: Map<number, Clue | null> = new Map();
  private cursedRounds: Set<number> = new Set();
  private lastMessageRound: number = 0;
  
  /**
   * Generate key pair and encode join message.
   */
  async makeJoin(): Promise<{ publicKey: Uint8Array; joinPayload: Uint8Array }> {
    const kp = await createKeyPair();
    const pubBytes = await exportPublicKey(kp);
    this.keyPair = { publicKey: pubBytes, privateKey: kp.privateKey };
    const joinPayload = encodeJoin(pubBytes);
    return { publicKey: pubBytes, joinPayload };
  }
  
  /**
   * Read roles message and find own box.
   */
  async readRoles(rolesPayload: Uint8Array, ghostPublicKey: Uint8Array): Promise<{ ok: true; role: Role; candle: number; otherPossessed?: number } | { ok: false; error: string }> {
    if (!this.keyPair) {
      return { ok: false, error: 'no-keypair' };
    }
    
    const decoded = decodeRoles(rolesPayload);
    if (!decoded.ok) {
      return { ok: false, error: decoded.error };
    }
    
    const myFingerprint = await fingerprint(this.keyPair.publicKey);
    const myFpStr = Buffer.from(myFingerprint).toString('hex');
    
    // Find own box by fingerprint
    let myBox: { fingerprint: Uint8Array; sealedRole: Uint8Array } | null = null;
    let myCandle = -1;
    for (let i = 0; i < decoded.data.players.length; i++) {
      const p = decoded.data.players[i]!;
      const fpStr = Buffer.from(p.fingerprint).toString('hex');
      if (fpStr === myFpStr) {
        myBox = p;
        myCandle = i;
        break;
      }
    }
    
    if (!myBox) {
      return { ok: false, error: 'not-found' };
    }
    
    // Derive shared key
    this.sharedKey = await deriveSharedKey(this.keyPair.privateKey, ghostPublicKey, decoded.data.gameId);
    
    // Unseal
    const iv = ivFor(MESSAGE_TYPE_ROLES, 0, myCandle);
    const opened = await open(this.sharedKey, iv, myBox.sealedRole);
    if (!opened.ok) {
      return { ok: false, error: 'unseal-failed' };
    }
    
    const plainBytes = opened.plaintext;
    if (plainBytes.length === 0) {
      return { ok: false, error: 'empty' };
    }
    
    const roleCode = plainBytes[0]!;
    this.role = roleCode === 0 ? 'Living' : 'Possessed';
    this.candle = myCandle;
    
    if (this.role === 'Possessed' && plainBytes.length === 2) {
      this.otherPossessed = plainBytes[1]!;
    }
    
    return {
      ok: true,
      role: this.role,
      candle: this.candle,
      otherPossessed: this.otherPossessed ?? undefined,
    };
  }
  
  /**
   * Read clue message and find own box (R33: decodes compact binary).
   * Opens the sealed box and returns clear clues if challengeWon, else foggy clues (an array, possibly empty).
   */
  async readClue(cluePayload: Uint8Array, challengeWon: boolean, round: number): Promise<{ ok: true; clues: HushClue[] } | { ok: false; error: string }> {
    if (!this.keyPair || this.candle === null || !this.sharedKey) {
      return { ok: false, error: 'not-ready' };
    }
    
    const decoded = decodeClue(cluePayload);
    if (!decoded.ok) {
      return { ok: false, error: decoded.error };
    }
    
    this.lastMessageRound = round;
    
    const myFingerprint = await fingerprint(this.keyPair.publicKey);
    const myFpStr = Buffer.from(myFingerprint).toString('hex');
    
    // Find own box
    let myBox: { fingerprint: Uint8Array; sealedClues: Uint8Array } | null = null;
    for (const p of decoded.data.players) {
      const fpStr = Buffer.from(p.fingerprint).toString('hex');
      if (fpStr === myFpStr) {
        myBox = p;
        break;
      }
    }
    
    if (!myBox) {
      // Player not in this clue message (banished or blackout target)
      this.cluesByRound.set(round, null);
      return { ok: true, clues: [] };
    }
    
    // Unseal
    const iv = ivFor(MESSAGE_TYPE_CLUE, round, this.candle);
    const opened = await open(this.sharedKey, iv, myBox.sealedClues);
    if (!opened.ok) {
      return { ok: false, error: 'unseal-failed' };
    }
    
    // Decode binary clue box (R33)
    const boxResult = decodeClueBox(opened.plaintext);
    if (!boxResult.ok) {
      return { ok: false, error: boxResult.error };
    }
    
    const box = boxResult.box;
    
    // Pick clear if won, else foggy
    const clues = challengeWon ? box.clear : box.foggy;
    
    // Store first clue (or null if empty) for curse detection
    this.cluesByRound.set(round, clues.length > 0 ? clues[0]! : null);
    
    return { ok: true, clues };
  }
  
  /**
   * Open a clue message without picking clear or foggy (R33: decodes compact binary).
   * Used by src/app/multiplayer.ts for opening clue boxes.
   * Returns both clear and foggy arrays so the caller can pick based on challenge result.
   */
  async openClue(cluePayload: Uint8Array, round: number): Promise<{ ok: true; clear: HushClue[]; foggy: HushClue[] } | { ok: false; error: string }> {
    if (!this.keyPair || this.candle === null || !this.sharedKey) {
      return { ok: false, error: 'not-ready' };
    }
    
    const decoded = decodeClue(cluePayload);
    if (!decoded.ok) {
      return { ok: false, error: decoded.error };
    }
    
    this.lastMessageRound = Math.max(this.lastMessageRound, round);
    
    const myFingerprint = await fingerprint(this.keyPair.publicKey);
    const myFpStr = Buffer.from(myFingerprint).toString('hex');
    
    // Find own box
    let myBox: { fingerprint: Uint8Array; sealedClues: Uint8Array } | null = null;
    for (const p of decoded.data.players) {
      const fpStr = Buffer.from(p.fingerprint).toString('hex');
      if (fpStr === myFpStr) {
        myBox = p;
        break;
      }
    }
    
    if (!myBox) {
      // Player not in this clue message (banished or blackout target)
      this.cluesByRound.set(round, null);
      return { ok: true, clear: [], foggy: [] };
    }
    
    // Unseal
    const iv = ivFor(MESSAGE_TYPE_CLUE, round, this.candle);
    const opened = await open(this.sharedKey, iv, myBox.sealedClues);
    if (!opened.ok) {
      return { ok: false, error: 'unseal-failed' };
    }
    
    // Decode binary clue box (R33)
    const boxResult = decodeClueBox(opened.plaintext);
    if (!boxResult.ok) {
      return { ok: false, error: boxResult.error };
    }
    
    const box = boxResult.box;
    
    // Store first clue (or null if empty) for curse detection
    const firstClue = box.clear.length > 0 ? box.clear[0]! : (box.foggy.length > 0 ? box.foggy[0]! : null);
    this.cluesByRound.set(round, firstClue);
    
    return { ok: true, clear: box.clear, foggy: box.foggy };
  }
  
  /**
   * Check if a round was cursed (no clue decoded before next Ghost message).
   */
  checkCursed(round: number): boolean {
    // A round is cursed if:
    // 1. The player expected a clue for that round (not banished, not blackout target)
    // 2. The next Ghost message arrived (lastMessageRound > round)
    // 3. No clue was stored for that round
    
    if (this.lastMessageRound > round && !this.cluesByRound.has(round)) {
      this.cursedRounds.add(round);
      return true;
    }
    
    return this.cursedRounds.has(round);
  }
}
```

## Frame size validation

Each message must fit in at most 3 data frames for 8 players. Data frame max usable payload: 120 bytes (from `.kiro/steering/protocol.md`).

**Worst case (clue message for 8 players):**
- Type: 1 B
- Round: 1 B
- Event: 1 B
- Player count: 1 B (or implicit from array length)
- Per player: 4 B (fingerprint) + ~36 B (sealed clues: ~20 B plaintext + 16 B tag) = 40 B
- Total: 1 + 1 + 1 + 1 + 8 * 40 = 324 bytes

This exceeds one frame (120 B), so it will be split into 3 frames by the protocol layer (splitPayload). Each frame is 120 B max, so 3 frames = 360 B total capacity, which is enough.

**Check:** 324 B ≤ 360 B ✓

**Other messages are smaller:**
- join: 1 + 65 = 66 B (fits in 1 frame)
- roles: 1 + 4 + 1 + 8 * (4 + 1 + 18) = 190 B (fits in 2 frames)
- hush: 1 + 1 + 1 = 3 B (fits in 1 frame)
- reveal: 1 + 1 + 1 = 3 B (fits in 1 frame)
- end: 1 + 1 + 8 + 1 = 11 B (fits in 1 frame)

All messages fit within the frame limits.

## Integration with existing code

- `src/app/play-alone.ts` already has a full game loop with the modem in memory. It will be updated to use `PlayerSession` and `GhostSession` for message encoding/decoding.
- `src/app/broadcast.ts` will use `encodeHush`, `encodeRoles`, `encodeClue`, etc., and broadcast them as 3 passes with new salt per repeat (the existing pattern from `examples/hello-sound.test.ts`).
- `src/ui/` will call `PlayerSession.readRoles()`, `PlayerSession.readClue()`, etc., when messages arrive.

## Notes

- **No new dependencies:** use only `fast-check`, `vitest`, and existing `src/protocol` and `src/pipeline` modules.
- **Pure functions:** `encode*` and `decode*` are pure and never throw. Sessions are stateful classes but all state updates return new objects (or mutate internal state in a controlled way; classes are allowed for session management).
- **Crypto is assumed:** `src/pipeline/keyx.ts` is assumed to exist per spec 03 crypto extended. If it does not, it must be added before implementing `src/game/session.ts`.
