# Requirements Document

## Introduction

The crypto layer (`src/pipeline/`) provides two modes of encryption:

1. **Symmetric lock (passphrase-based)**: PBKDF2-SHA-256 key derivation (310,000 iterations, 16-byte random salt per message) + AES-GCM-256 authenticated encryption with a 12-byte random IV. Used by the old Wail disaster-broadcast feature (kept in the engine, not used by HUSH).

2. **HUSH multiplayer (public-key exchange)**: ECDH P-256 key exchange + HKDF-SHA-256 + AES-GCM-256 per-player boxes for secret roles and clues over a public sound channel. This is the new requirement for R21 and R22.

The layer is pure TypeScript with no DOM or Web Audio dependencies, runs deterministically in Node and browsers via `globalThis.crypto.subtle`, and supports injectable randomness and iteration-count configuration for property testing.

Sources of truth: `docs/planning/04-prd.md` (R6, R7, R21, R22), `docs/planning/12-hush-game-design.md` (sections "How friends connect" and "Game messages"), `.kiro/steering/protocol.md` (manifest fields `enc_salt` and `iv`), `.kiro/steering/tech.md` (Web Crypto and PBKDF2 details).

---

## Glossary

- **Passphrase**: A human-entered string, normalised with Unicode NFC and trimmed of leading/trailing whitespace before key derivation. It is never stored or logged. If empty after trimming, it is rejected.
- **PBKDF2-SHA-256**: Password-Based Key Derivation Function 2 using HMAC-SHA-256. Default iteration count: 310,000. The result is a 32-byte key.
- **enc_salt**: A 16-byte random value used as the salt for PBKDF2. Generated fresh for each locked message and stored unencrypted in the manifest so the receiver can derive the same key.
- **IV (Initialisation Vector)**: A 12-byte random value used as the nonce for AES-GCM. Generated fresh for each locked message and stored unencrypted in the manifest.
- **AES-GCM-256**: AES in Galois/Counter Mode with a 256-bit key. Provides both confidentiality and authenticity; the tag is 16 bytes and is verified automatically on decryption.
- **Ciphertext**: The encrypted output from AES-GCM, with the 16-byte authentication tag appended. Its length is plaintext.length + 16; the tag travels inside these ciphertext bytes and is verified on decrypt.
- **Tag**: The 16-byte authentication tag produced by AES-GCM. If decryption is attempted with wrong key or tampered ciphertext, the tag fails to verify and an error is raised. Wail catches this error and returns a structured failure result instead of throwing.
- **lock(plaintext, passphrase, options?)**: Async function that derives a key from the passphrase, generates fresh salt and IV, and returns the ciphertext with metadata. Never throws; returns a result type.
- **unlock(ciphertext, passphrase, encSalt, iv, options?)**: Async function that derives the same key, attempts AES-GCM decryption, and returns `{ ok: true, plaintext }` on success or `{ ok: false, error: 'wrong-passphrase' }` on failure. Never throws for wrong passphrase or tampered data; never returns bytes on failure.
- **Round-trip property**: For any plaintext and passphrase, `unlock(lock(plaintext, passphrase).ciphertext, passphrase, salt, iv).plaintext == plaintext`.

---

## Requirements

### Requirement 1: Passphrase normalisation and validation

**User Story:** As a user speaking a passphrase over the air to multiple people typing it on different phones, I want it normalised so a typed or spoken accent does not cause decryption to fail.

#### Acceptance Criteria

1. BEFORE deriving a key, THE lock function SHALL normalise the input passphrase to Unicode Normal Form C (NFC).
2. AFTER normalisation, THE lock function SHALL trim leading and trailing whitespace from the passphrase (using JavaScript `String.prototype.trim()`).
3. IF the trimmed passphrase is an empty string, THEN THE lock function SHALL return an error `{ ok: false, error: 'empty-passphrase' }` and SHALL NOT perform key derivation or encryption.
4. WHEN unlocking, THE unlock function SHALL apply the same normalisation (NFC) and trimming to the input passphrase before deriving the key.
5. FOR ALL passphrases that are canonically equivalent (e.g., precomposed U+00E9 vs 'e' + U+0301 combining acute), NFC normalisation SHALL produce identical derived keys. FOR ALL passphrases differing only in case or accents (e.g., 'café' vs 'CAFÉ'), THE keys SHALL be DIFFERENT. FOR ALL passphrases differing only in surrounding whitespace (e.g., '  passphrase  ' vs 'passphrase'), trimming SHALL produce identical derived keys (normalisation equivalence property for canonical forms and whitespace only).
6. THE unlock function SHALL accept a passphrase input that may be different from the one used in lock (e.g., a user may type it again). If the derived keys differ, the AES-GCM tag verification SHALL fail, and the function SHALL return `{ ok: false, error: 'wrong-passphrase' }`.

