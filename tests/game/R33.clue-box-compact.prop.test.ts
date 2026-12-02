/**
 * Property test for R33: compact clue box encoding.
 * For any valid box generated covering every box shape the game makes,
 * decodeClueBox(encodeClueBox(box)) === box.
 */

import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { encodeClueBox, decodeClueBox } from '../../src/game/messages.js';
import type { HushClue } from '../../src/game/types.js';

describe('R33: compact clue box encoding', () => {
  // Arbitrary for a single HushClue (all 4 kinds, seats 0-7)
  const clueArbitrary = fc.oneof(
    // human
    fc.record({
      kind: fc.constant('human' as const),
      a: fc.integer({ min: 0, max: 7 }),
    }),
    // one-of with 2 ids
    fc.record({
      kind: fc.constant('one-of' as const),
      ids: fc
        .tuple(fc.integer({ min: 0, max: 7 }), fc.integer({ min: 0, max: 7 }))
        .map(([a, b]) => (a < b ? [a, b] : [b, a])),
    }),
    // one-of with 3 ids
    fc.record({
      kind: fc.constant('one-of' as const),
      ids: fc
        .tuple(
          fc.integer({ min: 0, max: 7 }),
          fc.integer({ min: 0, max: 7 }),
          fc.integer({ min: 0, max: 7 })
        )
        .map(([a, b, c]) => {
          const sorted = [a, b, c].sort((x, y) => x - y);
          return sorted;
        }),
    }),
    // next-to
    fc.record({
      kind: fc.constant('next-to' as const),
      a: fc.integer({ min: 0, max: 7 }),
    }),
    // same-side
    fc.record({
      kind: fc.constant('same-side' as const),
      a: fc.integer({ min: 0, max: 7 }),
      b: fc.integer({ min: 0, max: 7 }),
    }).map((clue) => (clue.a < clue.b ? clue : { kind: 'same-side' as const, a: clue.b, b: clue.a }))
  );

  // Arbitrary for a clue box covering every shape the game makes
  const boxArbitrary = fc.oneof(
    // Normal: 1 clear, 1 foggy
    fc.record({
      clear: fc.array(clueArbitrary, { minLength: 1, maxLength: 1 }),
      foggy: fc.array(clueArbitrary, { minLength: 1, maxLength: 1 }),
    }),
    // Double: 2 clear, 1 foggy
    fc.record({
      clear: fc.array(clueArbitrary, { minLength: 2, maxLength: 2 }),
      foggy: fc.array(clueArbitrary, { minLength: 1, maxLength: 1 }),
    }),
    // Blackout: 0 clear, 0 foggy (mutable arrays so they type-check)
    fc.constant(null).map(() => ({ clear: [] as HushClue[], foggy: [] as HushClue[] }))
  );

  it('round-trip: decodeClueBox(encodeClueBox(box)) === box', () => {
    fc.assert(
      fc.property(boxArbitrary, (box) => {
        const encoded = encodeClueBox(box);
        const result = decodeClueBox(encoded);

        if (!result.ok) {
          throw new Error(`decodeClueBox failed: ${result.error}`);
        }

        const decoded = result.box;

        // Check clear array
        if (decoded.clear.length !== box.clear.length) {
          throw new Error(
            `clear length mismatch: expected ${box.clear.length}, got ${decoded.clear.length}`
          );
        }

        for (let i = 0; i < box.clear.length; i++) {
          const original = box.clear[i]!;
          const roundtrip = decoded.clear[i]!;
          assertClueEqual(original, roundtrip);
        }

        // Check foggy array
        if (decoded.foggy.length !== box.foggy.length) {
          throw new Error(
            `foggy length mismatch: expected ${box.foggy.length}, got ${decoded.foggy.length}`
          );
        }

        for (let i = 0; i < box.foggy.length; i++) {
          const original = box.foggy[i]!;
          const roundtrip = decoded.foggy[i]!;
          assertClueEqual(original, roundtrip);
        }
      }),
      { numRuns: 50 }
    );
  });

  it('blackout box (empty arrays) encodes to 2 bytes', () => {
    const box = { clear: [], foggy: [] };
    const encoded = encodeClueBox(box);

    if (encoded.length !== 2) {
      throw new Error(`blackout box should be 2 bytes, got ${encoded.length}`);
    }

    const result = decodeClueBox(encoded);
    if (!result.ok) {
      throw new Error(`decodeClueBox failed: ${result.error}`);
    }

    if (result.box.clear.length !== 0 || result.box.foggy.length !== 0) {
      throw new Error('blackout box should decode to empty arrays');
    }
  });

  it('normal box (1 clear, 1 foggy) encodes to at most 6 bytes', () => {
    fc.assert(
      fc.property(clueArbitrary, clueArbitrary, (clear, foggy) => {
        const box = { clear: [clear], foggy: [foggy] };
        const encoded = encodeClueBox(box);

        if (encoded.length > 6) {
          throw new Error(`normal box should be <= 6 bytes, got ${encoded.length}`);
        }
      }),
      { numRuns: 50 }
    );
  });

  it('double box (2 clear, 1 foggy) encodes to at most 8 bytes', () => {
    fc.assert(
      fc.property(clueArbitrary, clueArbitrary, clueArbitrary, (clear1, clear2, foggy) => {
        const box = { clear: [clear1, clear2], foggy: [foggy] };
        const encoded = encodeClueBox(box);

        if (encoded.length > 8) {
          throw new Error(`double box should be <= 8 bytes, got ${encoded.length}`);
        }
      }),
      { numRuns: 50 }
    );
  });

  it('malformed bytes return { ok: false }', () => {
    // Too short (< 2 bytes)
    const result1 = decodeClueBox(new Uint8Array([1]));
    if (result1.ok) {
      throw new Error('should reject too-short bytes');
    }

    // Clear count > 2
    const result2 = decodeClueBox(new Uint8Array([3, 0, 0, 0, 0, 0, 0]));
    if (result2.ok) {
      throw new Error('should reject clear count > 2');
    }

    // Foggy count > 1
    const result3 = decodeClueBox(new Uint8Array([0, 2, 0, 0, 0, 0]));
    if (result3.ok) {
      throw new Error('should reject foggy count > 1');
    }

    // Truncated (clear count says 1 clue, but not enough bytes)
    const result4 = decodeClueBox(new Uint8Array([1, 0]));
    if (result4.ok) {
      throw new Error('should reject truncated bytes');
    }
  });
});

