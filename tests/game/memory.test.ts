import { describe, it, expect } from 'vitest';
import { loadMemory, saveMemory, updateMemory, defaultMemory } from '../../src/game/memory.js';

describe('memory', () => {
  describe('loadMemory', () => {
    it('returns default memory if key is missing', () => {
      const get = (_k: string) => null;
      const result = loadMemory(get);
      expect(result).toEqual(defaultMemory());
    });

    it('returns default memory if JSON is corrupt', () => {
      const get = (_k: string) => 'not valid json{';
      const result = loadMemory(get);
      expect(result).toEqual(defaultMemory());
    });

    it('returns default memory if required fields are missing', () => {
      const get = (_k: string) => JSON.stringify({ nights: 5 }); // missing humanWins, ghostWins, streak
      const result = loadMemory(get);
      expect(result).toEqual(defaultMemory());
    });

    it('loads valid memory', () => {
      const memory = {
        nights: 10,
        lastWinner: 'living' as const,
        lastRole: 'Living' as const,
        lastVotedFor: 2,
        lastPossessed: 3,
        lastFooled: false,
        streak: 2,
        humanWins: 6,
        ghostWins: 4,
        lastGreeting: 'You came back.',
      };
      const get = (_k: string) => JSON.stringify(memory);
      const result = loadMemory(get);
      expect(result).toEqual(memory);
    });

    it('merges with default if some fields are missing', () => {
      const partial = {
        nights: 5,
        humanWins: 3,
        ghostWins: 2,
        streak: 1,
      };
      const get = (_k: string) => JSON.stringify(partial);
      const result = loadMemory(get);
      expect(result.nights).toBe(5);
      expect(result.humanWins).toBe(3);
      expect(result.ghostWins).toBe(2);
      expect(result.streak).toBe(1);
      expect(result.lastWinner).toBe(null);
      expect(result.lastGreeting).toBe('');
    });

    it('never throws', () => {
      const get = (_k: string) => {
        throw new Error('Storage error');
      };
      expect(() => loadMemory(get)).not.toThrow();
      expect(loadMemory(get)).toEqual(defaultMemory());
    });
  });

  describe('saveMemory', () => {
    it('saves memory as JSON', () => {
      let saved: string | null = null;
      const set = (_k: string, v: string) => {
        saved = v;
      };
      const memory = defaultMemory();
      memory.nights = 5;
      memory.humanWins = 3;
      saveMemory(memory, set);
      expect(saved).not.toBeNull();
      const parsed = JSON.parse(saved!);
      expect(parsed.nights).toBe(5);
      expect(parsed.humanWins).toBe(3);
    });

    it('catches and ignores errors', () => {
      const set = (_k: string, _v: string) => {
        throw new Error('Storage full');
      };
      expect(() => saveMemory(defaultMemory(), set)).not.toThrow();
    });
  });

  describe('updateMemory', () => {
    it('increments nights', () => {
      const memory = defaultMemory();
      const updated = updateMemory(memory, 'living', 'Living', 2, 3, 'Hello');
      expect(updated.nights).toBe(1);
    });

    it('updates lastWinner, lastRole, lastVotedFor, lastPossessed, lastGreeting', () => {
      const memory = defaultMemory();
      const updated = updateMemory(memory, 'possessed', 'Possessed', 1, 2, 'You fooled them.');
      expect(updated.lastWinner).toBe('possessed');
      expect(updated.lastRole).toBe('Possessed');
      expect(updated.lastVotedFor).toBe(1);
      expect(updated.lastPossessed).toBe(2);
      expect(updated.lastGreeting).toBe('You fooled them.');
    });

    it('sets lastFooled to true if human voted for Living', () => {
      const memory = defaultMemory();
      const updated = updateMemory(memory, 'possessed', 'Living', 1, 2, 'Oops');
      expect(updated.lastFooled).toBe(true);
    });

    it('sets lastFooled to true if human abstained', () => {
      const memory = defaultMemory();
      const updated = updateMemory(memory, 'possessed', 'Living', -1, 2, 'No vote');
      expect(updated.lastFooled).toBe(true);
    });

    it('sets lastFooled to false if human voted correctly', () => {
      const memory = defaultMemory();
      const updated = updateMemory(memory, 'living', 'Living', 2, 2, 'Got them');
      expect(updated.lastFooled).toBe(false);
    });

    it('increments streak if same side won (human wins as Living)', () => {
      const memory = defaultMemory();
      memory.streak = 1;
      const updated = updateMemory(memory, 'living', 'Living', 2, 2, 'Again');
      expect(updated.streak).toBe(2);
    });

    it('increments streak if same side won (ghost wins as Possessed)', () => {
      const memory = defaultMemory();
      memory.streak = 2;
      const updated = updateMemory(memory, 'possessed', 'Possessed', 1, 2, 'Ha');
      expect(updated.streak).toBe(3);
    });

    it('resets streak to 0 if opposite side won', () => {
      const memory = defaultMemory();
      memory.streak = 3;
      const updated = updateMemory(memory, 'possessed', 'Living', 2, 2, 'Lost');
      expect(updated.streak).toBe(0);
    });

    it('increments humanWins if living wins', () => {
      const memory = defaultMemory();
      memory.humanWins = 5;
      const updated = updateMemory(memory, 'living', 'Living', 2, 2, 'Win');
      expect(updated.humanWins).toBe(6);
    });

    it('increments ghostWins if possessed wins', () => {
      const memory = defaultMemory();
      memory.ghostWins = 3;
      const updated = updateMemory(memory, 'possessed', 'Possessed', 1, 2, 'Win');
      expect(updated.ghostWins).toBe(4);
    });

    it('handles null vote (was banished)', () => {
      const memory = defaultMemory();
      const updated = updateMemory(memory, 'living', 'Living', null, 2, 'Banished');
      expect(updated.lastVotedFor).toBe(-1);
      expect(updated.lastFooled).toBe(true); // null is treated as abstain
    });
  });
});
