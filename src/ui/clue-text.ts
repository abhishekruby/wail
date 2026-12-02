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
