---
spec: 10-game
title: Game rules engine (messages and sessions)
status: draft
owner: Kiro
version: 2.0
---

# 10 · Game rules engine (requirements v2.0)

## Overview

The game rules engine (`src/game/`) is a pure TypeScript module that runs the HUSH game logic: role assignment, clue generation, challenges, events, player banishment, dawn rule, win detection, XP, badges, **game messages (join, roles, hush, clue, reveal, end)**, and **session state machines** for Ghost and player.

**New in v2.0:** `src/game/messages.ts` (encode/decode for 6 message types) and `src/game/session.ts` (Ghost session and player session state machines). Messages are sealed per-player using `src/pipeline/keyx.ts` (assumed to exist per design; spec 03 crypto extended). Sessions are pure state machines with no DOM, Web Audio, or IndexedDB—just deterministic logic runnable in Node.

Randomness comes from an injected RNG; time comes from injected wait functions. Everything is testable.

## Functional requirements

**Sources:**
- R20–R25, R35, R36 from `docs/planning/04-prd.md` v2.1
- R28–R32 from `docs/planning/12-hush-game-design.md` v5
- Game messages table from `docs/planning/12-hush-game-design.md` v5

### Game messages (R20–R25, R35, multiplayer)

The first payload byte is the message type (0–5). Every message goes through the existing pipeline (split into frames, CRC-16 per frame, CRC-32 per message, a new salt per repeat). Each message fits in **at most 3 data frames for 8 players** (the frame limit is `MAX_FRAME = 128` bytes per frame, from `.kiro/steering/protocol.md`).