/**
 * Assert that two clues are equal.
 */
function assertClueEqual(a: HushClue, b: HushClue): void {
  if (a.kind !== b.kind) {
    throw new Error(`kind mismatch: expected ${a.kind}, got ${b.kind}`);
  }

  if (a.kind === 'human' && b.kind === 'human') {
    if (a.a !== b.a) {
      throw new Error(`human.a mismatch: expected ${a.a}, got ${b.a}`);
    }
  } else if (a.kind === 'one-of' && b.kind === 'one-of') {
    if (a.ids.length !== b.ids.length) {
      throw new Error(`one-of.ids length mismatch: expected ${a.ids.length}, got ${b.ids.length}`);
    }
    for (let i = 0; i < a.ids.length; i++) {
      if (a.ids[i] !== b.ids[i]) {
        throw new Error(`one-of.ids[${i}] mismatch: expected ${a.ids[i]}, got ${b.ids[i]}`);
      }
    }
  } else if (a.kind === 'next-to' && b.kind === 'next-to') {
    if (a.a !== b.a) {
      throw new Error(`next-to.a mismatch: expected ${a.a}, got ${b.a}`);
    }
  } else if (a.kind === 'same-side' && b.kind === 'same-side') {
    if (a.a !== b.a) {
      throw new Error(`same-side.a mismatch: expected ${a.a}, got ${b.a}`);
    }
    if (a.b !== b.b) {
      throw new Error(`same-side.b mismatch: expected ${a.b}, got ${b.b}`);
    }
  }
}