---

### Requirement 2: PBKDF2-SHA-256 key derivation

**User Story:** As a sender protecting a message with a spoken passphrase, I want the passphrase stretched through a computationally expensive function so a dictionary attack remains infeasible.

#### Acceptance Criteria

1. WHEN locking, THE lock function SHALL use PBKDF2-SHA-256 with the normalised and trimmed passphrase as the input.
2. THE PBKDF2 function SHALL take the following parameters:
   - **Algorithm**: `PBKDF2` with hash `SHA-256`.
   - **Iterations**: 310,000 (default, overridable for tests only via an injected option).
   - **Salt**: The 16-byte `enc_salt`, generated fresh and randomly for each message.
   - **Derived key length**: 32 bytes (256 bits for AES-256).
3. FOR ALL invocations of PBKDF2 with the same passphrase, salt, iteration count and hash algorithm, THE result SHALL be the same 32-byte key (determinism property).

---

### Requirement 3: Random salt and IV generation

**User Story:** As a sender, I want each encrypted message to use fresh, unpredictable salt and IV so that two encryptions of the same plaintext with the same passphrase are indistinguishable.

#### Acceptance Criteria

1. WHEN locking, THE lock function SHALL generate a random 16-byte `enc_salt` using an injectable random-byte source (a function `() => number` returning values 0–255) or the system CSPRNG if no source is provided.
2. WHEN locking, THE lock function SHALL generate a random 12-byte `iv` using the same random source or CSPRNG.
3. WHEN locking the same plaintext twice with the same passphrase, THE two calls SHALL produce different ciphertexts due to different salts and IVs (two-ciphertexts property, related to P5).
4. THE random-byte source SHALL be injectable via a constructor option or configuration parameter, so property tests can supply deterministic sequences.
5. WHEN no injectable source is provided, THE lock function SHALL use `globalThis.crypto.getRandomValues()` to populate the salt and IV with cryptographic-quality randomness.

---

### Requirement 4: AES-GCM-256 encryption and decryption

**User Story:** As a sender, I want payload bytes encrypted with AES-GCM so only someone with the correct passphrase can read it, and so tampering is detected.

#### Acceptance Criteria

1. WHEN locking, THE lock function SHALL use the derived 32-byte key to encrypt the plaintext with AES-GCM-256 using the generated `iv` as the nonce.
2. THE AES-GCM algorithm SHALL be used with:
   - **Algorithm name**: `AES-GCM`.
   - **Key**: 32-byte key from PBKDF2.
   - **IV (nonce)**: 12-byte `iv` generated fresh per message.
   - **Additional authenticated data (AAD)**: none.
3. THE AES-GCM encryption SHALL produce a ciphertext with the 16-byte authentication tag appended; the total length is plaintext.length + 16 bytes.
4. WHEN unlocking, THE unlock function SHALL use the derived key (from the same passphrase and `enc_salt`) and the stored `iv` to decrypt the ciphertext.
5. WHEN decryption succeeds, THE unlock function SHALL return the plaintext as `{ ok: true, plaintext }`.
6. WHEN decryption fails (wrong key, tampered ciphertext, or tampered nonce), the Web Crypto API SHALL raise an error. THE unlock function SHALL catch this error and return `{ ok: false, error: 'wrong-passphrase' }` **without exposing the error message or any ciphertext bytes to the caller**.
7. THE unlock function SHALL NEVER throw an exception when given wrong passphrase, tampered data, or any other decryption failure. All errors SHALL be caught and converted to the structured result type.

---

### Requirement 5: Lock and unlock function signatures

**User Story:** As an application developer integrating crypto into the message pipeline, I want clear, type-safe function signatures that match the pipeline's layer design.

#### Acceptance Criteria

