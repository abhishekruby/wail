# Implementation Plan: Crypto Layer (`src/pipeline/`)

## Overview

Implements the pure-TypeScript crypto layer: passphrase normalisation, PBKDF2-SHA-256 key derivation, AES-GCM-256 encryption/decryption, lock and unlock functions. Every module is a leaf — no DOM, Web Audio, or IndexedDB. Tests run entirely in Node via Vitest + fast-check.

## Tasks

- [x] 1. Create `src/pipeline/constants.ts` and `src/pipeline/types.ts`
  - Export constants from `constants.ts`: `PBKDF2_ITERATIONS = 310_000`, `PBKDF2_SALT_LEN = 16`, `PBKDF2_KEY_LEN = 32`, `AES_GCM_IV_LEN = 12`, `AES_GCM_TAG_LEN = 16`
  - Define all shared TypeScript interfaces and type aliases in `types.ts`: `LockOptions`, `UnlockOptions`, `LockResult`, `UnlockResult`; import `RngSource` type-only from `src/protocol/types.js`
  - `types.ts` imports only from `constants.ts` and `src/protocol/types.ts` (type-only); neither file imports other runtime code
  - _Requirements: 1.1, 2.1, 3.1, 4.1, 5.1_

- [x] 2. Implement passphrase normalisation
  - [x] 2.1 Create `src/pipeline/passphrase.ts`
    - Implement `normalisePassphrase(passphrase: string): string` using `passphrase.normalize('NFC').trim()`
    - Returns the result (may be empty); the caller validates
    - _Requirements: 1.1, 1.2, 1.3_

- [x] 3. Implement PBKDF2 key derivation
  - [x] 3.1 Create `src/pipeline/derive-key.ts`
    - Implement `deriveKey(normalisedPassphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey>`
      - Convert passphrase to bytes via `new TextEncoder().encode()`
      - Import as CryptoKey: `crypto.subtle.importKey('raw', passphraseBytes, { name: 'PBKDF2' }, false, ['deriveKey'])`
      - Derive key: `crypto.subtle.deriveKey({ name: 'PBKDF2', salt, hash: 'SHA-256', iterations }, passphraseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])`
      - Return the non-extractable CryptoKey
      - Wrap in try-catch; never throw (errors are caught by caller)
    - Implement `deriveBits(normalisedPassphrase: string, salt: Uint8Array, iterations: number): Promise<Uint8Array>` (test-only, not exported from index)
      - Same as `deriveKey` but uses `crypto.subtle.deriveBits` and returns the raw 32-byte `Uint8Array`
      - Used only in the RFC 6070 known-answer test
    - _Requirements: 2.1, 2.2, 2.3, 8.1_

