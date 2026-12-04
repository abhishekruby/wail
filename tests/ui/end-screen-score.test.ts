/**
 * Test: EndScreen updateMemory double-count bug fix (spec 13 Part G task G17)
 * 
 * Bug: After the first game ever, the end screen showed "Humans 0 · Ghost 2"
 * while localStorage correctly had ghostWins: 1. Cause: updateMemory was called
 * on every render from the memory state, the effect set the state, triggering
 * a re-render, and updateMemory was applied again to the already-updated memory.
 * 
 * Fix: updatedMemory is computed once immediately (before render) from the
 * initial memory loaded at mount. The effect saves it once. scoreLine uses
 * updatedMemory, not the state memory.
 * 
 * This test verifies that the displayed score equals the saved one after one
 * game, without rendering the UI.
 */

import { describe, it, expect } from 'vitest';
import { endOfNightMemory, defaultMemory, loadMemory, saveMemory } from '../../src/game/memory.js';
import type { Role } from '../../src/game/types.js';
import { en } from '../../src/ui/i18n/en.js';

describe('EndScreen updateMemory double-count bug (G17)', () => {
  it('after one Ghost win from fresh memory, ghostWins is 1 and humanWins is 0', () => {
    const memory = defaultMemory();
    
    // Ghost won, player was Living (lost)
    const updated = endOfNightMemory(
      memory,
      'possessed',
      'Living',
      null, // was banished
      2, // possessed at seat 2
      ''
    );

    expect(updated.ghostWins).toBe(1);
    expect(updated.humanWins).toBe(0);
    expect(updated.nights).toBe(1);
  });

  it('save -> load round trip gives same score displayed by end screen', () => {
    // In-memory storage
    const storage = new Map<string, string>();
    const get = (k: string) => storage.get(k) ?? null;
    const set = (k: string, v: string) => storage.set(k, v);

    // Start fresh
    const memory = defaultMemory();
    
    // Ghost won
    const updated = endOfNightMemory(
      memory,
      'possessed',
      'Living',
      null,
      2,
      ''
    );

    // Save
    saveMemory(updated, set);

    // Load back
    const loaded = loadMemory(get);

    // Scores must match
    expect(loaded.ghostWins).toBe(updated.ghostWins);
    expect(loaded.humanWins).toBe(updated.humanWins);
    expect(loaded.streak).toBe(updated.streak);

    // The score line displayed by EndScreen should match what's in storage
    const scoreLine = en.ghostScoreLine(loaded.humanWins, loaded.ghostWins, loaded.streak);
    expect(scoreLine).toContain('1'); // ghostWins
    expect(scoreLine).toContain('0'); // humanWins
    expect(scoreLine).not.toContain('2'); // should not show Ghost 2
  });

  it('title screen line built from loaded memory equals end screen line', () => {
    const storage = new Map<string, string>();
    const get = (k: string) => storage.get(k) ?? null;
    const set = (k: string, v: string) => storage.set(k, v);

    const memory = defaultMemory();
    
    // Living won this time
    const updated = endOfNightMemory(
      memory,
      'living',
      'Living',
      2, // voted for possessed at seat 2
      2,
      'Well done.'
    );

    // Save
    saveMemory(updated, set);

    // Load on title screen
    const titleMemory = loadMemory(get);

    // Both screens build the same line from the same memory
    const endScreenLine = en.ghostScoreLine(updated.humanWins, updated.ghostWins, updated.streak);
    const titleScreenLine = en.ghostScoreLine(titleMemory.humanWins, titleMemory.ghostWins, titleMemory.streak);

    expect(endScreenLine).toBe(titleScreenLine);
    expect(endScreenLine).toContain('1'); // humanWins
    expect(endScreenLine).toContain('0'); // ghostWins
  });

  it('after two games, humanWins is 1 and ghostWins is 1', () => {
    const memory = defaultMemory();
    
    // First game: Ghost won
    const afterFirst = endOfNightMemory(memory, 'possessed', 'Living', null, 2, '');
    expect(afterFirst.ghostWins).toBe(1);
    expect(afterFirst.humanWins).toBe(0);

    // Second game: Living won
    const afterSecond = endOfNightMemory(afterFirst, 'living', 'Living', 2, 2, '');
    expect(afterSecond.humanWins).toBe(1);
    expect(afterSecond.ghostWins).toBe(1);
    expect(afterSecond.nights).toBe(2);
  });

  it('endOfNightMemory is a pure function (calling it twice with same input gives same output)', () => {
    const memory = defaultMemory();
    
    const result1 = endOfNightMemory(memory, 'possessed', 'Living', null, 2, 'hello');
    const result2 = endOfNightMemory(memory, 'possessed', 'Living', null, 2, 'hello');

    expect(result1).toEqual(result2);
    
    // Original memory unchanged
    expect(memory.ghostWins).toBe(0);
    expect(memory.humanWins).toBe(0);
  });
});