1. THE lock function SHALL have the signature `lock(plaintext: Uint8Array, passphrase: string, options?: { rng?: RngSource; iterations?: number }): Promise<LockResult>`.
2. THE LockResult type SHALL be `{ ok: true; ciphertext: Uint8Array; encSalt: Uint8Array; iv: Uint8Array } | { ok: false; error: 'empty-passphrase' }`.
3. THE unlock function SHALL have the signature `unlock(ciphertext: Uint8Array, passphrase: string, encSalt: Uint8Array, iv: Uint8Array, options?: { iterations?: number }): Promise<UnlockResult>`.
4. THE UnlockResult type SHALL be `{ ok: true; plaintext: Uint8Array } | { ok: false; error: 'wrong-passphrase' }`.
5. WHEN unlock is called with wrong passphrase or tampered ciphertext, it SHALL return `{ ok: false, error: 'wrong-passphrase' }` **only**; it SHALL NOT return variant errors like `'corrupted-tag'` or `'wrong-iv'`, so the caller cannot infer whether the user mistyped the passphrase or someone tampered with the message.
6. THE options parameter SHALL accept `rng` and `iterations` fields. If present, `rng` overrides the CSPRNG for salt/IV generation (lock only), and `iterations` overrides the default 310,000 (both lock and unlock).
7. The iteration count option SHALL be used only in test mode; product code never passes it and always uses 310,000. Test mode uses 1,000 iterations for speed unless a specific test requires the real value.

---

### Requirement 6: Input and output format for lock and unlock

**User Story:** As a protocol developer, I want ciphertext and salt/IV serialised consistently with the manifest structure so round-trip through the packet layer is guaranteed.

#### Acceptance Criteria

1. THE plaintext input to lock SHALL be a `Uint8Array` of 0 to 2,048 bytes (the test range; the protocol layer enforces the actual size limit).
2. THE ciphertext output from lock SHALL be a `Uint8Array` of length plaintext.length + 16 (the 16-byte tag appended).
3. THE `encSalt` output from lock SHALL be a `Uint8Array` of exactly 16 bytes.
4. THE `iv` output from lock SHALL be a `Uint8Array` of exactly 12 bytes.
5. WHEN these values are stored in the manifest body (as per `.kiro/steering/protocol.md`), they SHALL be serialised as fixed-length byte sequences with no length prefix or framing.
6. WHEN deserialised from the manifest body for unlock, the caller SHALL provide `encSalt` as a 16-byte `Uint8Array` and `iv` as a 12-byte `Uint8Array`. THE unlock function SHALL NOT validate these sizes; if they are wrong, the decryption SHALL fail and return `{ ok: false, error: 'wrong-passphrase' }`.

---

### Requirement 7: No passphrase storage or logging

**User Story:** As a user, I want assurance that my spoken passphrase is never persisted or logged, so it cannot leak from device storage or logs.

#### Acceptance Criteria

1. THE lock and unlock functions SHALL NOT store the passphrase in any object field, instance variable, or closure variable that persists after the function returns.
2. THE lock and unlock functions SHALL NOT log the passphrase or any derived key to `console`, error handlers, or any external service.
3. THE passphrase input to lock and unlock SHALL be treated as a local variable scoped only to the function body. After the function returns, it is eligible for garbage collection.
4. IF an error is thrown during PBKDF2 or AES-GCM operations (e.g., from the Web Crypto API), the error handler SHALL NOT include the passphrase, key, or ciphertext in the error message or logged context.

---

### Requirement 8: Browser and Node compatibility

**User Story:** As a developer shipping on Android, iOS and desktop, I want crypto to work in modern browsers and in test environments (Node 22).

#### Acceptance Criteria

1. THE lock and unlock functions SHALL use only `globalThis.crypto.subtle` for PBKDF2 and AES-GCM operations, which is the standard Web Crypto API available in Node 22 and all modern browsers.
2. THE functions SHALL NOT import or depend on any external cryptography library (e.g., `tweetnacl`, `libsodium`, `crypto-js`). They are pure TypeScript functions using only Web Crypto.
3. FOR randomness, the functions SHALL use `globalThis.crypto.getRandomValues()` for the system CSPRNG (salt and IV generation).
4. WHEN running in Node 22 or a browser, the functions SHALL execute deterministically for a given passphrase, plaintext, salt, IV and iteration count (Node and browser produce the same ciphertext for the same inputs).

---

## HUSH multiplayer: public-key exchange (R21, R22)

The following requirements enable HUSH multiplayer, where players join by chirping their public key once, and the Ghost broadcasts roles and clues with per-player AES-GCM boxes inside one sound message. The design is in `docs/planning/12-hush-game-design.md` (sections "How friends connect" and "Game messages").