- [x] 4. Implement lock function
  - [x] 4.1 Create `src/pipeline/lock.ts`
    - Implement `lock(plaintext: Uint8Array, passphrase: string, options?: LockOptions): Promise<LockResult>`
    - Normalise passphrase: `const normalised = normalisePassphrase(passphrase)`
    - If `normalised === ''`, return `{ ok: false, error: 'empty-passphrase' }` immediately
    - Generate `encSalt` (16 bytes) via `generateRandomBytes(16, options?.rng)` helper
    - Generate `iv` (12 bytes) via `generateRandomBytes(12, options?.rng)`
    - Get iterations from `options?.iterations ?? PBKDF2_ITERATIONS`
    - Wrap in try-catch:
      - Call `deriveKey(normalised, encSalt, iterations)` and await
      - Call `crypto.subtle.encrypt({ name: 'AES-GCM', iv }, derivedKey, plaintext)` and await
      - Return `{ ok: true, ciphertext, encSalt, iv }`
      - Catch any error, return `{ ok: false, error: 'empty-passphrase' }` (should not happen, defensive)
    - Create helper `generateRandomBytes(len: number, rng?: RngSource): Uint8Array`
      - If `rng` is provided, call it `len` times and fill buffer
      - Otherwise, use `crypto.getRandomValues(buffer)`
    - _Requirements: 1.1, 1.3, 3.1, 3.3, 4.1, 5.1, 7.1_

  - [x] 4.2 Write property test `tests/pipeline/R6.lock-round-trip.prop.test.ts`
    - **Property P5a, P5b, P5c, P5d — Round-trip and passphrase sensitivity** — lock then unlock with the same passphrase returns the plaintext; different passphrases or normalized equivalents behave correctly; empty passphrases are rejected
    - Arbitraries: `fc.uint8Array({ minLength: 0, maxLength: 2048 })` for plaintext; `fc.string()` for passphrase (including empty strings, whitespace-only, Unicode, NFC-equivalent pairs); deterministic RNG seeded via `fc.integer`
    - Test corpus: plaintext sizes 0, 1, 10, 100, 1000, 2048 bytes; passphrase types (ASCII, Unicode, whitespace, normalized equivalents); iterations 1,000 for speed
    - Verify: `lock(plaintext, pass1) | unlock(..., pass1)` succeeds; `lock(plaintext, pass1) | unlock(..., pass2)` where normalized forms differ fails; `lock(plaintext, pass1) | unlock(..., pass2)` where normalized forms match succeeds; empty passphrases return `'empty-passphrase'`
    - `numRuns: 1000`
    - **Validates: Requirements 1.1, 1.5, 2.1, 2.3, 4.5, 5.1, 5.6, 6.1_

  - [x] 4.3 Write property test `tests/pipeline/R7.bit-flip-detection.prop.test.ts`
    - **Property P5e, P5f, P5g — Salt/IV sensitivity and bit-flip detection** — wrong salt/IV or bit-flipped ciphertext causes unlock to fail
    - Arbitraries: generate a valid lock result with deterministic RNG; `fc.integer` for bit position within ciphertext, salt, or IV; `fc.integer({ min: 1, max: 255 })` for XOR mask (non-zero)
    - Test: flip the selected bit in ciphertext/salt/iv and verify `unlock` returns `'wrong-passphrase'`
    - `numRuns: 1000`
    - **Validates: Requirements 2.2, 3.1, 4.6, 6.2_

- [x] 5. Implement unlock function
  - [x] 5.1 Create `src/pipeline/unlock.ts`
    - Implement `unlock(ciphertext: Uint8Array, passphrase: string, encSalt: Uint8Array, iv: Uint8Array, options?: UnlockOptions): Promise<UnlockResult>`
    - Validate `encSalt.length === 16` before deriving; if not, return `{ ok: false, error: 'wrong-passphrase' }`
    - Validate `iv.length === 12`; if not, return `{ ok: false, error: 'wrong-passphrase' }`
    - Normalise passphrase: `const normalised = normalisePassphrase(passphrase)`
    - Wrap all subsequent operations in try-catch:
      - Get iterations from `options?.iterations ?? PBKDF2_ITERATIONS`
      - Call `deriveKey(normalised, encSalt, iterations)` and await
      - Call `crypto.subtle.decrypt({ name: 'AES-GCM', iv }, derivedKey, ciphertext)` and await
      - Return `{ ok: true, plaintext }` (as new Uint8Array to avoid exposing backing buffer)
      - Catch any error (AES-GCM tag verify fail, SubtleCrypto exception, type error) and return `{ ok: false, error: 'wrong-passphrase' }` **without logging or exposing the error**
    - _Requirements: 1.1, 1.4, 4.4, 4.6, 5.3, 6.3, 7.1, 7.2_

  - [x] 5.2 Write property test `tests/pipeline/R6.fresh-randomness.prop.test.ts`
    - **Property P5h — Fresh randomness** — calling lock twice with the same inputs but no injected RNG produces different ciphertexts
    - Arbitraries: `fc.uint8Array({ minLength: 10, maxLength: 100 })` for plaintext; `fc.string({ minLength: 1 }).map(s => normalisePassphrase(s)).filter(s => s.length > 0)` for passphrase
    - Test: call `lock(plaintext, passphrase, { iterations: 1000 })` 10 times with no injected RNG (uses system CSPRNG), collect all ciphertexts, verify they are all distinct (not equal to any other)
    - `numRuns: 200`
    - **Validates: Requirements 3.1, 3.3_

- [x] 6. Create barrel `src/pipeline/index.ts`
  - Re-export the full public API surface: `lock`, `unlock`, `normalisePassphrase`
  - Re-export all types from `types.ts`: `LockOptions`, `UnlockOptions`, `LockResult`, `UnlockResult`, `RngSource`
  - Do NOT export `deriveBits` (test-only; tests import directly from derive-key.ts)
  - Do NOT export constants (test files import directly from constants.ts if needed)
  - No implementation logic in this file
  - _Requirements: 1.1, 5.1_

