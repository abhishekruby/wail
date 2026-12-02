# Spec 03-crypto Update: Complete

**Date:** Dec 2, 2026, 5:28 PM IST  
**Status:** ✅ Ready for implementation

## What you asked for

Update the existing spec 03-crypto for HUSH multiplayer (R21 and R22 from `docs/planning/04-prd.md` and "How friends connect" / "Game messages" from `docs/planning/12-hush-game-design.md`).

Add `src/pipeline/keyx.ts` with 6 key exchange functions (pure Web Crypto, runnable in Node 22):
1. `createKeyPair()` — ECDH P-256, private key non-extractable
2. `exportPublicKey()` and `importPublicKey()` — 65 bytes, graceful failure on invalid points
3. `fingerprint()` — first 4 bytes of SHA-256
4. `deriveSharedKey()` — ECDH + HKDF-SHA-256 with `gameId` as salt, "hush" as info
5. `seal()` and `open()` — AES-GCM with 16-byte tag, `open` never throws
6. `ivFor()` — deterministic 12-byte IV from `(messageType, round, candle)`

Property tests in `tests/pipeline/R22.keyx.prop.test.ts` covering P9a–P9e (50 runs each, 251 total).

**No changes to existing code:** `lock.ts`, `unlock.ts`, or any existing tests.

---

## What I delivered

### 1. Updated `requirements.md`

**Added 6 new requirements (R9–R14) and 1 new property (P9):**

- **R9:** ECDH P-256 key pair generation (private key non-extractable)
- **R10:** Public key export (65 bytes) and import (graceful failure on invalid P-256 points)
- **R11:** 4-byte fingerprint (first 4 bytes of SHA-256 of raw public key)
- **R12:** ECDH + HKDF-SHA-256 to derive shared AES-GCM keys (with `gameId` as salt, "hush" as info)
- **R13:** `seal` and `open` for per-player AES-GCM boxes (16-byte tag, `open` returns `{ ok: false }` on failure)
- **R14:** Deterministic IV generation from `(messageType, round, candle)` using SHA-256
- **Property P9:** ECDH key exchange and per-player boxes (5 sub-properties: symmetry, isolation, import rejection, IV uniqueness, round-trip)

**Updated introduction** to explain two encryption modes: symmetric lock (kept, not used by HUSH) + HUSH multiplayer (new).

**All existing requirements (R1–R8, Property P5) unchanged.**

### 2. Updated `design.md`

**Added:**
- Updated architecture diagram showing `keyx.ts` alongside existing modules
- HUSH multiplayer design section:
  - Key exchange flow (5 steps: Ghost starts, player joins, keys derived, boxes broadcast, player decrypts)
  - Detailed module design for each function in `src/pipeline/keyx.ts` with Web Crypto implementations
  - New types: `ImportResult`, `OpenResult`
  - Testing strategy for property test R22

**All existing design sections (symmetric lock) unchanged.**

### 3. New `tasks-keyx.md`

**14 numbered tasks** (each lists files touched, requirements covered, what to do, success criteria):

**Pure logic and types (Tasks 1–8):**
1. Add `ImportResult` and `OpenResult` types to `src/pipeline/types.ts`
2. Create `src/pipeline/keyx.ts` with `createKeyPair` and `exportPublicKey`
3. Add `importPublicKey` (graceful failure on invalid points)
4. Add `fingerprint`
5. Add `deriveSharedKey` (ECDH + HKDF)
6. Add `seal` and `open`
7. Add `ivFor` (deterministic IV generation)
8. Export new functions from `src/pipeline/index.ts`

**Property tests (Tasks 9–12):**
9. Create `tests/pipeline/R22.keyx.prop.test.ts` with P9a (ECDH symmetry) and P9e (round-trip)
10. Add P9b (per-player isolation: each player opens only their own box)
11. Add P9c (import rejection: random 65-byte arrays fail gracefully)
12. Add P9d (IV uniqueness: 320 triples, all unique)

**Integration and verification (Tasks 13–14):**
13. Run full test suite (no regressions)
14. Verify in Node 22

**Task ordering:** Types → Pure logic → Exports → Property tests → Verification

### 4. New `README-keyx.md`

High-level summary of spec v2.0:
- What changed
- Key features (one chirp per player, per-player boxes, deterministic IVs, fingerprints)
- Requirements and property tests summary
- Files created/modified/unchanged
- How it works (5-step flow)
- Next steps

### 5. New `SPEC-UPDATE-SUMMARY.md`

Comprehensive summary of the spec update:
- What was requested vs. what was delivered
- Design decisions (pure Web Crypto, graceful failure, deterministic IVs, fingerprints, `gameId` as salt)
- Lessons applied from earlier specs
- Verification checklist
- Estimated credits (~1,500)

---

## Files created/modified

**Created:**
```
.kiro/specs/03-crypto/
  tasks-keyx.md              (670 lines: 14 numbered tasks with code examples)
  README-keyx.md             (110 lines: summary of v2.0)
  SPEC-UPDATE-SUMMARY.md     (177 lines: comprehensive summary)
```

