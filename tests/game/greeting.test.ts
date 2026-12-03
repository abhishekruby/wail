import { describe, it, expect } from 'vitest';
import { ghostGreeting, greetingPoolFor } from '../../src/game/greeting.js';
import { defaultMemory } from '../../src/game/memory.js';

describe('greeting', () => {
  const names = ['You', 'Alice', 'Bob', 'Charlie', 'Dana'];
  let callCount = 0;
  const deterministicRNG = () => {
    callCount++;
    return 0.5; // Always picks middle of pool
  };

  it('picks first visit greeting for new player', () => {
    const memory = defaultMemory();
    const line = ghostGreeting(memory, names, deterministicRNG, 'en');
    const pool = greetingPoolFor(memory, 'en');
    expect(pool).toContain(line);
    expect(pool).toEqual(greetingPoolFor(defaultMemory(), 'en')); // ensure it's the first visit pool
  });

  it('picks after winning greeting', () => {
    const memory = defaultMemory();
    memory.nights = 1;
    memory.lastWinner = 'living';
    memory.lastRole = 'Living';
    const line = ghostGreeting(memory, names, deterministicRNG, 'en');
    const pool = greetingPoolFor(memory, 'en');
    expect(pool).toContain(line);
    // Verify it's NOT from first visit pool
    expect(pool).not.toEqual(greetingPoolFor(defaultMemory(), 'en'));
  });

  it('picks after losing greeting', () => {
    const memory = defaultMemory();
    memory.nights = 1;
    memory.lastWinner = 'possessed';
    memory.lastRole = 'Living';
    const line = ghostGreeting(memory, names, deterministicRNG, 'en');
    const pool = greetingPoolFor(memory, 'en');
    expect(pool).toContain(line);
    expect(pool).not.toEqual(greetingPoolFor(defaultMemory(), 'en'));
  });

  it('picks after possessed greeting', () => {
    const memory = defaultMemory();
    memory.nights = 1;
    memory.lastRole = 'Possessed';
    const line = ghostGreeting(memory, names, deterministicRNG, 'en');
    const pool = greetingPoolFor(memory, 'en');
    expect(pool).toContain(line);
    expect(pool).not.toEqual(greetingPoolFor(defaultMemory(), 'en'));
  });

  it('picks long streak greeting', () => {
    const memory = defaultMemory();
    memory.nights = 3;
    memory.streak = 3;
    const line = ghostGreeting(memory, names, deterministicRNG, 'en');
    const pool = greetingPoolFor(memory, 'en');
    expect(pool).toContain(line);
    expect(pool).not.toEqual(greetingPoolFor(defaultMemory(), 'en'));
  });

  it('never returns the same line as lastGreeting', () => {
    const memory = defaultMemory();
    memory.lastGreeting = 'You are new. Let us see how long you last.';
    
    const line = ghostGreeting(memory, names, () => 0, 'en');
    expect(line).not.toBe(memory.lastGreeting);
  });

  it('supports Hindi', () => {
    const memory = defaultMemory();
    const line = ghostGreeting(memory, names, deterministicRNG, 'hi');
    // Check for Devanagari script (Hindi uses Unicode range U+0900 to U+097F)
    expect(/[\u0900-\u097F]/.test(line)).toBe(true);
  });

  it('retries up to 10 times if same line is picked', () => {
    const memory = defaultMemory();
    memory.lastGreeting = 'Another soul arrives. Welcome.'; // The second line in firstVisit pool
    
    let attempts = 0;
    const rng = () => {
      attempts++;
      return attempts > 5 ? 0 : 0.5; // First 5 attempts return 0.5 (second line), then 0 (first line)
    };
    
    const line = ghostGreeting(memory, names, rng, 'en');
    expect(line).not.toBe(memory.lastGreeting);
    expect(attempts).toBeGreaterThan(1);
  });
});
