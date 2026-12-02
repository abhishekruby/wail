/**
 * Unit test for isClueTrue (task 33 fix 2)
 */

import { describe, it, expect } from 'vitest';
import { isClueTrue } from '../../src/game/clues.js';
import type { Role, HushClue } from '../../src/game/types.js';

describe('isClueTrue', () => {
  const roles: Role[] = ['Living', 'Possessed', 'Living', 'Living', 'Possessed'];

  it('human: true when seat is Living', () => {
    expect(isClueTrue({ kind: 'human', a: 0 }, roles)).toBe(true);
    expect(isClueTrue({ kind: 'human', a: 2 }, roles)).toBe(true);
    expect(isClueTrue({ kind: 'human', a: 3 }, roles)).toBe(true);
  });

  it('human: false when seat is Possessed', () => {
    expect(isClueTrue({ kind: 'human', a: 1 }, roles)).toBe(false);
    expect(isClueTrue({ kind: 'human', a: 4 }, roles)).toBe(false);
  });

  it('one-of: true when at least one seat is Possessed', () => {
    expect(isClueTrue({ kind: 'one-of', ids: [0, 1] }, roles)).toBe(true); // seat 1 is Possessed
    expect(isClueTrue({ kind: 'one-of', ids: [1, 2] }, roles)).toBe(true); // seat 1 is Possessed
    expect(isClueTrue({ kind: 'one-of', ids: [0, 1, 2] }, roles)).toBe(true); // seat 1 is Possessed
    expect(isClueTrue({ kind: 'one-of', ids: [1, 4] }, roles)).toBe(true); // both are Possessed
  });

  it('one-of: false when no seat is Possessed', () => {
    expect(isClueTrue({ kind: 'one-of', ids: [0, 2] }, roles)).toBe(false);
    expect(isClueTrue({ kind: 'one-of', ids: [0, 2, 3] }, roles)).toBe(false);
  });

  it('next-to: true when a Possessed is next to the seat', () => {
    // Seat 0: neighbors are 4 (Possessed) and 1 (Possessed)
    expect(isClueTrue({ kind: 'next-to', a: 0 }, roles)).toBe(true);
    // Seat 2: neighbors are 1 (Possessed) and 3 (Living)
    expect(isClueTrue({ kind: 'next-to', a: 2 }, roles)).toBe(true);
    // Seat 3: neighbors are 2 (Living) and 4 (Possessed)
    expect(isClueTrue({ kind: 'next-to', a: 3 }, roles)).toBe(true);
  });

  it('next-to: false when no Possessed is next to the seat', () => {
    // Seat 1: neighbors are 0 (Living) and 2 (Living)
    expect(isClueTrue({ kind: 'next-to', a: 1 }, roles)).toBe(false);
    // Seat 4: neighbors are 3 (Living) and 0 (Living)
    expect(isClueTrue({ kind: 'next-to', a: 4 }, roles)).toBe(false);
  });

  it('same-side: true when both are Living or both are Possessed', () => {
    expect(isClueTrue({ kind: 'same-side', a: 0, b: 2 }, roles)).toBe(true); // both Living
    expect(isClueTrue({ kind: 'same-side', a: 1, b: 4 }, roles)).toBe(true); // both Possessed
    expect(isClueTrue({ kind: 'same-side', a: 2, b: 3 }, roles)).toBe(true); // both Living
  });

  it('same-side: false when one is Living and one is Possessed', () => {
    expect(isClueTrue({ kind: 'same-side', a: 0, b: 1 }, roles)).toBe(false);
    expect(isClueTrue({ kind: 'same-side', a: 2, b: 4 }, roles)).toBe(false);
  });
});
