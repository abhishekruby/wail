/**
 * Broadcast carousel: sends one payload over sound with hush preamble, 3 cycles, and frame resalting.
 *
 * The Ghost's voice uses a carousel pattern to maximize decode success:
 * 1. Optional hush frame (once only, never repeated)
 * 2. Main payload: [manifest, ...dataFrames], repeated 3 times
 * 3. Each repeat uses a new salt (via resaltFrame) for every frame
 * 4. 300 ms gap between frames
 *
 * Why: ggwave can fail on specific salts (measured in lab). Resalting turns
 * a deterministic decode failure into 3 independent attempts (see field tests).
 */

import { splitPayload, resaltFrame } from '../protocol/index.js';
import type { RngSource } from '../protocol/types.js';
import type { Modem } from '../modem/modem.js';

/**
 * Progress callback: fires after each frame is queued for playback.
 */
export interface BroadcastProgress {
  /** Current cycle (0, 1, 2). */
  cycle: number;
  /** Frame index within one cycle (0 = manifest, 1+ = data). */
  frame: number;
  /** Total frames in one cycle. */
  total: number;
}

/**
 * Controller for a running broadcast.
 */
export interface BroadcastController {
  /** Stop the broadcast before the next frame. Currently playing frame completes. */
  cancel(): void;
  /** Resolves when broadcast completes or is cancelled. Rejects if split or encode fails. */
  done: Promise<void>;
}

/**
 * Options for the broadcast carousel.
 */
export interface BroadcastOptions {
  /** Frame kind (0 text, 1 contact, 2 location, 3 notice, 4 file). */
  kind: 0 | 1 | 2 | 3 | 4;
  /** Frame flags. */
  flags: { compressed: boolean; locked: boolean; broadcast: boolean };
  /** Number of cycles to repeat the main payload (default 3). */
  cycles?: number;
  /** Gap between frames in milliseconds (default 300). */
  gapMs?: number;
  /** Progress callback (optional). */
  onProgress?: (progress: BroadcastProgress) => void;
  /** Injectable RNG for salts. */
  rng: RngSource;
  /** Injectable wait function (default: setTimeout-based Promise). */
  wait: (ms: number) => Promise<void>;
  /** Modem for encoding frames. */
  modem: Modem;
  /** Play audio function: queues samples for playback. */
  playAudio: (samples: Float32Array) => Promise<void>;
  /** Optional pre-encoded hush message (sent once before main payload). */
  hush?: Uint8Array;
}

/**
 * Broadcast a payload over sound with optional hush preamble and 3-cycle carousel.
 *
 * Algorithm:
 * 1. If `options.hush` is provided, split it and play all hush frames once (resalted)
 * 2. Split main payload into frames
 * 3. Repeat main payload frames 3 times, resalting on cycles 1 and 2
 * 4. Wait `gapMs` (default 300) between frames
 * 5. Call `onProgress` after each frame if provided
 * 6. Return controller with `cancel()` and `done` promise
 *
 * @param payload - Main message payload bytes
 * @param options - Broadcast options
 * @returns Controller for the running broadcast
 * @throws If split fails (payload too large)
 */
export function broadcast(payload: Uint8Array, options: BroadcastOptions): BroadcastController {
  const cycles = options.cycles ?? 3;
  const gapMs = options.gapMs ?? 300;

  let cancelled = false;
  let resolvePromise: () => void;
  let rejectPromise: (error: Error) => void;
  const donePromise = new Promise<void>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });

  // Start the broadcast asynchronously
  void runBroadcast();

  return {
    cancel() {
      cancelled = true;
    },
    done: donePromise,
  };

  async function runBroadcast(): Promise<void> {
    await Promise.resolve();
    try {
      // Step 1: Play hush frames if provided (once only, never repeated)
      if (options.hush) {
        const hushSplit = splitPayload(options.hush, {
          kind: 2, // notice
          flags: { compressed: false, locked: false, broadcast: true },
          rng: () => Math.floor(options.rng() * 256),
        });

        if (!hushSplit.ok) {
          rejectPromise(new Error(`Hush split failed: ${hushSplit.error}`));
          return;
        }

        for (let i = 0; i < hushSplit.frames.length; i++) {
          if (cancelled) {
            resolvePromise();
            return;
          }

          const frame = hushSplit.frames[i]!;
          // Resalt hush frames (always resalt, even on first play)
          const resalted = resaltFrame(frame, Math.floor(options.rng() * 256));
          const encodeResult = options.modem.encode(resalted);

          if (!encodeResult.ok) {
            rejectPromise(new Error(`Hush encode failed: ${encodeResult.error}`));
            return;
          }

          if (cancelled) {
            resolvePromise();
            return;
          }

          await options.playAudio(encodeResult.samples);

          if (cancelled) {
            resolvePromise();
            return;
          }

          // Gap after each hush frame except the last
          if (i < hushSplit.frames.length - 1) {
            await options.wait(gapMs);

            if (cancelled) {
              resolvePromise();
              return;
            }
          }
        }

        // Gap after all hush frames before main payload
        await options.wait(gapMs);

        if (cancelled) {
          resolvePromise();
          return;
        }
      }

      // Step 2: Split main payload
      const mainSplit = splitPayload(payload, {
        kind: options.kind,
        flags: options.flags,
        rng: () => Math.floor(options.rng() * 256),
      });

      if (!mainSplit.ok) {
        rejectPromise(new Error(`Payload split failed: ${mainSplit.error}`));
        return;
      }

      const frames = mainSplit.frames;
      const totalFrames = frames.length;

      // Step 3: Broadcast main payload frames across all cycles
      for (let cycle = 0; cycle < cycles; cycle++) {
        for (let frameIndex = 0; frameIndex < frames.length; frameIndex++) {
          if (cancelled) {
            resolvePromise();
            return;
          }

          let frame = frames[frameIndex]!;

          // Resalt on cycles 1 and 2
          if (cycle > 0) {
            frame = resaltFrame(frame, Math.floor(options.rng() * 256));
          }

          const encodeResult = options.modem.encode(frame);

          if (!encodeResult.ok) {
            rejectPromise(new Error(`Frame encode failed: ${encodeResult.error}`));
            return;
          }

          if (cancelled) {
            resolvePromise();
            return;
          }

          await options.playAudio(encodeResult.samples);

          if (cancelled) {
            resolvePromise();
            return;
          }

          // Fire progress callback
          if (options.onProgress) {
            options.onProgress({
              cycle,
              frame: frameIndex,
              total: totalFrames,
            });
          }

          // Gap between frames (except after the last frame of a cycle)
          const isLastFrameOfCycle = frameIndex === frames.length - 1;
          if (!isLastFrameOfCycle) {
            await options.wait(gapMs);

            if (cancelled) {
              resolvePromise();
              return;
            }
          }
        }
      }

      resolvePromise();
    } catch (error) {
      // Propagate any unexpected errors to caller
      rejectPromise(error instanceof Error ? error : new Error(String(error)));
    }
  }
}