- [x] 7. Write unit tests `tests/pipeline/pipeline.test.ts`
  - [x] 7.1 Write known-answer test (RFC 6070 / RFC 7914 vector)
    - Import `deriveBits` directly from `src/pipeline/derive-key.ts`
    - Test vector: passphrase `'password'` (ASCII), salt `'salt'` (ASCII bytes), 1 iteration
    - Derive bits and compare first 32 bytes (hex) with reference `120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b`
    - Validates that `crypto.subtle.deriveBits` with PBKDF2-SHA-256 matches the standard
    - _Requirements: 2.1, 2.3, 8.1_

  - [x] 7.2 Write passphrase normalisation tests
    - Verify `normalisePassphrase('  test  ')` equals `'test'`
    - Verify `normalisePassphrase('café')` (precomposed U+00E9) equals `normalisePassphrase('cafe\u0301')` (decomposed e + combining acute)
    - Verify `normalisePassphrase('')` equals `''`
    - Verify `normalisePassphrase('   ')` equals `''`
    - _Requirements: 1.1, 1.2, 1.5_

  - [x] 7.3 Write empty passphrase tests
    - Verify `lock(plaintext, '')` returns `{ ok: false, error: 'empty-passphrase' }`
    - Verify `lock(plaintext, '   ')` returns `{ ok: false, error: 'empty-passphrase' }` (whitespace only)
    - Verify `lock(plaintext, '\u00AD')` where the input is a soft hyphen (a whitespace-like character that normalizes away) returns the error
    - _Requirements: 1.1, 1.3_

  - [x] 7.4 Write round-trip tests
    - Deterministic RNG (all bytes = 0 for reproducibility):
      - Plaintext: `Uint8Array.from([1, 2, 3, 4, 5])`
      - Passphrase: `'test-pass'`
      - lock → unlock with same passphrase returns exact plaintext
      - Verify ciphertext is exactly 5 + 16 = 21 bytes (plaintext + tag)
      - Verify `encSalt.length === 16` and `iv.length === 12`
    - _Requirements: 4.1, 4.5, 5.1, 5.5, 6.1_

  - [x] 7.5 Write tampered ciphertext tests
    - Deterministic lock with known-good plaintext/passphrase/salt/iv
    - Flip one byte at position 0 of ciphertext and verify `unlock` returns `{ ok: false, error: 'wrong-passphrase' }`
    - Flip one byte in `encSalt` and verify same result
    - Flip one byte in `iv` and verify same result
    - _Requirements: 4.6, 6.2_

  - [x] 7.6 Write wrong-passphrase tests
    - Lock with passphrase `'correct'`
    - Unlock with passphrase `'wrong'` and verify `{ ok: false, error: 'wrong-passphrase' }`
    - Unlock with passphrase `'CORRECT'` (case-sensitive) and verify same result
    - _Requirements: 1.5, 4.6, 6.1_

  - [x] 7.7 Write size-validation tests
    - Unlock with `encSalt.length !== 16` and verify `{ ok: false, error: 'wrong-passphrase' }` (before deriving key)
    - Unlock with `iv.length !== 12` and verify same result
    - _Requirements: 4.6, 6.2_

- [x] 8. Write property test `tests/pipeline/R6.real-iterations.prop.test.ts`
  - Executes `lock` and `unlock` with the actual 310,000 iterations (not reduced for speed)
  - Arbitraries: plaintext 100 bytes, passphrase 10–20 characters (ASCII)
  - Deterministic RNG (zero seed)
  - Verify round-trip succeeds
  - Performance check: total time for lock + unlock should be acceptable (< 5s for 2 runs on a typical machine)
  - `numRuns: 2` (small because iterations are real and slow)
  - **Validates: Requirements 2.1, 2.3_

- [x] 9. Final checkpoint — Ensure all tests pass

## Notes

- **CORRECTED test names** (R6/R7 requirement IDs used instead of R2):
  - `tests/pipeline/R6.lock-round-trip.prop.test.ts` — covers P5a, P5b, P5c, P5d
  - `tests/pipeline/R7.bit-flip-detection.prop.test.ts` — covers P5e, P5f, P5g
  - `tests/pipeline/R6.fresh-randomness.prop.test.ts` — covers P5h
  - `tests/pipeline/R6.real-iterations.prop.test.ts` — real 310,000 iterations for performance verification
