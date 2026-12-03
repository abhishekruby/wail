import { describe, it, expect } from 'vitest';
import { rankName } from '../../src/game/ranks.js';

describe('ranks', () => {
  describe('English ranks', () => {
    it('returns Skeptic for 0 XP', () => {
      expect(rankName(0, 'en')).toBe('Skeptic');
    });

    it('returns Skeptic for 299 XP', () => {
      expect(rankName(299, 'en')).toBe('Skeptic');
    });

    it('returns Seeker for 300 XP', () => {
      expect(rankName(300, 'en')).toBe('Seeker');
    });

    it('returns Seeker for 899 XP', () => {
      expect(rankName(899, 'en')).toBe('Seeker');
    });

    it('returns Medium for 900 XP', () => {
      expect(rankName(900, 'en')).toBe('Medium');
    });

    it('returns Medium for 1999 XP', () => {
      expect(rankName(1999, 'en')).toBe('Medium');
    });

    it('returns Spirit-reader for 2000 XP', () => {
      expect(rankName(2000, 'en')).toBe('Spirit-reader');
    });

    it('returns Spirit-reader for 3999 XP', () => {
      expect(rankName(3999, 'en')).toBe('Spirit-reader');
    });

    it('returns Exorcist for 4000 XP', () => {
      expect(rankName(4000, 'en')).toBe('Exorcist');
    });

    it('returns Exorcist for 10000 XP', () => {
      expect(rankName(10000, 'en')).toBe('Exorcist');
    });
  });

  describe('Hindi ranks', () => {
    it('returns संदेही for 0 XP', () => {
      expect(rankName(0, 'hi')).toBe('संदेही');
    });

    it('returns संदेही for 299 XP', () => {
      expect(rankName(299, 'hi')).toBe('संदेही');
    });

    it('returns खोजी for 300 XP', () => {
      expect(rankName(300, 'hi')).toBe('खोजी');
    });

    it('returns खोजी for 899 XP', () => {
      expect(rankName(899, 'hi')).toBe('खोजी');
    });

    it('returns माध्यम for 900 XP', () => {
      expect(rankName(900, 'hi')).toBe('माध्यम');
    });

    it('returns माध्यम for 1999 XP', () => {
      expect(rankName(1999, 'hi')).toBe('माध्यम');
    });

    it('returns आत्मा-पाठक for 2000 XP', () => {
      expect(rankName(2000, 'hi')).toBe('आत्मा-पाठक');
    });

    it('returns आत्मा-पाठक for 3999 XP', () => {
      expect(rankName(3999, 'hi')).toBe('आत्मा-पाठक');
    });

    it('returns भूत-निकाल for 4000 XP', () => {
      expect(rankName(4000, 'hi')).toBe('भूत-निकाल');
    });

    it('returns भूत-निकाल for 10000 XP', () => {
      expect(rankName(10000, 'hi')).toBe('भूत-निकाल');
    });
  });
});