### Requirement 9: ECDH P-256 key pair generation

**User Story:** As a player joining a HUSH game, I want my phone to create a new key pair that is never reused, so my role and clues stay private.

#### Acceptance Criteria

1. THE keyx module SHALL provide `createKeyPair(): Promise<CryptoKeyPair>`, which generates a new ECDH P-256 key pair using `crypto.subtle.generateKey`.
2. THE private key SHALL be marked `extractable: false` so it cannot be exported or logged.
3. THE public key SHALL be marked `extractable: true` so it can be exported and transmitted in the join chirp.
4. THE key pair SHALL be used only for one game and SHALL NOT be persisted to storage.
5. FOR ALL invocations of `createKeyPair()`, THE result SHALL be a fresh, unpredictable key pair (no deterministic seeding).

---

### Requirement 10: Public key export and import

**User Story:** As a player, I want my phone to chirp my public key to the Ghost, and as the Ghost, I want to import every player's key without throwing on invalid data.

#### Acceptance Criteria

1. THE keyx module SHALL provide `exportPublicKey(pair: CryptoKeyPair): Promise<Uint8Array>`, which exports the public key in raw format (65 bytes for uncompressed P-256 points: 0x04 || x || y).
2. THE keyx module SHALL provide `importPublicKey(bytes: Uint8Array): Promise<ImportResult>` where `ImportResult` is `{ ok: true; publicKey: CryptoKey } | { ok: false; error: 'bad-public-key' }`.
3. WHEN `importPublicKey` receives exactly 65 bytes starting with 0x04 and the remaining 64 bytes form a valid P-256 point, it SHALL return `{ ok: true; publicKey }`.
4. WHEN `importPublicKey` receives anything else (wrong length, wrong prefix, invalid point, random 65 bytes not on the curve), it SHALL return `{ ok: false; error: 'bad-public-key' }` **without throwing**.
5. THE imported public key SHALL be marked `extractable: true` so the Ghost can re-export it for fingerprint computation.

---

### Requirement 11: Public key fingerprint

**User Story:** As the Ghost, I want to identify each player's box in the broadcast by a short fingerprint instead of sending 65 bytes per player, so the message fits in fewer frames.

#### Acceptance Criteria

1. THE keyx module SHALL provide `fingerprint(publicKeyBytes: Uint8Array): Promise<Uint8Array>`, which returns the first 4 bytes of SHA-256 of the input.
2. THE input SHALL be the raw 65-byte public key as exported by `exportPublicKey`.
3. FOR ALL public keys, THE fingerprint SHALL be deterministic (same key → same fingerprint).
4. THE fingerprint collision probability for 8 players is about 1 in 10 million (birthday paradox on 32 bits); this is acceptable for one game.

---

### Requirement 12: ECDH shared secret derivation with HKDF

**User Story:** As the Ghost, I want to derive a unique AES-GCM key for each player that only their phone can derive, using the game ID as a salt so keys differ between games.

#### Acceptance Criteria

1. THE keyx module SHALL provide `deriveSharedKey(myPrivate: CryptoKey, theirPublic: CryptoKey, gameId: Uint8Array): Promise<CryptoKey>`, which:
   - Performs ECDH between `myPrivate` and `theirPublic` to produce a shared secret (raw bytes).
   - Passes the shared secret to HKDF-SHA-256 with `salt: gameId` and `info: "hush"` (UTF-8 encoded) to produce a 256-bit output.
   - Imports the HKDF output as an AES-GCM key with `extractable: false`.
2. THE `gameId` SHALL be a 16-byte random value generated by the Ghost when it starts listening for join chirps, ensuring keys differ between games even if the same players rejoin.
3. FOR ALL pairs (Ghost private key, player public key) and the same `gameId`, THE derived key SHALL be deterministic (same inputs → same key).
4. THE Ghost and each player SHALL derive the same key: `deriveSharedKey(ghostPrivate, playerPublic, gameId) == deriveSharedKey(playerPrivate, ghostPublic, gameId)` (ECDH symmetry property).
5. WHEN any input is invalid (e.g., wrong key type, corrupted public key), the function SHALL throw (defensive: the caller has already validated the keys with `importPublicKey`).

---

### Requirement 13: Seal and open (AES-GCM per-player boxes)

