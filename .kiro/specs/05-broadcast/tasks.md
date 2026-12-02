# Tasks: Broadcast Carousel (spec 05)

## Task order

Pure logic and types first, then unit tests, then property tests. No implementation in this spec.

---

## 1. Create broadcast types and interface (R5.1, R5.5, R5.6, R5.7) ✅

**Files:**
- `src/app/broadcast.ts` (new, types only)

**What:**
- Export `BroadcastOptions` interface with all required fields (kind, flags, cycles, gapMs, onProgress, rng, wait, modem, playAudio)
- Add optional `hush?: Uint8Array` field to `BroadcastOptions` for pre-encoded hush message
- Export `BroadcastProgress` interface (cycle, frame, total) — no seq field
- Export `BroadcastController` interface (cancel method, done promise)
- Export `broadcast` function signature (not implemented)
- Add JSDoc comments for every exported type and function

**Success criteria:**
- TypeScript compiles with no errors
- No `any` types
- All parameters documented

---

## 2. Implement optional hush message handling (R5.2) ✅

**Files:**
- `src/app/broadcast.ts` (implementation)

**What:**
- Inside `broadcast`, check if `options.hush` is provided
- If provided:
  - Split hush using `splitPayload(options.hush, { kind: 2, flags: { compressed: false, locked: false, broadcast: true } })`
  - Handle split errors by rejecting the done promise
  - For each hush frame:
    - Resalt with `resaltFrame(frame, Math.floor(rng() * 256))`
    - Encode using `options.modem.encode()`
    - Play using `await options.playAudio(samples)`
    - If not last hush frame, wait `gapMs` (300 ms)
  - After all hush frames, wait `gapMs` before main payload

**Success criteria:**
- Hush frames are played once before main payload when provided
- Split errors reject the done promise
- 300 ms gap after hush frames
- Hush frames are always resalted (even on first play)

---

## 3. Implement payload splitting and frame sequence (R5.1, R5.3) ✅

**Files:**
- `src/app/broadcast.ts` (implementation)

**What:**
- Call `splitPayload(payload, { kind, flags })` for the main message
- Handle split errors by rejecting the done promise
- Extract manifest and data frames from split result
- Build frame sequence: `[manifest, ...dataFrames]` (hush is handled separately)
- Store total frame count for progress reporting

**Success criteria:**
- Split errors reject the done promise
- Frame sequence is manifest then data frames in order
- Total frame count is accurate

---

## 4. Implement broadcast loop with cycles (R5.3, R5.4) ✅

**Files:**
- `src/app/broadcast.ts` (implementation)

**What:**
- Initialize state: `cancelled = false`, `currentCycle = 0`
- Loop over 3 cycles (0, 1, 2)
- For each cycle, loop over all frames in sequence ([manifest, ...dataFrames])
- For each frame:
  - Check `cancelled`; if true, break and resolve
  - Get current frame from sequence
  - If `cycle > 0`, call `resaltFrame(frame, Math.floor(rng() * 256))`
  - Call `options.modem.encode(frame)` and handle errors by rejecting the done promise
  - Call `await options.playAudio(samples)`
- Resolve `done` promise when all cycles complete or cancelled

**Success criteria:**
- 3 cycles execute when not cancelled
- Each main payload frame is played 3 times (once per cycle)
- Frames are resalted on cycles 1 and 2
- Cancel stops immediately without playing the next frame
- Encode errors reject the done promise

---

## 5. Implement inter-frame gaps (R5.3) ✅

**Files:**
- `src/app/broadcast.ts` (implementation)

**What:**
- After each frame except the last in a cycle, call `await options.wait(gapMs ?? 300)`
- Default `gapMs` to 300 if not provided in options
- Do not wait after the last frame of a cycle

**Success criteria:**
- 300 ms gap between frames within a cycle
- No gap after the last frame of a cycle
- Gap uses the injected `wait` function, not `setTimeout`

---

## 6. Implement progress reporting (R5.5) ✅

**Files:**
- `src/app/broadcast.ts` (implementation)

**What:**
- After each frame is queued for playback (after `playAudio` returns), call `options.onProgress` if provided
- Pass `{ cycle, frame: frameIndex, total }` where:
  - `cycle` is current cycle (0, 1, 2)
  - `frame` is index in the main payload sequence (0 = manifest, 1+ = data)
  - `total` is total frames in one cycle of main payload

**Success criteria:**
- `onProgress` fires after each frame
- Progress values are accurate
- Works when `onProgress` is undefined

---

## 7. Implement cancel controller (R5.6, R5.7) ✅

**Files:**
- `src/app/broadcast.ts` (implementation)

**What:**
- Return `BroadcastController` with:
  - `cancel()` method that sets `cancelled = true`
  - `done` promise that resolves when broadcast completes or is cancelled
- Make `cancel()` idempotent (calling it multiple times does nothing)

**Success criteria:**
- `cancel()` stops broadcast before the next frame
- `done` resolves after cancel or completion
- Calling `cancel()` twice has no effect
- Currently playing frame completes before stopping

---

## 8. Implement salt generation (R5.8) ✅

**Files:**
- `src/app/broadcast.ts` (implementation)