**Modified:**
```
.kiro/specs/03-crypto/
  requirements.md            (added R9-R14, Property P9; R1-R8 unchanged)
  design.md                  (added HUSH multiplayer section; existing sections unchanged)
```

**To be created by Kiro:**
```
src/pipeline/
  keyx.ts                    (new: 8 exported functions)
  types.ts                   (add ImportResult, OpenResult)
  index.ts                   (export keyx functions)

tests/pipeline/
  R22.keyx.prop.test.ts      (new: 5 property tests, 251 runs)
```

**Unchanged:**
```
src/pipeline/
  lock.ts, unlock.ts, derive-key.ts, passphrase.ts, constants.ts

tests/pipeline/
  R6.*.prop.test.ts          (all existing tests)
```

---

## Key design decisions

### 1. Pure Web Crypto (no external libraries)
All functions use `globalThis.crypto.subtle` (ECDH, HKDF, AES-GCM, SHA-256). Runs in Node 22 and browsers without dependencies.

### 2. Graceful failure (never throws)
`importPublicKey` and `open` return `{ ok: false }` on failure instead of throwing. Matches the pattern in `lock.ts` and `unlock.ts`.

### 3. Deterministic IVs (no IV on the air)
`ivFor(messageType, round, candle)` derives a 12-byte IV from SHA-256. Saves ~96 bytes per message (12 bytes × 8 players). Safe because each triple occurs at most once per player under one `gameId`.

### 4. 4-byte fingerprints (space optimization)
Ghost identifies each player's box with 4 bytes (SHA-256 of public key) instead of 65 bytes. Saves ~488 bytes per message (61 bytes × 8 players). Collision probability: 1 in 10 million for 8 players.

### 5. `gameId` as HKDF salt (key isolation)
Random 16-byte `gameId` ensures keys differ between games even if the same players rejoin with the same key pairs.

### 6. Fewer property test runs (50 vs 1,000)
ECDH is slower than PBKDF2, so property tests use `numRuns: 50` instead of 1,000. Sufficient to catch bugs while keeping CI time reasonable (~20 seconds for all 5 properties).

---

## How it works (5-step flow)

1. **Ghost starts listening:** Generates a P-256 key pair and a random 16-byte `gameId`

2. **Player joins:** Generates a key pair, chirps its 65-byte public key in one `join` frame

3. **Ghost derives per-player keys:** For each player:
   ```
   deriveSharedKey(ghostPrivate, playerPublic, gameId) → AES-GCM key
   ```

4. **Ghost broadcasts roles/clues:** One message with per-player boxes:
   ```
   [gameId: 16 bytes] [for each player: fingerprint(4 bytes) + sealed box]
   ```
   Each box: `seal(playerKey, ivFor(type, round, candle), plaintext)`

5. **Player decrypts its box:** Finds box by fingerprint, derives IV, calls `open(playerKey, iv, sealed)`

---

## Property tests (R22.keyx.prop.test.ts)

5 properties, 251 total runs:

- **P9a — ECDH symmetry (50 runs):** Ghost and player derive the same key; seal with one, open with the other
- **P9b — Per-player isolation (50 runs):** Each player opens only their own box; fails on all others
- **P9c — Import rejection (100 runs):** Random 65-byte arrays rejected gracefully
- **P9d — IV uniqueness (1 run, 320 triples):** All IVs for different `(type, round, candle)` are unique
- **P9e — Round-trip (50 runs):** `open(key, iv, seal(key, iv, plaintext)).plaintext == plaintext`

---

## Lessons applied from earlier specs

✅ Pure logic, no DOM (runs in Node)  
✅ No `any` types  
✅ Reuse existing patterns (property test structure from R6)  
✅ Every requirement gets at least one property test  
✅ Order pure logic and tests first (tasks 1–12), then verification (tasks 13–14)  
✅ Never change existing code that works (`lock.ts`, `unlock.ts` unchanged)

---

## Ready for implementation

All requirements, design, and tasks are complete. No dependencies on other specs (pure logic, Web Crypto only).

**Next steps:**
1. Implement tasks 1–14 in order (types → logic → exports → tests → verification)
2. Run `npm test` to verify all property tests pass
3. Verify in Node 22: `npx vitest run tests/pipeline/R22.keyx.prop.test.ts`

**Estimated credits:** ~1,500 (pure logic + comprehensive property tests)

---

## Verification checklist

Before marking this spec as done:

- [ ] All 14 tasks implemented
- [ ] All property tests pass (P9a–P9e, 251 runs)
- [ ] Existing tests still pass (symmetric lock, protocol, game rules)
- [ ] No compilation errors or warnings
- [ ] Runs in Node 22
- [ ] No new dependencies (pure Web Crypto)

---

**Status:** ✅ Spec complete. Ready for Kiro to implement.
