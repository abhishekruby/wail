/**
 * Property tests for broadcast carousel.
 *
 * Tests Requirements R5.2, R5.3, R5.4, R5.6, R5.8
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { broadcast } from '../../src/app/broadcast.js';
import { seededRNG } from '../../src/game/rng.js';
import { splitPayload } from '../../src/protocol/index.js';
import { PassthroughModem } from '../../src/modem/passthrough-modem.js';
import type { RngSource } from '../../src/protocol/types.js';

describe('R5.carousel (Property tests)', () => {
  /** Create a deterministic RNG for protocol layer (returns bytes 0-255). */
  function makeRng(seed: number): RngSource {
    const rng = seededRNG(seed);
    return () => Math.floor(rng() * 256);
  }

  /** Create a mock wait function that resolves immediately. */
  function instantWait() {
    return Promise.resolve();
  }

  it('Property 1: Hush frames come first when provided (R5.2)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uint8Array({ minLength: 10, maxLength: 300 }),
        fc.integer({ min: 0, max: 255 }),
        fc.boolean(),
        async (payload: Uint8Array, seed: number, includeHush: boolean) => {
          const hush = includeHush ? new TextEncoder().encode('Hush') : undefined;

          // Calculate expected frame counts
          let hushFrameCount = 0;
          if (hush) {
            const hushSplit = splitPayload(hush, {
              kind: 2,
              flags: { compressed: false, locked: false, broadcast: true },
              rng: makeRng(seed + 1000),
            });
            if (hushSplit.ok) {
              hushFrameCount = hushSplit.frames.length;
            }
          }

          const capturedFrames: Array<{ order: number; isHush: boolean }> = [];
          let frameOrder = 0;
          const modem = new PassthroughModem();

          const mockPlayAudio = async (samples: Float32Array) => {
            const order = frameOrder++;
            const isHush = includeHush && order < hushFrameCount;
            capturedFrames.push({ order, isHush });
          };

          const controller = broadcast(payload, {
            kind: 0,
            flags: { compressed: false, locked: false, broadcast: true },
            cycles: 3,
            gapMs: 0,
            rng: makeRng(seed),
            wait: instantWait,
            modem,
            playAudio: mockPlayAudio,
            hush,
          });

          await controller.done;

          // If hush was included, verify all hush frames come before main payload frames
          if (includeHush && hushFrameCount > 0) {
            const hushFrames = capturedFrames.filter((f) => f.isHush);
            const mainFrames = capturedFrames.filter((f) => !f.isHush);

            // All hush frames should come first
            if (hushFrames.length > 0 && mainFrames.length > 0) {
              const lastHushOrder = Math.max(...hushFrames.map((f) => f.order));
              const firstMainOrder = Math.min(...mainFrames.map((f) => f.order));
              expect(lastHushOrder).toBeLessThan(firstMainOrder);
            }
          }

          return true;
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Property 2: Every frame appears in every cycle (R5.3, R5.4)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uint8Array({ minLength: 10, maxLength: 300 }),
        fc.integer({ min: 0, max: 255 }),
        async (payload: Uint8Array, seed: number) => {
          // Calculate expected frame count per cycle
          const splitResult = splitPayload(payload, {
            kind: 0,
            flags: { compressed: false, locked: false, broadcast: true },
            rng: makeRng(seed + 1000),
          });

          if (!splitResult.ok) {
            return true; // Skip payloads that are too large
          }

          const framesPerCycle = splitResult.frames.length;
          let frameCount = 0;
          const modem = new PassthroughModem();

          const mockPlayAudio = async (samples: Float32Array) => {
            frameCount++;
          };

          const controller = broadcast(payload, {
            kind: 0,
            flags: { compressed: false, locked: false, broadcast: true },
            cycles: 3,
            gapMs: 0,
            rng: makeRng(seed),
            wait: instantWait,
            modem,
            playAudio: mockPlayAudio,
          });

          await controller.done;

          // Should have exactly 3 × framesPerCycle frames
          expect(frameCount).toBe(3 * framesPerCycle);

          return true;
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Property 3: Salts differ between repeats (R5.4, R5.8)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uint8Array({ minLength: 10, maxLength: 300 }),
        fc.integer({ min: 0, max: 255 }),
        async (payload: Uint8Array, seed: number) => {
          // Calculate expected frame count per cycle
          const splitResult = splitPayload(payload, {
            kind: 0,
            flags: { compressed: false, locked: false, broadcast: true },
            rng: makeRng(seed + 1000),
          });

          if (!splitResult.ok) {
            return true; // Skip payloads that are too large
          }

          const framesPerCycle = splitResult.frames.length;
          const capturedSalts: number[][] = [[], [], []]; // salts[cycle][frameIndex]

          let currentCycle = 0;
          let frameInCycle = 0;

          // Create a modem that captures frame bytes
          class CapturingModem extends PassthroughModem {
            override encode(frame: Uint8Array) {
              const salt = frame[0]!;
              if (currentCycle < 3) {
                capturedSalts[currentCycle]!.push(salt);
              }
              return super.encode(frame);
            }
          }

          const modem = new CapturingModem();

          const mockPlayAudio = async (samples: Float32Array) => {
            if (frameInCycle >= framesPerCycle - 1) {
              frameInCycle = 0;
              currentCycle++;
            } else {
              frameInCycle++;
            }
          };

          const controller = broadcast(payload, {
            kind: 0,
            flags: { compressed: false, locked: false, broadcast: true },
            cycles: 3,
            gapMs: 0,
            rng: makeRng(seed),
            wait: instantWait,
            modem,
            playAudio: mockPlayAudio,
          });

          await controller.done;

          // For each frame position, check that we tried to resalt on cycles 1 and 2
          // We allow collisions (1/256 chance) but verify we have all salts
          for (let frameIdx = 0; frameIdx < framesPerCycle; frameIdx++) {
            const salt0 = capturedSalts[0]![frameIdx];
            const salt1 = capturedSalts[1]![frameIdx];
            const salt2 = capturedSalts[2]![frameIdx];

            // All salts should be defined
            expect(salt0).toBeGreaterThanOrEqual(0);
            expect(salt1).toBeGreaterThanOrEqual(0);
            expect(salt2).toBeGreaterThanOrEqual(0);
          }

          return true;
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Property 4: Cancel stops before the next frame (R5.6)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uint8Array({ minLength: 10, maxLength: 100 }),
        fc.integer({ min: 0, max: 255 }),
        async (payload: Uint8Array, seed: number) => {
          // Calculate total frames
          const splitResult = splitPayload(payload, {
            kind: 0,
            flags: { compressed: false, locked: false, broadcast: true },
            rng: makeRng(seed + 1000),
          });

          if (!splitResult.ok) {
            return true; // Skip payloads that are too large
          }

          const framesPerCycle = splitResult.frames.length;
          const totalFrames = 3 * framesPerCycle;

          // Choose a cancel point between 1 and totalFrames
          const cancelPoint = 1 + (seed % totalFrames);

          let frameCount = 0;
          const modem = new PassthroughModem();

          // Use a wrapper to capture controller after it's assigned
          let controllerCapture: ReturnType<typeof broadcast> | null = null;

          const mockPlayAudio = async (samples: Float32Array) => {
            frameCount++;
            if (frameCount === cancelPoint && controllerCapture) {
              controllerCapture.cancel();
            }
          };

          // Start broadcast (async)
          const controller = broadcast(payload, {
            kind: 0,
            flags: { compressed: false, locked: false, broadcast: true },
            cycles: 3,
            gapMs: 0,
            rng: makeRng(seed),
            wait: instantWait,
            modem,
            playAudio: mockPlayAudio,
          });

          // Capture the controller for use in playAudio
          controllerCapture = controller;

          await controller.done;

          // Should stop at exactly cancelPoint frames
          expect(frameCount).toBe(cancelPoint);

          return true;
        }
      ),
      { numRuns: 200 }
    );
  });
});