Per-player parts are found by a 4-byte key **fingerprint** (first 4 bytes of the player's ECDH public key) and sealed with that player's AES-GCM key using `seal(plainBytes, sharedKey, ivFor(type, round, candle))` from `src/pipeline/keyx.ts`. No IV is sent on the air; it is deterministically derived from message type, round number, and candle index.

**Message types:**

| Type | Value | Sent by | Holds |
| --- | --- | --- | --- |
| join | 0 | each phone, once | 65-byte ECDH P-256 public key (uncompressed) |
| roles | 1 | Ghost | game ID (4 bytes); for each player: fingerprint (4 B) + sealed role (1 B plaintext + 16 B tag); a Possessed player also gets the other Possessed candle (1 B) |
| hush | 2 | Ghost | round (1 B), what comes next (1 B: 1=roles, 2=clue, 3=reveal, 4=end) |
| clue | 3 | Ghost | round (1 B), event of the round (1 B: 0=none, 1=blackout, 2=truth, 3=double, 4=silence); for each player still in: fingerprint (4 B) + one sealed box (clear clue + foggy clue, JSON bytes, about 20 B plaintext + 16 B tag); none for a Blackout target; two clear clues on Double |
| reveal | 4 | Ghost | candle voted out (1 B), role (1 B: 0=Living, 1=Possessed) |
| end | 5 | Ghost | winner (1 B: 0=living, 1=possessed), every role (1 B per player, max 8), whether it was dawn (1 B: 0 or 1) |

**Rules:**
- **R35 (Hush ritual):** Before every Ghost broadcast (roles, clue, reveal, end), the Ghost sends a `hush` frame. Every phone that hears it shows HUSH and vibrates, clearing it when the broadcast ends.
- **R36 (Curse tracking):** A player session that misses a clue message (the next Ghost message arrives but no clue was decoded for the current round) reports `'cursed'` for that round and nothing else.
- Decoding never throws: anything malformed returns `{ ok: false, error: string }`.
- Each message type has an `encode` function (pure, returns `Uint8Array`) and a `decode` function (pure, returns `{ ok: true, data: ... } | { ok: false, error: string }`).

### Session state machines (R20–R25)

### Session state machines (R20–R25)

**GhostSession** (the host's state machine):
- **Input:** public keys from join messages (up to 8 players, ignores repeated keys by fingerprint)
- **State:** joined players (fingerprint + public key), game ID, roles, rounds, vote count
- **Functions:**
  - `addJoin(joinPayload)`: adds a player if fingerprint not seen; returns `{ ok: true, candle: number } | { ok: false, error: 'full' | 'duplicate' }`
  - `buildRoles()`: assigns roles using `assignRoles` from `rules.ts` and seals them per-player
  - `buildClue(round, event, challengeResults)`: generates clues using `makeClues` from `clues.ts`, seals them per-player (clear + foggy in one box; picks the actual clue based on challenge result when encoding); returns the clue message payload
  - `buildReveal(candle)`: returns the reveal message payload (candle + role)
  - `buildEnd(winner, isDawn)`: returns the end message payload (winner, every role, dawn flag)

**PlayerSession** (each player's state machine):
- **Input:** decoded messages from the Ghost
- **State:** own key pair (ECDH P-256), own candle index, own role, clues received each round, cursed rounds, vote count
- **Functions:**
  - `makeJoin()`: generates ECDH key pair, encodes join message, returns `{ publicKey, privateKey, joinPayload }`
  - `readRoles(rolesPayload)`: finds own box by fingerprint, unseals it, stores role and candle; returns `{ ok: true, role: Role, candle: number, otherPossessed?: number } | { ok: false, error: string }`
  - `readClue(cluePayload, challengeWon, round)`: finds own box by fingerprint, unseals it, parses clear + foggy clues from JSON, picks the clear one if `challengeWon` is true else foggy; stores it for the round; returns `{ ok: true, clue: HushClue } | { ok: false, error: string }` or `{ ok: true, clue: null }` for Blackout
  - `checkCursed(round)`: if no clue was decoded for the given round when the next Ghost message arrived, marks that round as cursed and returns true; else false

**Rules:**
- Both sessions are pure: no setTimeout, no Math.random, no DOM. They accept injected RNG and do not call it themselves (the caller does).
- Ghost session collects joins up to 8; ignores repeated keys by fingerprint (first 4 bytes of public key).
- Player session picks the clear clue if its challenge was won, else the foggy one.
- If a clue message for the current round never arrived when the next Ghost message does, the player session reports 'cursed' for that round.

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
| R29 | Clue rules: never names receiver or banished player; Living receivers always get true clear and foggy clues; pairs and triples ascending | `tests/game/R29.clue-rules.prop.test.ts` (new, numRuns 50) |
| R30 | Dawn rule: with 5 players, after the second vote with a Possessed still in, winner(state, 2) returns 'possessed' and isDawn(state, 2) returns true | `tests/game/R30.dawn.prop.test.ts` (new, numRuns 50) |
| R31 | Events: none in round 1, at most one per round, never the same as previous | `tests/game/R31.events.prop.test.ts` (new, numRuns 50) |
| R32 | XP and levels: formula exact; level never goes down as XP grows | `tests/game/R32.xp.prop.test.ts` (new, numRuns 50) |
| **M1** | **Message round-trip:** every message type (join, roles, hush, clue, reveal, end) encodes and decodes exactly for 4–8 players; same input = same output | `tests/game/M1.message-round-trip.prop.test.ts` (new, numRuns 50) |
| **M2** | **Player reads own parts only:** for a roles or clue message with 4–8 players, each player can unseal only their own box; other players' boxes return `{ ok: false }` | `tests/game/M2.player-isolation.prop.test.ts` (new, numRuns 50) |
| **M3** | **Corrupted box fails:** if any byte in a sealed box (ciphertext or tag) is flipped, unsealing returns `{ ok: false }` and never a different role or clue | `tests/game/M3.tamper-detection.prop.test.ts` (new, numRuns 50) |
| **M4** | **Curse detection:** if a player session misses one clue message (next Ghost message arrives without decoding a clue for the current round), it reports 'cursed' for that round and nothing else | `tests/game/M4.curse-detection.prop.test.ts` (new, numRuns 50) |

Property tests run with `fc.asyncProperty` and `numRuns: 50` (reduced from 300 to keep CI time reasonable; the protocol layer runs 1,000+).

## Constraints

- **Pure module:** no imports from DOM, Web Audio, IndexedDB. `src/game/messages.ts` and `src/game/session.ts` may import from `src/pipeline/keyx.ts` (assumed to exist per spec 03 crypto extended) for `seal`, `unseal`, `ivFor`, and `fingerprint`. Must run in Node.
- **Deterministic with injected RNG and time:** the `rng` function is `() => number` (returns 0–1 like `Math.random()`). Same seed = same game. Wait functions are injected as `(ms: number) => Promise<void>` so tests can control time.
- **Immutable state:** all functions return new state objects; never mutate inputs.
- **Error handling:** validation errors (bad player count, unknown candle, already banished, malformed message) return `{ ok: false, error: string }`. Never throw for bad input. Crypto failures (wrong key, tampered box) return `{ ok: false, error: string }`.
- **Candle indexing:** candle numbers are 0-based indices everywhere in this module; the UI shows candle + 1.
- **TypeScript strict mode:** no `any` without explanation.
- **Frame limits:** each message fits in at most 3 data frames for 8 players (120 bytes usable per frame, see `.kiro/steering/protocol.md`).
- **No new dependencies:** use only what exists (`fast-check`, `vitest`, `src/protocol`, `src/pipeline`, `src/game` modules).

### R33: Compact clue box (message size optimization)

**Problem:** Clue messages are unplayably long. Measured with real ggwave (speed 'fast', 3 passes):
- 4 players: 289 bytes → 69 s of tones
- 5 players: 420 bytes → 97 s
- 8 players: 711 bytes → 156 s

**Cause:** Each clue box is sealed JSON `{"clear":[...],"foggy":[...]}` of about 80 bytes per player.

**Solution:** Binary encoding for clue boxes.

**Functions:** 
- `encodeClueBox(box: { clear: HushClue[]; foggy: HushClue[] }): Uint8Array` in `src/game/messages.ts`
- `decodeClueBox(bytes: Uint8Array): { ok: true; box: { clear: HushClue[]; foggy: HushClue[] } } | { ok: false; error: string }` in `src/game/messages.ts`

**Encoding format:**
- 1 byte: clear clue count (0–2)
- For each clear clue: 2 bytes max (kind in 2 bits, seats 3 bits each, one-of count embedded)
- 1 byte: foggy clue count (0–1)
- For each foggy clue: 2 bytes max (same encoding)

**Clue encoding (2 bytes per clue, 16-bit big-endian value):**
- Kind in bits 15-14 (top 2 bits), then fields in remaining bits
- **human (kind 0):** bits 15-14 = 00, bits 13-11 = 0, bits 10-8 = seat a
- **one-of (kind 1):** bits 15-14 = 01, bits 13-11 = count (2 or 3), bits 10-8 = id[0], bits 7-5 = id[1], bits 4-2 = id[2] (zero if count=2)
- **next-to (kind 2):** bits 15-14 = 10, bits 13-11 = 0, bits 10-8 = seat a
- **same-side (kind 3):** bits 15-14 = 11, bits 13-11 = 0, bits 10-8 = seat a, bits 7-5 = seat b

**Rules:**
- `decodeClueBox` never throws; returns `{ ok: false, error: string }` on bad bytes.
- Box with no clues (blackout target): 2 bytes (two zero count bytes).
- Double event (2 clear, 1 foggy): at most 2 + 2 + 2 + 1 + 2 = 9 bytes plaintext.
- Sealed with AES-GCM: plaintext + 16 B tag, so 9 + 16 = 25 bytes max per box.
- **Target size:** 8 players × (4 B fingerprint + 1 B length + 25 B sealed) = 240 bytes → 2 frames (fits).

**Integration:**
- `GhostSession.buildClue` calls `encodeClueBox(box)` before sealing, instead of `JSON.stringify(box)`.
- `PlayerSession.readClue` and `openClue` call `decodeClueBox(plaintext)` after unsealing, instead of `JSON.parse()`.
- Return shapes stay the same: `{ ok: true; clues: HushClue[] }`, so `src/app/multiplayer.ts` does not change.
- Add shared pure function `makeClueBox(state, seat, event, blackoutTarget, rng)` in `src/game/session.ts` (exported) that holds today's box rules (blackout target gets empty, double gives two clear and one foggy, normal one each). `buildClue` uses it. Spec 06 (Play alone) will reuse it.

**Tests:**
- Property test: `decodeClueBox(encodeClueBox(box)) === box` for any valid box covering every box shape the game makes: normal (1 clear, 1 foggy), double (2 clear, 1 foggy), blackout (0, 0), and every clue kind with seats 0..7 (fast-check, numRuns 50).
- Size test: build real messages using `GhostSession.create`, 8 (and 5) `PlayerSession` joins, `buildRoles()`, then `buildClue(1, null)` and `buildClue(1, 'double')`, and check the real byte length (`<= 240` for 8 players, `<= 160` for 5 players).
- Existing multiplayer and session tests keep passing unchanged (M1, M2, M4).

**Measure:** At 240 bytes for 8 players and 160 bytes for 5 players, air time at 'fast' drops to about 50 s for 8 players and 32 s for 5 players (3 passes). Still long, but playable. Switching to 'normal' (more reliable per field tests) gives 70 s for 8 players and 45 s for 5 players. This is the target.

## Out of scope

- **Broadcast carousel** (3 passes with new salt per repeat): implemented in `src/app/broadcast.ts` (see `examples/hello-sound.test.ts` and `src/app/play-alone.ts` for the pattern), not in `src/game/`.
- **UI rendering** (spec 08).
- **Audio modem and codec** (specs 01, 02).
- **Multiplayer controllers** (spec 11).
- **The Curse audio** (R36): ghost-like tones played by a Possessed phone are implemented in `src/app/` and `src/ui/`, not in pure game rules. The game module only tracks whether a clue was missed (curse detection, M4).
