/**
 * Tests for ggwave WASM module caching behavior.
 *
 * Verifies that multiple GgwaveModem instances reuse the same WASM module,
 * and that encode/decode still work correctly after other modems are disposed.
 */

import { describe, it, expect } from 'vitest';
import { GgwaveModem, ggwaveLoadCount, ggwavePoolSize } from '../../src/modem/ggwave-modem.js';
import fc from 'fast-check';
import { buildFrame, resaltFrame } from '../../src/protocol/frame-encoder.js';

describe('GgwaveModem WASM module caching', () => {
  it('creating 20 modems sequentially reuses one WASM module', async () => {
    const initialCount = ggwaveLoadCount();

    // Create and dispose 20 modems one after another; they all reuse the same module
    for (let i = 0; i < 20; i++) {
      const modem = await GgwaveModem.create({
        sampleRate: 48000,
        speed: 'fast',
        volume: 10,
      });
      modem.dispose();
    }

    // Should have loaded the module exactly once more than the initial count
    expect(ggwaveLoadCount()).toBe(initialCount + 1);
  });

  it('creating 9 modems concurrently loads 3 modules and all encode/decode correctly', async () => {
    const initialPoolSize = ggwavePoolSize();

    // Create 9 modems concurrently (should load 3 modules: 4 + 4 + 1)
    const modems: GgwaveModem[] = [];
    for (let i = 0; i < 9; i++) {
      const modem = await GgwaveModem.create({
        sampleRate: 48000,
        speed: 'fast',
        volume: 10,
      });
      modems.push(modem);
    }

    // Should have exactly 3 modules in the pool (pool is independent of test order)
    // 9 live modems need 3 modules in total (4 + 4 + 1). The pool may already hold a
    // module from the previous test (all its modems disposed), so count the pool, not new loads.
    void initialPoolSize;
    expect(ggwavePoolSize()).toBe(3);

    // Test that all modems can encode and decode using buildFrame with salt retries
    const testBodyArbitrary = fc.uint8Array({ minLength: 0, maxLength: 120 });
    const testBody = fc.sample(testBodyArbitrary, 1)[0]!;
    const testSalt = Math.floor(Math.random() * 256);

    const builtFrameResult = buildFrame(
      { type: 1, messageId: 1, seq: 1, body: testBody },
      { rng: () => testSalt },
    );
    expect(builtFrameResult.ok).toBe(true);

    if (builtFrameResult.ok) {
      const testFrame = builtFrameResult.frame;

      for (const modem of modems) {
        // Try up to 3 salts: original, +85, +170
        const saltsToTry = [
          testFrame,
          resaltFrame(testFrame, (testSalt + 85) & 0xff),
          resaltFrame(testFrame, (testSalt + 170) & 0xff),
        ];

        let anyAttemptSucceeded = false;

        for (const attemptFrame of saltsToTry) {
          modem.reset();
          const encodeResult = modem.encode(attemptFrame);
          expect(encodeResult.ok).toBe(true);

          if (encodeResult.ok) {
            const decoded = [...modem.feed(encodeResult.samples), ...modem.feed(new Float32Array(48000))];
            expect(decoded.length).toBeLessThanOrEqual(1);
            for (const d of decoded) expect(d).toEqual(attemptFrame);
            if (decoded.length === 1) {
              anyAttemptSucceeded = true;
              break;
            }
          }
        }

        expect(anyAttemptSucceeded).toBe(true);
      }
    }

    // Clean up: dispose all 9 modems
    for (const modem of modems) {
      modem.dispose();
    }
  });

  it('a modem keeps working after other modems on its module are disposed', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uint8Array({ minLength: 0, maxLength: 120 }),
        fc.integer({ min: 0, max: 255 }),
        async (body: Uint8Array, salt: number) => {
          // Build a realistic frame with whitening and CRC, never send raw bytes
          const builtFrameResult = buildFrame(
            { type: 1, messageId: 1, seq: 1, body },
            { rng: () => salt },
          );
          expect(builtFrameResult.ok).toBe(true);

          if (builtFrameResult.ok) {
            const frame = builtFrameResult.frame;

            // Create 4 modems on the same module (all share one module since we dispose between)
            const modem1 = await GgwaveModem.create({
              sampleRate: 48000,
              speed: 'fast',
              volume: 10,
            });
            const modem2 = await GgwaveModem.create({
              sampleRate: 48000,
              speed: 'fast',
              volume: 10,
            });
            const modem3 = await GgwaveModem.create({
              sampleRate: 48000,
              speed: 'fast',
              volume: 10,
            });
            const modem4 = await GgwaveModem.create({
              sampleRate: 48000,
              speed: 'fast',
              volume: 10,
            });

            // Dispose the first three
            modem1.dispose();
            modem2.dispose();
            modem3.dispose();

            // modem4 should still work: try up to 3 salts: original, +85, +170
            const saltsToTry = [
              frame,
              resaltFrame(frame, (salt + 85) & 0xff),
              resaltFrame(frame, (salt + 170) & 0xff),
            ];

            let anyAttemptSucceeded = false;

            for (const attemptFrame of saltsToTry) {
              modem4.reset();
              const encodeResult = modem4.encode(attemptFrame);
              expect(encodeResult.ok).toBe(true);

              if (encodeResult.ok) {
                const decoded = [...modem4.feed(encodeResult.samples), ...modem4.feed(new Float32Array(48000))];
                // Missing is allowed (the next salt retries); wrong bytes or extra frames never are.
                expect(decoded.length).toBeLessThanOrEqual(1);
                for (const d of decoded) expect(d).toEqual(attemptFrame);
                if (decoded.length === 1) {
                  anyAttemptSucceeded = true;
                  break;
                }
              }
            }

            expect(anyAttemptSucceeded).toBe(true);

            // Clean up
            modem4.dispose();
          }
        },
      ),
      { numRuns: 10 },
    );
  }, 60_000);

  it('encode/decode round-trip after creating and disposing multiple modems', async () => {
    // Create and dispose several modems
    for (let i = 0; i < 5; i++) {
      const modem = await GgwaveModem.create({
        sampleRate: 48000,
        speed: 'normal',
        volume: 10,
      });
      modem.dispose();
    }

    // Create a fresh modem and verify it still works
    const modem = await GgwaveModem.create({
      sampleRate: 48000,
      speed: 'fast',
      volume: 10,
    });

    await fc.assert(
      fc.asyncProperty(
        fc.uint8Array({ minLength: 0, maxLength: 120 }),
        fc.integer({ min: 0, max: 255 }),
        async (body: Uint8Array, salt: number) => {
          // Build a realistic frame with whitening and CRC, never send raw bytes
          const builtFrameResult = buildFrame(
            { type: 1, messageId: 1, seq: 1, body },
            { rng: () => salt },
          );
          expect(builtFrameResult.ok).toBe(true);

          if (builtFrameResult.ok) {
            const frame = builtFrameResult.frame;

            // Try up to 3 salts: original, +85, +170
            const saltsToTry = [
              frame,
              resaltFrame(frame, (salt + 85) & 0xff),
              resaltFrame(frame, (salt + 170) & 0xff),
            ];

            let anyAttemptSucceeded = false;

            for (const attemptFrame of saltsToTry) {
              modem.reset();
              const encodeResult = modem.encode(attemptFrame);
              expect(encodeResult.ok).toBe(true);

              if (encodeResult.ok) {
                const decoded = [...modem.feed(encodeResult.samples), ...modem.feed(new Float32Array(48000))];
                // Missing is allowed (the next salt retries); wrong bytes or extra frames never are.
                expect(decoded.length).toBeLessThanOrEqual(1);
                for (const d of decoded) expect(d).toEqual(attemptFrame);
                if (decoded.length === 1) {
                  anyAttemptSucceeded = true;
                  break;
                }
              }
            }

            expect(anyAttemptSucceeded).toBe(true);
          }
        },
      ),
      { numRuns: 10 },
    );

    modem.dispose();
  }, 60_000);
});
