/**
 * Property tests for frame-rate utility (R38.6)
 */
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { shouldGoLowPower } from '../../src/ui/table/frame-rate.ts';

describe('R38.6: shouldGoLowPower', () => {
  it('never returns true on steady 60 FPS stream', () => {
    fc.assert(
      fc.property(fc.integer({ min: 120, max: 300 }), (count) => {
        const frameTimes = Array(count).fill(1 / 60);
        expect(shouldGoLowPower(frameTimes)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it('always returns true after 3 seconds of 30 FPS', () => {
    fc.assert(
      fc.property(fc.integer({ min: 90, max: 200 }), (count) => {
        const frameTimes = Array(count).fill(1 / 30);
        expect(shouldGoLowPower(frameTimes)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('returns false for empty array', () => {
    expect(shouldGoLowPower([])).toBe(false);
  });

  it('returns false when buffer has less than 3 seconds of data', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 89 }), (count) => {
        const frameTimes = Array(count).fill(1 / 30);
        expect(shouldGoLowPower(frameTimes)).toBe(false);
      }),
      { numRuns: 50 },
    );
  });

  it('is monotonic: once triggered, stays triggered with more low-FPS frames', () => {
    fc.assert(
      fc.property(fc.integer({ min: 120, max: 200 }), (count) => {
        const frameTimes = Array(count).fill(1 / 30);
        const firstResult = shouldGoLowPower(frameTimes);

        // Add one more low-FPS frame
        frameTimes.push(1 / 30);
        const secondResult = shouldGoLowPower(frameTimes);

        if (firstResult) {
          expect(secondResult).toBe(true);
        }
      }),
      { numRuns: 50 },
    );
  });

  it('detects mixed stream that averages below 40 FPS', () => {
    // 2 seconds at 60 FPS (120 frames) + 1 second at 20 FPS (20 frames)
    // Total: 140 frames in 3.333 seconds = ~42 FPS average
    // Then add more 20 FPS frames to drop below 40
    const good = Array(120).fill(1 / 60);
    const bad = Array(60).fill(1 / 20);
    expect(shouldGoLowPower([...good, ...bad])).toBe(true);
  });

  it('does not trigger on occasional lag spike', () => {
    // 3 seconds at 60 FPS with a few lag spikes
    const frames = Array(180).fill(1 / 60);
    frames[50] = 0.1; // 10 FPS spike
    frames[100] = 0.08; // 12.5 FPS spike
    frames[150] = 0.09; // 11 FPS spike

    // Average is still above 40 FPS
    expect(shouldGoLowPower(frames)).toBe(false);
  });
});