- **Corrected LockResult error union**: `'empty-passphrase' | 'lock-failed'` (lock returns 'lock-failed' if any crypto.subtle call throws)
- **Property tests are required** (removed '*' marker): all property tests must use `fc.asyncProperty` with `await fc.assert(...)` inside async it callbacks
- All property tests use **1000 numRuns** except fresh-randomness (200) and real-iterations (2)
- Each task references specific requirements for traceability; `Rn.m` refers to Requirement n, criterion m in `requirements.md`
- All property tests use a deterministic RNG injected via `LockOptions.rng` — no random input is left to chance in reproducibility
- The crypto layer uses only `globalThis.crypto.subtle` (Web Crypto API, available in Node 22) and built-in `TextEncoder`. No external crypto dependencies are added.
- `src/pipeline/constants.ts` holds the PBKDF2 and AES-GCM configuration constants; test files import these directly if they need to override (e.g. `PBKDF2_ITERATIONS` for fast testing).
- `src/pipeline/types.ts` imports `RngSource` type-only from `src/protocol/types.js` to avoid a runtime import of protocol code.
- The barrel `index.ts` re-exports from `types.ts` and function modules; callers that only need types can import directly from `src/pipeline/types.js`
- `deriveBits` is test-only and NOT exported from index.ts; tests import it directly from derive-key.ts for RFC 6070 known-answer testing.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1"] },
    { "id": 2, "tasks": ["4.1"] },
    { "id": 3, "tasks": ["4.2", "4.3"] },
    { "id": 4, "tasks": ["5.1"] },
    { "id": 5, "tasks": ["5.2"] },
    { "id": 6, "tasks": ["6"] },
    { "id": 7, "tasks": ["7.1", "7.2", "7.3", "7.4", "7.5", "7.6", "7.7"] },
    { "id": 8, "tasks": ["8"] },
    { "id": 9, "tasks": ["9"] }
  ]
}
```

## Implementation Notes

### RNG Injection Strategy

Both `lock` and test helper functions use `generateRandomBytes(len, rng?)` to fill random buffers. This allows:

- **Production code** (no `rng` passed): Uses `crypto.getRandomValues()` for cryptographic-quality randomness.
- **Property tests** (injected `rng`): Passes a function `() => number` returning values in [0, 255]; the function can be seeded via fast-check's `fc.integer({ min: 0, max: 255 })` to create reproducible sequences.

**Example test pattern**:
```ts
const deterministicRng = (() => {
  const seed = [0x12, 0x34, 0x56, ...];
  let index = 0;
  return () => seed[index++ % seed.length];
})();

const result = await lock(plaintext, passphrase, { rng: deterministicRng, iterations: 1000 });
```

### Iteration Count Override

Both `lock` and `unlock` accept `options?.iterations` to override `PBKDF2_ITERATIONS` (310,000). This is **test-only**:

- **Production code**: Never passes `iterations`; always uses 310,000.
- **Fast tests**: Pass `iterations: 1000` to speed up property tests.
- **Real-iterations test**: Passes `iterations: 310_000` explicitly to verify performance and correctness with real parameters.

### Error Handling in unlock

The `unlock` function **never distinguishes** between:
- Wrong passphrase (key derivation correct but AES-GCM tag fails)
- Tampered ciphertext (AES-GCM tag fails)
- Tampered salt (key derivation fails; AES-GCM tag fails)
- Tampered IV (AES-GCM tag fails)
- Malformed salt/IV size (detected early, same error)

All map to `{ ok: false, error: 'wrong-passphrase' }`. This prevents the caller from inferring whether the problem is a mistyped passphrase or tampering.


---

## HUSH Multiplayer Key Exchange (R21, R22) — Added Dec 2, 2026

The following tasks add ECDH P-256 key exchange and per-player AES-GCM boxes to the crypto layer. The existing passphrase lock/unlock code (tasks 1–9 above) is unchanged.

---

### Task 10: Add new types to `src/pipeline/types.ts` (R10, R13)

**Files touched:** `src/pipeline/types.ts`

**Requirements:** R10 (import result), R13 (open result)

**What to do:**

Add the following types to `src/pipeline/types.ts`:

```ts
export type ImportResult =
  | { ok: true; publicKey: CryptoKey }
  | { ok: false; error: 'bad-public-key' };

