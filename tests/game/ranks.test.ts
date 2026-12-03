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

    it('returns Seeker for 599 XP', () => {
      expect(rankName(599, 'en')).toBe('Seeker');
    });

    it('returns Medium for 600 XP', () => {
      expect(rankName(600, 'en')).toBe('Medium');
    });

    it('returns Medium for 899 XP', () => {
      expect(rankName(899, 'en')).toBe('Medium');
    });

    it('returns Spirit-reader for 900 XP', () => {
      expect(rankName(900, 'en')).toBe('Spirit-reader');
    });

    it('returns Spirit-reader for 1199 XP', () => {
      expect(rankName(1199, 'en')).toBe('Spirit-reader');
    });

    it('returns Exorcist for 1200 XP', () => {
      expect(rankName(1200, 'en')).toBe('Exorcist');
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

    it('returns खोजी for 599 XP', () => {
      expect(rankName(599, 'hi')).toBe('खोजी');
    });

    it('returns माध्यम for 600 XP', () => {
      expect(rankName(600, 'hi')).toBe('माध्यम');
    });

    it('returns माध्यम for 899 XP', () => {
      expect(rankName(899, 'hi')).toBe('माध्यम');
    });

    it('returns आत्मा-पाठक for 900 XP', () => {
      expect(rankName(900, 'hi')).toBe('आत्मा-पाठक');
    });

    it('returns आत्मा-पाठक for 1199 XP', () => {
      expect(rankName(1199, 'hi')).toBe('आत्मा-पाठक');
    });

    it('returns भूत-निकाल for 1200 XP', () => {
      expect(rankName(1200, 'hi')).toBe('भूत-निकाल');
    });

    it('returns भूत-निकाल for 10000 XP', () => {
      expect(rankName(10000, 'hi')).toBe('भूत-निकाल');
    });
  });
});
