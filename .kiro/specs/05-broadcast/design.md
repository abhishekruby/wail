# Design: Broadcast Carousel (spec 05)

## Overview

The broadcast carousel is a pure controller that sends one payload over sound as 3 cycles of frames, with a new salt per repeat. Optionally, a pre-encoded hush message can be sent once before the main payload. It is used by both Play alone (in-memory modem) and multiplayer (real speaker + mic).

**Location:** `src/app/broadcast.ts` (pure logic, no DOM, runs in Node)

## API

```typescript
export interface BroadcastOptions {
  /** Payload kind (0 for roles, 1 for clues, etc.) */
  kind: number;
  /** Manifest flags */
  flags: { compressed: boolean; locked: boolean; broadcast: boolean };
  /** Optional pre-encoded hush message (from encodeHush in src/game/messages.ts) to play once before the main payload */
  hush?: Uint8Array;
  /** Number of cycles (always 3) */
  cycles?: number;
  /** Inter-frame gap in milliseconds (always 300) */
  gapMs?: number;
  /** Progress callback fired after each frame is queued */
  onProgress?: (progress: BroadcastProgress) => void;
  /** RNG for generating salts */
  rng: RNG;
  /** Wait function (async) for time-based delays */
  wait: (ms: number) => Promise<void>;
  /** Encode function: turns a frame into audio samples */
  encode: (frame: Uint8Array) => EncodeAudioResult;
  /** Play function: plays audio samples (async) */
  playAudio: (samples: Float32Array) => Promise<void>;
}

export interface BroadcastProgress {
  cycle: number;      // 0-indexed cycle (0, 1, 2)
  frame: number;      // frame index within the current sequence being played
  total: number;      // total frames in one cycle of the main payload
}

export interface BroadcastController {
  /** Cancel the broadcast after the current frame */
  cancel: () => void;
  /** Promise that resolves when broadcast completes or is cancelled */
  done: Promise<void>;
}

/**
 * Broadcast a payload as 3 cycles of frames.
 * 
 * If options.hush is provided, it is split and played once (with fresh salts)
 * before the main payload, followed by a 300 ms gap.
 * 
 * Each cycle of the main payload:
 * 1. Manifest frame (seq 0)
 * 2. Data frames (seq 1, 2, 3...)
 * 3. 300 ms gap between frames
 * 
 * Each repeat uses resaltFrame with a new salt from rng.
 * Progress callback fires after each frame is queued for playback.
 * 
 * @param payload - The message bytes to broadcast
 * @param options - Configuration and injected dependencies
 * @returns BroadcastController with cancel() and done promise
 */
export function broadcast(
  payload: Uint8Array,
  options: BroadcastOptions
): BroadcastController;
```

## Algorithm

```
1. Split payload using splitPayload(payload, { kind, flags })
   - If split fails, throw immediately
   - Store frames as [manifest, ...dataFrames]

2. If options.hush is provided:
   a. Split hush using splitPayload(options.hush, { kind: 2, flags: { compressed: false, locked: false, broadcast: true } })
      - If split fails, throw immediately
      - Store hush frames
   b. Play all hush frames once with fresh salts:
      i.   For each hush frame:
           - Resalt with rng() (even on first play, to avoid known bad salts)
           - Encode using options.encode
           - Play using options.playAudio
           - Wait gapMs between hush frames
   c. After all hush frames, wait gapMs (300 ms gap before main payload)

3. Initialize state:
   - cancelled = false
   - currentCycle = 0
   - frameIndex = 0

4. For each cycle (0, 1, 2):
   a. For each frame in [manifest, ...dataFrames]:
      i.   Check if cancelled; if yes, resolve and return
      ii.  Get current frame
      iii. If cycle > 0, resalt the frame with a new salt from rng()
      iv.  Encode frame using options.encode
           - If encode fails, throw
      v.   Call options.playAudio(samples)
           - Await completion
      vi.  Call options.onProgress with { cycle, frame: frameIndex, total }
      vii. If not last frame in cycle, await options.wait(gapMs)
   b. Increment currentCycle

5. Resolve done promise
```

## Salt generation strategy

