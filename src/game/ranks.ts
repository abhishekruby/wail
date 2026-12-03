/**
 * Rank module for Play alone.
 * Returns rank names based on XP thresholds.
 */

/**
 * Return the rank name for a given XP total.
 * Thresholds:
 * - Skeptic: 0–299
 * - Seeker: 300–599
 * - Medium: 600–899
 * - Spirit-reader: 900–1199
 * - Exorcist: 1200+
 */
export function rankName(xp: number, lang: 'en' | 'hi'): string {
  if (lang === 'hi') {
    if (xp < 300) return 'संदेही'; // Skeptic
    if (xp < 600) return 'खोजी'; // Seeker
    if (xp < 900) return 'माध्यम'; // Medium
    if (xp < 1200) return 'आत्मा-पाठक'; // Spirit-reader
    return 'भूत-निकाल'; // Exorcist
  }

  if (xp < 300) return 'Skeptic';
  if (xp < 600) return 'Seeker';
  if (xp < 900) return 'Medium';
  if (xp < 1200) return 'Spirit-reader';
  return 'Exorcist';
}