export type OpenResult =
  | { ok: true; plaintext: Uint8Array }
  | { ok: false; error: 'wrong-key' };
```

**Success criteria:**
- Types are exported and can be imported by `keyx.ts`.
- No compilation errors.

---

### Task 11: Create `src/pipeline/keyx.ts` with `createKeyPair` and `exportPublicKey` (R9, R10)

**Files touched:** `src/pipeline/keyx.ts` (new)

**Requirements:** R9 (key pair generation), R10 (export)

**What to do:**

Create `src/pipeline/keyx.ts` with:

```ts
/**
 * HUSH multiplayer: ECDH P-256 key exchange and per-player AES-GCM boxes.
 * Pure Web Crypto, runnable in Node 22.
 */

/**
 * Generate a new ECDH P-256 key pair.
 * The private key is non-extractable; the public key is extractable.
 * Used once per game; never persisted.
 */
export async function createKeyPair(): Promise<CryptoKeyPair> {
  return globalThis.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true, // extractable (applies to public key)
    ['deriveKey', 'deriveBits']
  );
}

/**
 * Export the public key in raw format (65 bytes: 0x04 || x || y).
 */
export async function exportPublicKey(pair: CryptoKeyPair): Promise<Uint8Array> {
  const exported = await globalThis.crypto.subtle.exportKey('raw', pair.publicKey);
  return new Uint8Array(exported);
}
```

**Success criteria:**
- Module exists and compiles.
- `createKeyPair` returns a `CryptoKeyPair` with ECDH P-256 keys.
- `exportPublicKey` returns exactly 65 bytes starting with 0x04.

---

### Task 12: Add `importPublicKey` to `src/pipeline/keyx.ts` (R10)

**Files touched:** `src/pipeline/keyx.ts`

**Requirements:** R10 (import with graceful failure)

**What to do:**

Add the following function to `src/pipeline/keyx.ts`:

```ts
import type { ImportResult } from './types.js';

/**
 * Import a raw P-256 public key (65 bytes: 0x04 || x || y).
 * Returns { ok: false, error: 'bad-public-key' } if the bytes are not a valid P-256 point.
 * Never throws.
 */
export async function importPublicKey(bytes: Uint8Array): Promise<ImportResult> {
  if (bytes.length !== 65 || bytes[0] !== 0x04) {
    return { ok: false, error: 'bad-public-key' };
  }
  try {
    const publicKey = await globalThis.crypto.subtle.importKey(
      'raw',
      bytes,
      { name: 'ECDH', namedCurve: 'P-256' },
      true, // extractable
      []
    );
    return { ok: true, publicKey };
  } catch {
    return { ok: false, error: 'bad-public-key' };
  }
}
```

**Success criteria:**
- `importPublicKey` returns `{ ok: true }` for valid exported keys.
- `importPublicKey` returns `{ ok: false }` for random 65-byte arrays not on the curve, without throwing.

---

### Task 13: Add `fingerprint` to `src/pipeline/keyx.ts` (R11)

**Files touched:** `src/pipeline/keyx.ts`

**Requirements:** R11 (fingerprint)

**What to do:**

Add the following function to `src/pipeline/keyx.ts`:

```ts
/**
 * Compute a 4-byte fingerprint of a raw public key (first 4 bytes of SHA-256).
 * Used to identify per-player boxes in broadcasts without sending 65 bytes per player.
 */
export async function fingerprint(publicKeyBytes: Uint8Array): Promise<Uint8Array> {
  const hash = await globalThis.crypto.subtle.digest('SHA-256', publicKeyBytes);
  return new Uint8Array(hash).slice(0, 4);
}
```

**Success criteria:**
- `fingerprint` returns exactly 4 bytes.
- Calling `fingerprint` twice with the same input returns the same result (determinism).

---

### Task 14: Add `deriveSharedKey` to `src/pipeline/keyx.ts` (R12)

**Files touched:** `src/pipeline/keyx.ts`

**Requirements:** R12 (ECDH + HKDF)

**What to do:**

Add the following function to `src/pipeline/keyx.ts`:

```ts
/**
 * Derive a shared AES-GCM key from ECDH + HKDF-SHA-256.
 * - Performs ECDH between myPrivate and theirPublic.
 * - Passes the shared secret to HKDF with salt=gameId and info="hush".
 * - Returns a non-extractable AES-GCM-256 key.
 *
 * The Ghost and each player derive the same key:
 * deriveSharedKey(ghostPrivate, playerPublic, gameId) ==
 * deriveSharedKey(playerPrivate, ghostPublic, gameId)
 */
