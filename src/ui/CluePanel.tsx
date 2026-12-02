/**
 * CluePanel component (FR4.7)
 * Shows the player's clue during talk/vote phases.
 */

import { h } from 'preact';
import { useI18n } from './i18n/use-i18n.js';
import { clueText } from './clue-text.js';
import type { HushClue } from '../game/types.js';

interface CluePanelProps {
  clue: HushClue | null;
  cursed: boolean;
  names: readonly string[];
}

export function CluePanel({ clue, cursed, names }: CluePanelProps) {
  const { t } = useI18n();

  if (!clue && !cursed) return null;

  return (
    <div class={`clue-panel ${clue || cursed ? 'on' : ''}`}>
      {cursed ? (
        <span class="cursed">{t.clueCursed}</span>
      ) : clue ? (
        <>
          <b>{t.clueYour}</b> {clueText(clue, names, t)}
        </>
      ) : null}
    </div>
  );
}