**User Story:** As the Ghost, I want to seal each player's role or clue with their key, and as a player, I want to open only my own box and get `{ ok: false }` for everyone else's.

#### Acceptance Criteria

1. THE keyx module SHALL provide `seal(key: CryptoKey, iv: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array>`, which encrypts `plaintext` with AES-GCM using `key` and `iv`, and returns the ciphertext with the 16-byte tag appended.
2. THE keyx module SHALL provide `open(key: CryptoKey, iv: Uint8Array, sealed: Uint8Array): Promise<OpenResult>` where `OpenResult` is `{ ok: true; plaintext: Uint8Array } | { ok: false; error: 'wrong-key' }`.
3. WHEN `open` is called with the correct key and IV, it SHALL return `{ ok: true; plaintext }`.
4. WHEN `open` is called with the wrong key, wrong IV, or tampered ciphertext, the AES-GCM tag verification SHALL fail. THE function SHALL catch the error and return `{ ok: false; error: 'wrong-key' }` **without throwing**.
5. THE `seal` and `open` functions SHALL NOT generate or store IVs; the caller provides them via `ivFor`.
6. FOR ALL plaintexts, keys and IVs, `open(key, iv, seal(key, iv, plaintext)).plaintext == plaintext` (round-trip property).

---

### Requirement 14: Deterministic IV generation

**User Story:** As the Ghost, I want to send per-player boxes without transmitting an IV for each one, so every player derives their own IV from public data (message type, round, candle).

#### Acceptance Criteria

1. THE keyx module SHALL provide `ivFor(messageType: string, round: number, candle: number): Uint8Array`, which returns a deterministic 12-byte IV.
2. THE function SHALL compute the IV as follows:
   - Concatenate `messageType` (UTF-8 string, e.g., "roles", "clue", "reveal", "end"), `round` (4 bytes little-endian), and `candle` (4 bytes little-endian).
   - Hash the concatenation with SHA-256.
   - Return the first 12 bytes of the hash.
3. FOR ALL invocations with the same `(messageType, round, candle)`, THE result SHALL be the same IV (determinism).
4. FOR ALL different triples, THE IVs SHALL be different (uniqueness: collisions are vanishingly rare due to SHA-256).
5. WITHIN ONE GAME (one `gameId`), THE same `(messageType, round, candle)` triple SHALL occur at most once per player, so the IV is never reused under one key (AES-GCM nonce reuse property).
6. THE `messageType` values used in HUSH are: "roles" (once per game), "clue" (once per round per player), "reveal" (once per vote per player), "end" (once per game). The `round` starts at 1; `candle` is 0-based. See `docs/planning/12-hush-game-design.md` ("Game messages") for the message types.

---

## Properties

### Property P9: ECDH key exchange and per-player boxes (R21, R22)

**What it covers:** The Ghost and each player derive the same AES-GCM key; each player opens only their own box and fails on all others; `importPublicKey` rejects random bytes not on the P-256 curve.

#### Sub-properties

1. **P9a — ECDH symmetry:** FOR ALL pairs (Ghost key pair, player key pair) and all `gameId` values, `deriveSharedKey(ghostPrivate, playerPublic, gameId)` produces the same key as `deriveSharedKey(playerPrivate, ghostPublic, gameId)` (verified by sealing a message with one and opening with the other).

2. **P9b — Per-player isolation:** FOR 2 to 8 players, each with their own key pair, the Ghost derives one shared key per player. Each player opens their own box and gets the plaintext; each player attempts to open every other player's box and gets `{ ok: false, error: 'wrong-key' }` (authentication).

3. **P9c — Import rejection:** FOR ALL random 65-byte arrays where the last 64 bytes do not form a valid P-256 point, `importPublicKey` returns `{ ok: false, error: 'bad-public-key' }` without throwing. FOR ALL valid P-256 public keys exported by `createKeyPair`, `importPublicKey` returns `{ ok: true }` (robustness).