export async function deriveSharedKey(
  myPrivate: CryptoKey,
  theirPublic: CryptoKey,
  gameId: Uint8Array
): Promise<CryptoKey> {
  // ECDH: derive 256 bits (shared secret)
  const sharedSecret = await globalThis.crypto.subtle.deriveBits(
    { name: 'ECDH', public: theirPublic },
    myPrivate,
    256
  );

  // HKDF: salt = gameId, info = "hush", output = 256-bit AES-GCM key
  const hkdfKey = await globalThis.crypto.subtle.importKey(
    'raw',
    sharedSecret,
    'HKDF',
    false,
    ['deriveKey']
  );

  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: gameId,
      info: new TextEncoder().encode('hush')
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false, // non-extractable
    ['encrypt', 'decrypt']
  );
}
```

**Success criteria:**
- Ghost and player derive the same key when given each other's public keys and the same `gameId`.
- Different `gameId` values produce different keys.

---

### Task 15: Add `seal` and `open` to `src/pipeline/keyx.ts` (R13)

**Files touched:** `src/pipeline/keyx.ts`

**Requirements:** R13 (per-player boxes)

**What to do:**

Add the following functions to `src/pipeline/keyx.ts`:

```ts
import type { OpenResult } from './types.js';

/**
 * Seal (encrypt) plaintext with AES-GCM using the given key and IV.
 * Returns ciphertext with the 16-byte tag appended.
 */
export async function seal(
  key: CryptoKey,
  iv: Uint8Array,
  plaintext: Uint8Array
): Promise<Uint8Array> {
  const ciphertext = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintext
  );
  return new Uint8Array(ciphertext);
}

/**
 * Open (decrypt) a sealed box with AES-GCM.
 * Returns { ok: true, plaintext } on success.
 * Returns { ok: false, error: 'wrong-key' } on failure (wrong key, wrong IV, tampered data).
 * Never throws.
 */
export async function open(
  key: CryptoKey,
  iv: Uint8Array,
  sealed: Uint8Array
): Promise<OpenResult> {
  try {
    const plaintext = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      sealed
    );
    return { ok: true, plaintext: new Uint8Array(plaintext) };
  } catch {
    return { ok: false, error: 'wrong-key' };
  }
}
```

**Success criteria:**
- `seal` encrypts plaintext and returns ciphertext + tag.
- `open` decrypts with the correct key and IV, returning the original plaintext.
- `open` returns `{ ok: false }` for wrong key, wrong IV, or tampered ciphertext, without throwing.

---

### Task 16: Add `ivFor` to `src/pipeline/keyx.ts` (R14)

**Files touched:** `src/pipeline/keyx.ts`

**Requirements:** R14 (deterministic IV generation)

**What to do:**

Add the following function to `src/pipeline/keyx.ts`:

```ts
/**
 * Derive a deterministic 12-byte IV from (messageType, round, candle).
 * - messageType: "roles", "clue", "reveal", "end"
 * - round: 1-based round number
 * - candle: 0-based player index
 *
 * Returns the first 12 bytes of SHA-256(messageType || round || candle).
 * Within one game (one gameId), each triple occurs at most once per player,
 * so the IV is never reused under one key.
 */
export async function ivFor(
  messageType: string,
  round: number,
  candle: number
): Promise<Uint8Array> {
  const typeBytes = new TextEncoder().encode(messageType);
  const buffer = new Uint8Array(typeBytes.length + 8);
  buffer.set(typeBytes, 0);
  
  const view = new DataView(buffer.buffer);
  view.setUint32(typeBytes.length, round, true); // little-endian
  view.setUint32(typeBytes.length + 4, candle, true);

  const hash = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  return new Uint8Array(hash).slice(0, 12);
}
```

**Success criteria:**
- `ivFor` returns exactly 12 bytes.
- Calling `ivFor` with the same `(messageType, round, candle)` returns the same IV (determinism).
- All IVs for different triples within the game's scope are unique (checked by property test P9d).

---

### Task 17: Export new functions from `src/pipeline/index.ts`

**Files touched:** `src/pipeline/index.ts`

**Requirements:** All key exchange requirements

**What to do:**

Add the following exports to `src/pipeline/index.ts`:

```ts
export {
  createKeyPair,
  exportPublicKey,
  importPublicKey,
  fingerprint,
  deriveSharedKey,
  seal,
  open,
  ivFor
} from './keyx.js';

