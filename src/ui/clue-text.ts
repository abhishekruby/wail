/**
 * Unified clue text formatter (FR8.2)
 * One formatter for all clue display: HoldToSee, CluePanel, bot claims.
 * Seat 0 is formatted as t.you; other seats use names[i].
 */

import type { HushClue } from '../game/types.js';
import type { Strings } from './i18n/en.js';

/**
 * Format a clue as human-readable text.
 * @param clue The clue to format
 * @param names Player names array (index 0 is the human player)
 * @param t Translation strings
 * @returns Formatted clue text
 */
export function clueText(clue: HushClue, names: readonly string[], t: Strings): string {
  const name = (i: number): string => (i === 0 ? t.you : names[i] || t.playerN(i + 1));

  switch (clue.kind) {
    case 'human':
      return t.clueHumanName(name(clue.a));

    case 'one-of':
      if (clue.ids.length === 2) {
        return t.clueOneOf2Names(name(clue.ids[0]!), name(clue.ids[1]!));
      } else {
        return t.clueOneOf3Names(name(clue.ids[0]!), name(clue.ids[1]!), name(clue.ids[2]!));
      }

    case 'next-to':
      return t.clueNextToName(name(clue.a));

    case 'same-side':
      return t.clueSameSideNames(name(clue.a), name(clue.b));
  }
}

/**
 * Format a clue from a specific seat's perspective (for end screen display).
 * Seat 0 uses t.you; other seats use their actual names.
 * 
 * @param clue The clue to format
 * @param names Player names array
 * @param selfSeat The seat this clue belongs to (0-4)
 * @param t Translation strings
 * @returns Formatted clue text from that seat's perspective
 * 
 * @example
 * // Seat 1 (Mia) has a clue "Lena and Sam are on the same side"
 * clueTextForSeat({ kind: 'same-side', a: 2, b: 3 }, ['You', 'Mia', 'Lena', 'Sam', 'Ravi'], 1, t)
 * // returns "Lena and Sam are on the same side" (third person, no "You")
 * 
 * @example
 * // Seat 0 (You) has a clue "Mia is human"
 * clueTextForSeat({ kind: 'human', a: 1 }, ['You', 'Mia', 'Lena', 'Sam', 'Ravi'], 0, t)
 * // returns "Mia is human" (keeps "You" as t.you, not shown in names)
 */
export function clueTextForSeat(
  clue: HushClue,
  names: readonly string[],
  selfSeat: number,
  t: Strings
): string {
  // For seat 0, keep t.you; for others, use actual names (never "You")
  const name = (i: number): string => {
    if (selfSeat === 0 && i === 0) {
      return t.you;
    }
    return names[i] || t.playerN(i + 1);
  };

  switch (clue.kind) {
    case 'human':
      return t.clueHumanName(name(clue.a));

    case 'one-of':
      if (clue.ids.length === 2) {
        return t.clueOneOf2Names(name(clue.ids[0]!), name(clue.ids[1]!));
      } else {
        return t.clueOneOf3Names(name(clue.ids[0]!), name(clue.ids[1]!), name(clue.ids[2]!));
      }

    case 'next-to':
      return t.clueNextToName(name(clue.a));

    case 'same-side':
      return t.clueSameSideNames(name(clue.a), name(clue.b));
  }
}