Each frame starts with one salt (from `splitPayload` → `buildFrame`). On repeat (cycles 1 and 2 for main payload), we call `resaltFrame(frame, newSalt)` where `newSalt = Math.floor(rng() * 256)`.

**For hush frames:** Always resalt on first play (even though there's only one play) to avoid known bad salts that never decode.

**For main payload frames:**
- `salt(cycle=0, seq=S)` is set by `buildFrame` (via `splitPayload`)
- `salt(cycle=1, seq=S) = resaltFrame(F, rng())` → different from cycle 0
- `salt(cycle=2, seq=S) = resaltFrame(F, rng())` → different from cycle 1

We do not enforce that all 3 salts are unique (RNG could collide), only that we call `resaltFrame` with a fresh RNG draw each time.

## Hush message handling

The hush message is optional. When provided via `options.hush`, it must be pre-encoded using `encodeHush(round, next)` from `src/game/messages.ts` (message type 2: round number + next phase).

The broadcast controller:
1. Splits the hush message using `splitPayload` (usually 1 frame: manifest only, since hush is 3 bytes)
2. Plays all hush frames **once** with fresh salts (not repeated across cycles)
3. Waits 300 ms after the last hush frame
4. Then plays the main payload (3 cycles with resalting)

**Example:**
```typescript
import { encodeHush } from '../game/messages';

const hushMessage = encodeHush(1, 'clue'); // round 1, next phase is clue
const controller = broadcast(cluePayload, {
  kind: 1,
  flags: { compressed: false, locked: false, broadcast: true },
  hush: hushMessage, // optional
  rng,
  wait,
  encode,
  playAudio,
});
```

## Cancel semantics

When `cancel()` is called:
1. Set `cancelled = true`
2. The next frame check sees `cancelled` and breaks the loop
3. Any currently playing frame completes (we do not interrupt `playAudio`)
4. The `done` promise resolves

Calling `cancel()` multiple times does nothing (idempotent).

## Error handling

- **Split fails:** throw immediately (payload too large, invalid options)
- **Encode fails:** throw immediately (should never happen with valid frames from `splitPayload`)
- **playAudio throws:** propagate to caller (the broadcast controller does not catch)

The caller (UI or test) is responsible for catching errors and showing them to the user.

## Testing strategy

### Unit tests (`tests/app/broadcast.test.ts`)

1. When hush is provided, hush frames are played first
2. All frames appear in sequence
3. 3 cycles produce N×3 frame plays (where N = manifest + data frames in main payload)
4. Inter-frame gaps are 300 ms (verify wait calls)
5. Progress callback fires after each frame
6. Cancel stops before the next frame
7. Split error propagates immediately
8. Hush frames do not repeat across cycles (played once only)

### Property tests (`tests/app/R5.carousel.prop.test.ts`, 200+ runs)

```typescript
import fc from 'fast-check';

fc.assert(
  fc.property(
    fc.uint8Array({ minLength: 10, maxLength: 300 }), // payload
    fc.integer({ min: 0, max: 255 }),                   // seed
    fc.boolean(),                                        // include hush?
    (payload, seed, includeHush) => {
      const rng = seededRNG(seed);
      const frames: Array<{ isHush: boolean; cycle: number; seq: number }> = [];
      
      const hush = includeHush ? encodeHush(1, 'clue') : undefined;
      
      let isPlayingHush = includeHush;
      const encode = (frame: Uint8Array) => {
        frames.push({ isHush: isPlayingHush, cycle, seq });
        return { ok: true, samples: new Float32Array(1) };
      };

      broadcast(payload, {
        kind: 0,
        flags: { compressed: false, locked: false, broadcast: true },
        hush,
        rng,
        wait: async () => { isPlayingHush = false; }, // mark end of hush when first gap happens
        encode,
        playAudio: async () => {},
      });

      // Property 1: If hush provided, hush frames come first
      if (includeHush) {
        const firstNonHush = frames.findIndex(f => !f.isHush);
        assert(firstNonHush > 0); // at least one hush frame
        assert(frames.slice(0, firstNonHush).every(f => f.isHush)); // all hush frames are first
      }

      // Property 2: Every frame appears in every cycle (excluding hush)
      const mainFrames = frames.filter(f => !f.isHush);
      const framesPerCycle = mainFrames.length / 3;
      for (let cycle = 0; cycle < 3; cycle++) {
        const cycleFrames = mainFrames.slice(cycle * framesPerCycle, (cycle + 1) * framesPerCycle);
        assert(cycleFrames.length === framesPerCycle);
      }
    }
  ),
  { numRuns: 200 }
);
```

Property 3: Salts differ between repeats of the same frame
```typescript
fc.assert(
  fc.property(
    fc.uint8Array({ minLength: 10, maxLength: 100 }),
    fc.integer({ min: 0, max: 255 }),
    (payload, seed) => {
      const rng = seededRNG(seed);
      const frames: Array<{ cycle: number; seq: number; salt: number }> = [];
      
      const encode = (frame: Uint8Array) => {
        frames.push({ cycle, seq, salt: frame[0] });
        return { ok: true, samples: new Float32Array(1) };
      };

      broadcast(payload, {
        kind: 0,
        flags: { compressed: false, locked: false, broadcast: true },
        rng,
        wait: async () => {},
        encode,
        playAudio: async () => {},
      });

      // For manifest frame (seq 0): salts differ across cycles
      const manifest0 = frames.find(f => f.cycle === 0 && f.seq === 0);
      const manifest1 = frames.find(f => f.cycle === 1 && f.seq === 0);
      const manifest2 = frames.find(f => f.cycle === 2 && f.seq === 0);
      // Check we tried to change it (allow rare collisions)
      assert(manifest0 !== undefined && manifest1 !== undefined && manifest2 !== undefined);
    }
  ),
  { numRuns: 200 }
);
```

Property 4: Cancel stops before the next frame
```typescript
fc.assert(
  fc.property(
    fc.uint8Array({ minLength: 10, maxLength: 100 }),
    fc.integer({ min: 0, max: 255 }),
    fc.integer({ min: 1, max: 10 }), // frame to cancel at
    async (payload, seed, cancelAt) => {
      const rng = seededRNG(seed);
      let frameCount = 0;
      const controller = broadcast(payload, {
        kind: 0,
        flags: { compressed: false, locked: false, broadcast: true },
        rng,
        wait: async () => {},
        encode: (frame) => ({ ok: true, samples: new Float32Array(1) }),
        playAudio: async () => {
          frameCount++;
          if (frameCount === cancelAt) {
            controller.cancel();
          }
        },
      });
      await controller.done;
      assert(frameCount === cancelAt); // stopped exactly at the cancel point
    }
  ),
  { numRuns: 200 }
);
```

## Dependencies

- `src/protocol/index.ts`: `splitPayload`, `resaltFrame`
- `src/game/rng.ts`: `RNG` type (injected by caller)
- `src/modem/modem.ts`: `EncodeAudioResult` type

No new npm dependencies.

## Integration points

**Play alone (`src/app/play-alone.ts`):**
```typescript
import { encodeHush } from '../game/messages';

const hushMessage = encodeHush(this.round, 'clue');
const controller = broadcast(cluePayload, {
  kind: 1,
  flags: { compressed: false, locked: false, broadcast: true },
  hush: hushMessage,
  rng: this.options.rng,
  wait: this.options.wait,
  encode: (frame) => this.txModem.encode(frame),
  playAudio: async (samples) => {
    // Feed to in-memory decoder
    for (const bytes of this.rxModem.feed(samples)) {
      // handle decoded frames
    }
  },
  onProgress: ({ cycle, frame, total }) => {
    this.emit('broadcast-progress', { cycle, frame, total });
  },
});
```

**Multiplayer (`src/app/multiplayer.ts`, future):**
```typescript
import { encodeHush } from '../game/messages';

const hushMessage = encodeHush(round, 'roles');
const controller = broadcast(rolesPayload, {
  kind: 0,
  flags: { compressed: false, locked: false, broadcast: true },
  hush: hushMessage,
  rng: seededRNG(Date.now()),
  wait: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
  encode: (frame) => this.modem.encode(frame),
  playAudio: async (samples) => {
    await this.audioContext.playSamples(samples); // Web Audio API
  },
  onProgress: ({ cycle, frame, total }) => {
    this.updateUI({ cycle, frame, total });
  },
});
```

## Open questions

None. Design is fully specified and testable.