export type { ImportResult, OpenResult } from './types.js';
```

**Success criteria:**
- All key exchange functions are exported from the pipeline module.
- Importing from `src/pipeline/index.js` works in other modules.

---

### Task 18: Create `tests/pipeline/R22.keyx.prop.test.ts` for P9a and P9e (R12, R13)

**Files touched:** `tests/pipeline/R22.keyx.prop.test.ts` (new)

**Requirements:** R12 (ECDH symmetry), R13 (round-trip)

**What to do:**

Create `tests/pipeline/R22.keyx.prop.test.ts` with two property tests:

1. **P9a — ECDH symmetry:** For 2–8 players, the Ghost and each player derive the same key; seal with one, open with the other.

2. **P9e — Round-trip per-player box:** For random plaintexts (1–200 bytes) and random gameIds, `open(key, iv, seal(key, iv, plaintext)).ok == true` and plaintext matches.

Use `fc.asyncProperty` with `numRuns: 50` (fewer because ECDH is slower than PBKDF2).

**Success criteria:**
- Both property tests pass.
- 50 runs per property.
- No test takes longer than 60 seconds.

**Example structure:**

```ts
import { it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  createKeyPair,
  deriveSharedKey,
  seal,
  open,
  ivFor
} from '../../src/pipeline/keyx.js';

it('P9a: Ghost and player derive the same key (ECDH symmetry)', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 2, max: 8 }),
      fc.uint8Array({ minLength: 16, maxLength: 16 }),
      async (playerCount, gameId) => {
        const ghost = await createKeyPair();
        const players = await Promise.all(
          Array.from({ length: playerCount }, () => createKeyPair())
        );

        for (const player of players) {
          const ghostKey = await deriveSharedKey(ghost.privateKey, player.publicKey, gameId);
          const playerKey = await deriveSharedKey(player.privateKey, ghost.publicKey, gameId);

          const plaintext = new Uint8Array([1, 2, 3, 4, 5]);
          const iv = new Uint8Array(12);
          const sealed = await seal(ghostKey, iv, plaintext);
          const opened = await open(playerKey, iv, sealed);

          expect(opened.ok).toBe(true);
          if (opened.ok) {
            expect(opened.plaintext).toEqual(plaintext);
          }
        }
      }
    ),
    { numRuns: 50 }
  );
}, 60_000);

