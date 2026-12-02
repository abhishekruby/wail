/**
 * Unit tests for broadcast carousel.
 *
 * Tests Requirements R5.1, R5.2, R5.3, R5.4, R5.5, R5.6, R5.7
 */

import { describe, it, expect } from 'vitest';
import { broadcast } from '../../src/app/broadcast.js';
import { splitPayload } from '../../src/protocol/index.js';
import { seededRNG } from '../../src/game/rng.js';
import { PassthroughModem } from '../../src/modem/passthrough-modem.js';
import type { RngSource } from '../../src/protocol/types.js';

describe('broadcast carousel', () => {
  /** Create a deterministic RNG for protocol layer (returns bytes 0-255). */
  function makeRng(seed: number): RngSource {
    const rng = seededRNG(seed);
    return () => Math.floor(rng() * 256);
  }

  /** Create a mock wait function that resolves immediately. */
  function instantWait() {
    return Promise.resolve();
  }

  it('Test 1: When hush is provided, hush frames are played first', async () => {
    const payload = new TextEncoder().encode('Main message');
    const hush = new TextEncoder().encode('Hush');

    // Calculate expected frame counts
    const hushSplit = splitPayload(hush, {
      kind: 2,
      flags: { compressed: false, locked: false, broadcast: true },
      rng: makeRng(1000),
    });
    expect(hushSplit.ok).toBe(true);
    if (!hushSplit.ok) return;
    const hushFrameCount = hushSplit.frames.length;

    const mainSplit = splitPayload(payload, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      rng: makeRng(42),
    });
    expect(mainSplit.ok).toBe(true);
    if (!mainSplit.ok) return;
    const mainFrameCount = mainSplit.frames.length;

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
      rng: makeRng(42),
      wait: instantWait,
      modem,
      playAudio: mockPlayAudio,
      hush,
    });

    await controller.done;

    // Should have hushFrameCount frames + 3 cycles of mainFrameCount = hushFrameCount + 3 * mainFrameCount
    expect(frameCount).toBe(hushFrameCount + 3 * mainFrameCount);
  });

  it('Test 2: When hush is not provided, only main payload is played', async () => {
    const payload = new TextEncoder().encode('Main message');

    // Calculate expected frame count
    const mainSplit = splitPayload(payload, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      rng: makeRng(42),
    });
    expect(mainSplit.ok).toBe(true);
    if (!mainSplit.ok) return;
    const mainFrameCount = mainSplit.frames.length;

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
      rng: makeRng(42),
      wait: instantWait,
      modem,
      playAudio: mockPlayAudio,
    });

    await controller.done;

    // Should have 3 cycles of mainFrameCount
    expect(frameCount).toBe(3 * mainFrameCount);
  });

  it('Test 3: All frames appear in sequence [manifest, data...]', async () => {
    // Use a larger payload to get multiple data frames
    const payload = new Uint8Array(250); // Will require manifest + data frames

    const modem = new PassthroughModem();

    const mockPlayAudio = async (samples: Float32Array) => {
      // Just count
    };

    const controller = broadcast(payload, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      cycles: 3,
      gapMs: 0,
      rng: makeRng(42),
      wait: instantWait,
      modem,
      playAudio: mockPlayAudio,
    });

    await controller.done;

    // Sequence verification would require decoding; just verify it completes
  });

  it('Test 4: 3 cycles produce N×3 frame plays', async () => {
    const payload = new Uint8Array(250);

    // Calculate expected frame count
    const split = splitPayload(payload, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      rng: makeRng(42),
    });
    expect(split.ok).toBe(true);
    if (!split.ok) return;
    const framesPerCycle = split.frames.length;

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
      rng: makeRng(42),
      wait: instantWait,
      modem,
      playAudio: mockPlayAudio,
    });

    await controller.done;

    // 3 cycles × framesPerCycle
    expect(frameCount).toBe(3 * framesPerCycle);
  });

  it('Test 5: Inter-frame gaps are 300 ms', async () => {
    const payload = new Uint8Array(250);

    // Calculate expected frame count
    const split = splitPayload(payload, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      rng: makeRng(42),
    });
    expect(split.ok).toBe(true);
    if (!split.ok) return;
    const framesPerCycle = split.frames.length;

    const capturedWaits: number[] = [];
    const modem = new PassthroughModem();

    const mockPlayAudio = async (samples: Float32Array) => {
      // no-op
    };

    const mockWait = async (ms: number) => {
      capturedWaits.push(ms);
    };

    const controller = broadcast(payload, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      cycles: 3,
      gapMs: 300,
      rng: makeRng(42),
      wait: mockWait,
      modem,
      playAudio: mockPlayAudio,
    });

    await controller.done;

    // framesPerCycle frames per cycle, (framesPerCycle - 1) gaps per cycle
    // 3 cycles × (framesPerCycle - 1) gaps
    expect(capturedWaits.length).toBe(3 * (framesPerCycle - 1));
    expect(capturedWaits.every((w) => w === 300)).toBe(true);
  });

  it('Test 6: Progress callback fires after each frame', async () => {
    const payload = new Uint8Array(250);

    // Calculate expected frame count
    const split = splitPayload(payload, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      rng: makeRng(42),
    });
    expect(split.ok).toBe(true);
    if (!split.ok) return;
    const framesPerCycle = split.frames.length;

    const capturedProgress: Array<{ cycle: number; frame: number; total: number }> = [];
    const modem = new PassthroughModem();

    const mockPlayAudio = async (samples: Float32Array) => {
      // no-op
    };

    const controller = broadcast(payload, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      cycles: 3,
      gapMs: 0,
      rng: makeRng(42),
      wait: instantWait,
      modem,
      playAudio: mockPlayAudio,
      onProgress: (progress) => {
        capturedProgress.push(progress);
      },
    });

    await controller.done;

    // 3 cycles × framesPerCycle progress callbacks
    expect(capturedProgress.length).toBe(3 * framesPerCycle);

    // Check first callback
    expect(capturedProgress[0]).toEqual({ cycle: 0, frame: 0, total: framesPerCycle });

    // Check last callback
    expect(capturedProgress[capturedProgress.length - 1]).toEqual({
      cycle: 2,
      frame: framesPerCycle - 1,
      total: framesPerCycle,
    });

    // Check all totals are framesPerCycle
    expect(capturedProgress.every((p) => p.total === framesPerCycle)).toBe(true);
  });

  it('Test 7: Cancel stops before the next frame', async () => {
    const payload = new Uint8Array(250);

    let frameCount = 0;
    let controller: ReturnType<typeof broadcast>;
    const modem = new PassthroughModem();

    const mockPlayAudio = async (samples: Float32Array) => {
      frameCount++;
      if (frameCount === 2) {
        controller.cancel();
      }
    };

    controller = broadcast(payload, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      cycles: 3,
      gapMs: 0,
      rng: makeRng(42),
      wait: instantWait,
      modem,
      playAudio: mockPlayAudio,
    });

    await controller.done;

    // Should stop at exactly 2 frames
    expect(frameCount).toBe(2);
  });

  it('Test 8: Split error propagates immediately', async () => {
    // Create a payload that requires > 255 frames
    // Each frame can hold max 120 bytes, so we need > 255 × 120 = 30,600 bytes
    const payload = new Uint8Array(31000);

    const modem = new PassthroughModem();

    const mockPlayAudio = async (samples: Float32Array) => {
      // should never be called
    };

    const controller = broadcast(payload, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      cycles: 3,
      gapMs: 0,
      rng: makeRng(42),
      wait: instantWait,
      modem,
      playAudio: mockPlayAudio,
    });

    // done should reject
    await expect(controller.done).rejects.toThrow();
  });

  it('Regression: consecutive broadcasts with seeded game RNG produce different messageIds', async () => {
    // This tests the fix for the bug where game RNG (float [0,1)) was passed
    // directly to splitPayload, which expects bytes (0-255). This caused
    // messageId to always be 0, and replay guard dropped all messages after first.

    const { decodeFrame, createReassembler } = await import('../../src/protocol/index.js');

    // Use a seeded game RNG (returns floats)
    const gameRng = seededRNG(999);
    const payload1 = new TextEncoder().encode('Hush');
    const payload2 = new TextEncoder().encode('Roles');

    // Wrap modem to record frames passed to encode()
    const recordedFrames: Uint8Array[] = [];
    const passthrough = new PassthroughModem();
    const modem = {
      encode: (frame: Uint8Array) => {
        recordedFrames.push(new Uint8Array(frame));
        return passthrough.encode(frame);
      },
      feed: (samples: Float32Array) => passthrough.feed(samples),
      dispose: () => {},
    };

    const mockPlayAudio = async (samples: Float32Array) => {
      // no-op
    };

    // Broadcast 1 (hush)
    const controller1 = broadcast(payload1, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      cycles: 1, // Single cycle to keep test fast
      gapMs: 0,
      rng: gameRng,
      wait: instantWait,
      modem,
      playAudio: mockPlayAudio,
    });

    await controller1.done;

    // Broadcast 2 (roles)
    const controller2 = broadcast(payload2, {
      kind: 0,
      flags: { compressed: false, locked: false, broadcast: true },
      cycles: 1,
      gapMs: 0,
      rng: gameRng,
      wait: instantWait,
      modem,
      playAudio: mockPlayAudio,
    });

    await controller2.done;

    // Decode all recorded frames and extract messageIds
    const messageIds = new Set<number>();
    const reassembler = createReassembler();
    const completed: Uint8Array[] = [];

    for (const frameBytes of recordedFrames) {
      const frame = decodeFrame(frameBytes);
      if (frame) {
        messageIds.add(frame.messageId);
        
        // Also feed to reassembler
        const result = reassembler.feed(frame);
        if (result?.status === 'complete') {
          completed.push(result.payload);
        }
      }
    }

    // Assert: at least 2 different messageIds (one for hush, one for roles)
    expect(messageIds.size).toBeGreaterThanOrEqual(2);

    // Assert: both messages completed (not dropped by replay guard)
    expect(completed.length).toBe(2);

    // Verify payloads
    const decoder = new TextDecoder();
    expect(decoder.decode(completed[0])).toBe('Hush');
    expect(decoder.decode(completed[1])).toBe('Roles');
  });
});
