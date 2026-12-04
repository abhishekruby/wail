/**
 * Rank module for Play alone.
 * Returns rank names based on XP thresholds.
 */

/**
 * Rank thresholds in XP.
 */
const THRESHOLDS = [0, 300, 900, 2000, 4000];

/**
 * Return the rank name for a given XP total.
 * Thresholds:
 * - Skeptic: 0–299
 * - Seeker: 300–899
 * - Medium: 900–1999
 * - Spirit-reader: 2000–3999
 * - Exorcist: 4000+
 */
export function rankName(xp: number, lang: 'en' | 'hi'): string {
  if (lang === 'hi') {
    if (xp < 300) return 'संदेही'; // Skeptic
    if (xp < 900) return 'खोजी'; // Seeker
    if (xp < 2000) return 'माध्यम'; // Medium
    if (xp < 4000) return 'आत्मा-पाठक'; // Spirit-reader
    return 'भूत-निकाल'; // Exorcist
  }

  if (xp < 300) return 'Skeptic';
  if (xp < 900) return 'Seeker';
  if (xp < 2000) return 'Medium';
  if (xp < 4000) return 'Spirit-reader';
  return 'Exorcist';
}

/**
 * Return the rank and progress percentage for a given XP total.
 * Progress shows how far through the current rank the player is (0-100%).
 * At max rank (Exorcist), progress is always 100%.
 * 
 * @param xp - Total XP
 * @returns Object with rank name (en) and percentage (0-100)
 * 
 * @example
 * rankProgress(0) // { rank: 'Skeptic', pct: 0 }
 * rankProgress(150) // { rank: 'Skeptic', pct: 50 }
 * rankProgress(250) // { rank: 'Skeptic', pct: 83.3 }
 * rankProgress(300) // { rank: 'Seeker', pct: 0 }
 * rankProgress(600) // { rank: 'Seeker', pct: 50 }
 * rankProgress(5000) // { rank: 'Exorcist', pct: 100 }
 */
export function rankProgress(xp: number): { rank: string; pct: number } {
  const rank = rankName(xp, 'en');
  
  // Find the current rank index
  let rankIndex = 0;
  if (xp >= 4000) rankIndex = 4;
  else if (xp >= 2000) rankIndex = 3;
  else if (xp >= 900) rankIndex = 2;
  else if (xp >= 300) rankIndex = 1;
  
  // If at max rank, progress is 100%
  if (rankIndex === 4) {
    return { rank, pct: 100 };
  }
  
  // Calculate progress within current rank
  const start = THRESHOLDS[rankIndex]!;
  const end = THRESHOLDS[rankIndex + 1]!;
  const range = end - start;
  const progress = xp - start;
  const pct = Math.min(100, Math.max(0, (progress / range) * 100));
  
  return { rank, pct };
}
