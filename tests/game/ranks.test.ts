import { describe, it, expect } from 'vitest';
import { rankName, rankProgress } from '../../src/game/ranks.js';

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


  describe('rankProgress', () => {
    it('returns 0% at the start of a rank', () => {
      expect(rankProgress(0)).toEqual({ rank: 'Skeptic', pct: 0 });
      expect(rankProgress(300)).toEqual({ rank: 'Seeker', pct: 0 });
      expect(rankProgress(900)).toEqual({ rank: 'Medium', pct: 0 });
      expect(rankProgress(2000)).toEqual({ rank: 'Spirit-reader', pct: 0 });
    });

    it('returns 50% at the middle of a rank', () => {
      expect(rankProgress(150)).toEqual({ rank: 'Skeptic', pct: 50 });
      expect(rankProgress(600)).toEqual({ rank: 'Seeker', pct: 50 });
      expect(rankProgress(1450)).toEqual({ rank: 'Medium', pct: 50 });
      expect(rankProgress(3000)).toEqual({ rank: 'Spirit-reader', pct: 50 });
    });

    it('returns ~83% for 250 XP (Skeptic: 250 of 300)', () => {
      const result = rankProgress(250);
      expect(result.rank).toBe('Skeptic');
      expect(result.pct).toBeCloseTo(83.33, 1);
    });

    it('returns 100% at max rank (Exorcist)', () => {
      expect(rankProgress(4000)).toEqual({ rank: 'Exorcist', pct: 100 });
      expect(rankProgress(5000)).toEqual({ rank: 'Exorcist', pct: 100 });
      expect(rankProgress(10000)).toEqual({ rank: 'Exorcist', pct: 100 });
    });

    it('calculates progress for Seeker (300-899)', () => {
      // 450 XP = 150 / 600 = 25%
      const result = rankProgress(450);
      expect(result.rank).toBe('Seeker');
      expect(result.pct).toBeCloseTo(25, 1);
    });

    it('calculates progress for Medium (900-1999)', () => {
      // 1350 XP = 450 / 1100 ≈ 40.9%
      const result = rankProgress(1350);
      expect(result.rank).toBe('Medium');
      expect(result.pct).toBeCloseTo(40.9, 1);
    });

    it('calculates progress for Spirit-reader (2000-3999)', () => {
      // 2500 XP = 500 / 2000 = 25%
      const result = rankProgress(2500);
      expect(result.rank).toBe('Spirit-reader');
      expect(result.pct).toBeCloseTo(25, 1);
    });

    it('handles edge case at rank boundary', () => {
      // 299 XP = 299 / 300 ≈ 99.67%
      const result = rankProgress(299);
      expect(result.rank).toBe('Skeptic');
      expect(result.pct).toBeCloseTo(99.67, 1);
    });
  });
