/**
 * Rank module for Play alone.
 * Returns rank names based on XP thresholds.
 */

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
