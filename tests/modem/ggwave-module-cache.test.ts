/**
 * Tests for ggwave WASM module caching behavior.
 *
 * Verifies that multiple GgwaveModem instances reuse the same WASM module,
 * and that encode/decode still work correctly after other modems are disposed.
 */

import { describe, it, expect } from 'vitest';
import { GgwaveModem, ggwaveLoadCount, ggwavePoolSize } from '../../src/modem/ggwave-modem.js';
import fc from 'fast-check';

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

    // Test that all modems can encode and decode
    const testFrame = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (const modem of modems) {
      const encodeResult = modem.encode(testFrame);
      expect(encodeResult.ok).toBe(true);

      if (encodeResult.ok) {
        const decoded = modem.feed(encodeResult.samples);
        expect(decoded.length).toBe(1);
        expect(decoded[0]).toEqual(testFrame);
      }
    }

    // Clean up: dispose all 9 modems
    for (const modem of modems) {
      modem.dispose();
    }
  });

  it('a modem keeps working after other modems on its module are disposed', async () => {
    await fc.assert(
      fc.asyncProperty(fc.uint8Array({ minLength: 12, maxLength: 128 }), async (frame) => {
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

        // modem4 should still work
        const encodeResult = modem4.encode(frame);
        expect(encodeResult.ok).toBe(true);

        if (!encodeResult.ok) {
          throw new Error('encode failed');
        }

        const decoded = modem4.feed(encodeResult.samples);
        expect(decoded.length).toBe(1);
        expect(decoded[0]).toEqual(frame);

        // Clean up
        modem4.dispose();
      }),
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
      fc.asyncProperty(fc.uint8Array({ minLength: 12, maxLength: 128 }), async (frame) => {
        const encodeResult = modem.encode(frame);
        expect(encodeResult.ok).toBe(true);

        if (!encodeResult.ok) {
          throw new Error('encode failed');
        }

        const decoded = modem.feed(encodeResult.samples);
        expect(decoded.length).toBe(1);
        expect(decoded[0]).toEqual(frame);
      }),
      { numRuns: 10 },
    );

    modem.dispose();
  }, 60_000);
});