**What:**
- When resalting a frame (cycles 1 and 2), generate new salt as `Math.floor(rng() * 256)`
- Pass salt to `resaltFrame(frame, newSalt)`
- Do not enforce uniqueness across cycles (RNG may collide, that's acceptable)

**Success criteria:**
- Each resalt call uses a fresh RNG draw
- Salt is in range 0–255
- Uses injected RNG, not Math.random()

---

## 9. Write unit tests for broadcast (R5.1, R5.2, R5.3, R5.4, R5.5, R5.6, R5.7) ✅

**Files:**
- `tests/app/broadcast.test.ts` (new)

**What:**
- Test 1: When hush is provided, hush frames are played first
  - Mock `playAudio` to capture frame order
  - Pass a hush message via `options.hush`
  - Assert hush frames appear before main payload frames
- Test 2: When hush is not provided, only main payload is played
  - Assert no extra frames before manifest
- Test 3: All frames appear in sequence
  - Assert frames are [manifest, data1, data2, ...]
- Test 4: 3 cycles produce N×3 frame plays
  - For a payload with M data frames, assert 3 * (1 manifest + M data) calls to `playAudio` for main payload
- Test 5: Inter-frame gaps are 300 ms
  - Mock `wait` to capture delays
  - Assert `wait(300)` is called between frames
- Test 6: Progress callback fires after each frame
  - Mock `onProgress` to capture progress
  - Assert it's called once per frame with correct values
- Test 7: Cancel stops before the next frame
  - Call `cancel()` after frame 2
  - Assert only 2 frames played
- Test 8: Split error propagates immediately
  - Pass a payload that's too large (> 255 frames)
  - Assert controller.done rejects

**Success criteria:**
- All tests pass in Node
- No browser APIs used
- Uses `seededRNG` for determinism

---

## 10. Write property test: hush frames come first when provided (R5.2) ✅

**Files:**
- `tests/app/R5.carousel.prop.test.ts` (new)

**What:**
- Property: for any valid payload, seed, and optional hush message, if hush is provided, its frames are played before main payload
- Use `fc.uint8Array({ minLength: 10, maxLength: 300 })` for payload
- Use `fc.integer({ min: 0, max: 255 })` for RNG seed
- Use `fc.boolean()` to decide whether to include hush
- If including hush, use `encodeHush(1, 'clue')` from `src/game/messages.ts`
- Mock `playAudio` to capture frames with a flag marking hush vs main payload
- Assert all hush frames come before all main payload frames
- Run 200 cases

**Success criteria:**
- Property passes 200+ runs
- Uses `seededRNG` for determinism
- No flaky failures

---

## 11. Write property test: every frame appears in every cycle (R5.3, R5.4) ✅

**Files:**
- `tests/app/R5.carousel.prop.test.ts` (append)

**What:**
- Property: for any valid payload and seed, every frame appears exactly 3 times
- Capture all frames in `playAudio` mock
- Assert `frames.length === 3 * framesPerCycle`
- For each frame F in cycle 0, assert F appears in cycles 1 and 2 (by seq number)
- Run 200 cases

**Success criteria:**
- Property passes 200+ runs
- Covers payloads requiring 1 to multiple data frames
- No missing or extra frames

---

## 12. Write property test: salts differ between repeats (R5.4, R5.8) ✅

**Files:**
- `tests/app/R5.carousel.prop.test.ts` (append)

**What:**
- Property: for any valid payload and seed, each frame's salt is different across cycles
- Capture frame bytes in `playAudio` mock
- Extract salt from byte[0] of each frame
- For manifest frame (seq 0): assert `salt(cycle 0) != salt(cycle 1) || salt(cycle 1) != salt(cycle 2)`
  - Allow collision (1/256 chance) but check we tried to change it
- For first data frame (seq 1): same assertion
- Run 200 cases

**Success criteria:**
- Property passes 200+ runs
- Accepts rare salt collisions (do not enforce strict uniqueness)
- Verifies resaltFrame was called with a new RNG draw

---

## 13. Write property test: cancel stops before the next frame (R5.6) ✅

**Files:**
- `tests/app/R5.carousel.prop.test.ts` (append)

**What:**
- Property: for any valid payload, seed, and cancel point (1 ≤ N ≤ total frames), broadcast stops at exactly N frames
- Use `fc.uint8Array({ minLength: 10, maxLength: 100 })` for payload
- Use `fc.integer({ min: 0, max: 255 })` for seed
- Compute total frames from split result
- Use `fc.integer({ min: 1, max: totalFrames })` for cancel point
- In `playAudio` mock, call `controller.cancel()` when frame count reaches cancel point
- Assert exactly `cancelPoint` frames were played
- Run 200 cases

**Success criteria:**
- Property passes 200+ runs
- Broadcast stops immediately after cancel
- No frames played after cancel point

---

## 14. Update play-alone to use broadcast with hush (integration)

**Files:**
- `src/app/play-alone.ts` (update)

**What:**
- Import `encodeHush` from `src/game/messages.ts`
- Before broadcasting each message (roles, clues, reveal), create the hush message:
  - `const hushMessage = encodeHush(this.round, nextPhase)` where nextPhase is 'roles', 'clue', 'reveal', or 'end'
- Replace inline modem loop with `broadcast(payload, { hush: hushMessage, ... })`
- Pass `this.txModem` as `modem`
- Pass in-memory playback function as `playAudio` that feeds samples to `this.rxModem.feed`
- Use `this.options.rng` for salts
- Use `this.options.wait` for gaps
- Emit progress events from `onProgress` callback

**Success criteria:**
- Play alone still passes all existing tests
- Hush message is sent before each Ghost broadcast
- Messages are broadcast 3 times with new salts
- No behavior changes visible to tests

---

## 15. Add broadcast to protocol documentation (documentation)

**Files:**
- `docs/planning/06-architecture.md` (update, if it exists)
- README or inline JSDoc

**What:**
- Document the broadcast carousel algorithm
- Explain the 3-cycle, 300 ms gap, resalting strategy
- Link to field test findings (why new salts per repeat)
- Link to carousel simulation (why 300 ms gap)

**Success criteria:**
- Clear explanation for future maintainers
- Links to source docs are correct
- No implementation details duplicated (refer to code)