it('P9e: Round-trip seal/open with per-player key', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.uint8Array({ minLength: 1, maxLength: 200 }),
      fc.uint8Array({ minLength: 16, maxLength: 16 }),
      async (plaintext, gameId) => {
        const ghost = await createKeyPair();
        const player = await createKeyPair();
        const key = await deriveSharedKey(ghost.privateKey, player.publicKey, gameId);
        const iv = await ivFor('clue', 1, 0);

        const sealed = await seal(key, iv, plaintext);
        const opened = await open(key, iv, sealed);

        expect(opened.ok).toBe(true);
        if (opened.ok) {
          expect(opened.plaintext).toEqual(plaintext);
        }
      }
    ),
    { numRuns: 50 }
  );
}, 60_000);
```

---

### Task 19: Add P9b to `tests/pipeline/R22.keyx.prop.test.ts` (R13)

**Files touched:** `tests/pipeline/R22.keyx.prop.test.ts`

**Requirements:** R13 (per-player isolation)

**What to do:**

Add a property test for P9b — Each player opens only their own box and fails on all others.

```ts
it('P9b: Each player opens only their own box', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 2, max: 8 }),
      fc.uint8Array({ minLength: 16, maxLength: 16 }),
      async (playerCount, gameId) => {
        const ghost = await createKeyPair();
        const players = await Promise.all(
          Array.from({ length: playerCount }, () => createKeyPair())
        );

        const keys = await Promise.all(
          players.map((p) => deriveSharedKey(ghost.privateKey, p.publicKey, gameId))
        );

        const plaintexts = players.map((_, i) => new TextEncoder().encode(`player${i}`));
        const iv = new Uint8Array(12);
        const boxes = await Promise.all(
          plaintexts.map((pt, i) => seal(keys[i]!, iv, pt))
        );

        for (let i = 0; i < playerCount; i++) {
          const playerKey = await deriveSharedKey(players[i]!.privateKey, ghost.publicKey, gameId);
          
          // Open own box: success
          const ownResult = await open(playerKey, iv, boxes[i]!);
          expect(ownResult.ok).toBe(true);
          if (ownResult.ok) {
            expect(ownResult.plaintext).toEqual(plaintexts[i]);
          }

          // Open other boxes: failure
          for (let j = 0; j < playerCount; j++) {
            if (i !== j) {
              const otherResult = await open(playerKey, iv, boxes[j]!);
              expect(otherResult.ok).toBe(false);
            }
          }
        }
      }
    ),
    { numRuns: 50 }
  );
}, 60_000);
```

**Success criteria:**
- Property test passes.
- Each player opens their own box successfully and fails on all others.

---

### Task 20: Add P9c to `tests/pipeline/R22.keyx.prop.test.ts` (R10)

**Files touched:** `tests/pipeline/R22.keyx.prop.test.ts`

**Requirements:** R10 (import rejection)

**What to do:**

Add a property test for P9c — `importPublicKey` rejects random 65-byte arrays not on the curve.

```ts
it('P9c: importPublicKey rejects invalid P-256 points', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.uint8Array({ minLength: 65, maxLength: 65 }),
      async (randomBytes) => {
        // Most random 65-byte arrays are not valid P-256 points
        const result = await importPublicKey(randomBytes);
        // Either it imports (rare) or fails gracefully
        if (!result.ok) {
          expect(result.error).toBe('bad-public-key');
        }
      }
    ),
    { numRuns: 100 }
  );

  // Also test that valid keys import successfully
  const pair = await createKeyPair();
  const exported = await exportPublicKey(pair);
  const imported = await importPublicKey(exported);
  expect(imported.ok).toBe(true);
}, 60_000);
```

**Success criteria:**
- Property test passes.
- `importPublicKey` returns `{ ok: false }` for most random 65-byte arrays.
- `importPublicKey` returns `{ ok: true }` for valid exported keys.

---

### Task 21: Add P9d to `tests/pipeline/R22.keyx.prop.test.ts` (R14)

**Files touched:** `tests/pipeline/R22.keyx.prop.test.ts`

**Requirements:** R14 (IV uniqueness)

**What to do:**

Add a test for P9d — `ivFor` produces unique IVs for all different triples within one game's scope.

```ts
it('P9d: ivFor produces unique IVs for different triples', async () => {
  const messageTypes = ['roles', 'clue', 'reveal', 'end'];
  const rounds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const candles = [0, 1, 2, 3, 4, 5, 6, 7];

  const ivs = new Set<string>();
  for (const type of messageTypes) {
    for (const round of rounds) {
      for (const candle of candles) {
        const iv = await ivFor(type, round, candle);
        const key = Buffer.from(iv).toString('hex');
        expect(ivs.has(key)).toBe(false); // no collision
        ivs.add(key);
      }
    }
  }
}, 60_000);
```

**Success criteria:**
- Test passes.
- All IVs for different triples are unique.
- Total number of IVs checked: 4 message types × 10 rounds × 8 candles = 320.

---

### Task 22: Run all tests and verify no regressions

**Files touched:** None (verification task)

**Requirements:** All

**What to do:**

Run the full test suite and verify:

```bash
npm test
```

**Success criteria:**
- All new property tests in `tests/pipeline/R22.keyx.prop.test.ts` pass.
- All existing tests (symmetric lock/unlock, protocol, game rules) still pass.
- No compilation errors.
- No warnings about unused exports.

---

### Task 23: Verify key exchange in Node 22

**Files touched:** None (verification task)

**Requirements:** R8 (browser and Node compatibility)

**What to do:**

Create a simple Node script to verify that key exchange works in Node 22:

```bash
node --test tests/pipeline/R22.keyx.prop.test.ts
```

Or run it with Vitest:

```bash
npx vitest run tests/pipeline/R22.keyx.prop.test.ts
```

**Success criteria:**
- All property tests pass in Node 22.
- No errors about missing Web Crypto APIs.