4. **P9d — IV uniqueness:** FOR ALL triples `(messageType, round, candle)` where `messageType` is one of "roles", "clue", "reveal", "end", `round` is 1–10, and `candle` is 0–7, the IVs are all different (uniqueness within one game's scope).

5. **P9e — Round-trip per-player box:** FOR ALL plaintexts (1–200 bytes), keys, and IVs, `open(key, iv, seal(key, iv, plaintext)).ok == true` and `plaintext` matches (AES-GCM correctness).

#### Test file location

- `tests/pipeline/R22.keyx.prop.test.ts` — covers P9a, P9b, P9c, P9d, P9e; `fc.asyncProperty`, `numRuns: 50` (fewer because ECDH is slower than PBKDF2 in the passphrase tests); player counts 2–8; plaintext sizes 1–200 bytes; message types "roles", "clue", "reveal", "end"; rounds 1–10; candles 0–7.

---

## Properties (symmetric lock, unchanged)

### Property P5: Round-trip and passphrase sensitivity (R6, R7)

**What it covers:** Lock then unlock with the same passphrase returns the plaintext; any different passphrase or tampered data fails.

#### Sub-properties

1. **P5a — Identity:** FOR ALL plaintexts of 0 to 2,048 bytes and all passphrases, `unlock(lock(plaintext, passphrase).ciphertext, passphrase, salt, iv).plaintext == plaintext` (round-trip identity, determinism given the same salt/IV).
2. **P5b — Passphrase sensitivity:** FOR ALL plaintexts, passphrases and reference passphrases that differ in at least one character after normalisation and trimming, `unlock(lock(plaintext, passphrase).ciphertext, differentPassphrase, salt, iv).ok == false` (AES-GCM tag rejects wrong key).
3. **P5c — Salt sensitivity:** FOR ALL plaintexts, passphrases and two different salts `salt1 ≠ salt2`, the ciphertexts produced by PBKDF2 with `salt1` and `salt2` are different. When unlock is called with `salt1` but the ciphertext was encrypted with `salt2`, the result SHALL be `{ ok: false, error: 'wrong-passphrase' }`.
4. **P5d — IV sensitivity:** FOR ALL plaintexts, passphrases and two different IVs `iv1 ≠ iv2`, when AES-GCM decryption is attempted with the wrong IV, the AES-GCM tag SHALL fail to verify and the result SHALL be `{ ok: false, error: 'wrong-passphrase' }`.
5. **P5e — Bit-flip detection:** FOR ALL ciphertexts produced by lock, flipping any single bit anywhere in the ciphertext, `enc_salt` or `iv` SHALL cause unlock to return `{ ok: false, error: 'wrong-passphrase' }` (AES-GCM authentication).
6. **P5f — Fresh randomness:** FOR ALL plaintexts and passphrases, calling lock twice with the same inputs but no injected RNG (using the system CSPRNG) SHALL produce different ciphertexts due to different salts and IVs (two-ciphertexts property).

#### Test file locations

- `tests/pipeline/R6.lock-round-trip.prop.test.ts` — covers P5a, P5b, P5c, P5d, with 1,000 runs; plaintext sizes 0, 1, 10, 100, 1,000, 2,048; passphrase types (empty → rejected, ASCII, Unicode, whitespace, NFC-equivalent forms).
- `tests/pipeline/R6.bit-flip-detection.prop.test.ts` — covers P5e, testing that any single bit flip in ciphertext/salt/iv breaks decrypt, with 1,000 runs; plaintext 50–200 bytes, passphrase ASCII + Unicode mix.
- `tests/pipeline/R6.fresh-randomness.prop.test.ts` — covers P5f, calling lock 10 times with the same input, using the default CSPRNG (no injected RNG), with iterations 1,000, and verifying all 10 ciphertexts differ, 1,000 runs; combined with P5a by using injected RNG so the test is fast.
- `tests/pipeline/R6.real-iterations.prop.test.ts` — executes lock and unlock with the actual 310,000 iterations (not reduced for speed); 2 runs; plaintext 100 bytes, passphrase 10–20 characters. Verifies that the real iteration count is used in production and that the performance is acceptable.

---

## Implementation notes

- The module SHALL be located in `src/pipeline/` and exported as named functions `lock` and `unlock` (not a class).
- Both functions are pure: no side effects, no external state, no DOM or IndexedDB access.
- Error handling SHALL convert Web Crypto exceptions into the structured result type. The `SubtleBase.decrypt()` function throws when the tag verification fails; catch and map to `{ ok: false, error: 'wrong-passphrase' }`.
- The iteration count override is for tests only. The recommendation is to export a separate internal function or use a build-time constant so production code always uses 310,000.
- Injectable RNG is used in tests to make the salt/IV generation deterministic. Each test run with injected RNG can be reproduced by using the same RNG seed sequence.
- No crypto state is shared between lock and unlock calls; each is independent.
