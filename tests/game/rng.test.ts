import { describe, it, expect } from 'vitest';
import { seededRNG } from '../../src/game/rng.js';

describe('seededRNG', () => {
  it('produces the same sequence for the same seed', () => {
    const rng1 = seededRNG(42);
    const rng2 = seededRNG(42);

    for (let i = 0; i < 10; i++) {
      expect(rng1()).toBe(rng2());
    }
  });

  it('produces different first values for different seeds', () => {
    const rng1 = seededRNG(1);
    const rng2 = seededRNG(2);
    const rng3 = seededRNG(3);

    const a = rng1();
    const b = rng2();
    const c = rng3();

    expect(a).not.toBe(b);
    expect(b).not.toBe(c);
    expect(a).not.toBe(c);
  });

  it('produces values in [0, 1)', () => {
    const rng = seededRNG(123);

    for (let i = 0; i < 100; i++) {
      const val = rng();
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);
    }
  });
});
