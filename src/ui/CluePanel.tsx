/**
 * CluePanel component (FR4.7, R41)
 * Shows the player's clues as a journal grouped by round.
 * Each clue shows eerie phrasing + plain wording.
 * Name chips can be marked as trusted/suspect/unknown (local state only).
 */

import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { clueText, clueTextPlain } from './clue-text.js';
import type { HushClue } from '../game/types.js';

type NameMark = 'trusted' | 'suspect' | 'unknown';

interface ClueEntry {
  round: number;
  clue: HushClue | null;
  cursed: boolean;
}

interface CluePanelProps {
  roundClues: readonly ClueEntry[];
  names: readonly string[];
}

/**
 * Extract player names mentioned in a clue.
 */
function extractNames(clue: HushClue): number[] {
  switch (clue.kind) {
    case 'human':
    case 'next-to':
      return [clue.a];
    case 'one-of':
      return clue.ids.slice();
    case 'same-side':
      return [clue.a, clue.b];
  }
}

export function CluePanel({ roundClues, names }: CluePanelProps) {
  const { t, lang } = useI18n();
  const [marks, setMarks] = useState<Map<string, NameMark>>(new Map());
  
  // Bug 3 fix: Initialize openRounds with the latest round number, re-open it when new clues arrive
  const latestRound = roundClues.length > 0 ? roundClues[roundClues.length - 1]!.round : 0;
  const [openRounds, setOpenRounds] = useState<Set<number>>(new Set([latestRound]));

  // Bug 3 fix: When a new clue arrives (latestRound changes), ensure it's open
  useEffect(() => {
    if (latestRound > 0) {
      setOpenRounds((prev) => new Set(prev).add(latestRound));
    }
  }, [latestRound]);

  if (roundClues.length === 0) return null;

  const toggleRound = (round: number) => {
    setOpenRounds((prev) => {
      const next = new Set(prev);
      if (next.has(round)) {
        next.delete(round);
      } else {
        next.add(round);
      }
      return next;
    });
  };

  const cycleMark = (name: string) => {
    setMarks((prev) => {
      const next = new Map(prev);
      const current = prev.get(name) || 'unknown';
      const nextMark: NameMark =
        current === 'unknown' ? 'trusted' : current === 'trusted' ? 'suspect' : 'unknown';
      if (nextMark === 'unknown') {
        next.delete(name);
      } else {
        next.set(name, nextMark);
      }
      return next;
    });
  };

  return (
    <div class="clue-panel on">
      {roundClues.map((entry, idx) => {
        const isOpen = openRounds.has(entry.round);
        const isCurrent = idx === roundClues.length - 1;

        return (
          <div key={entry.round} class={`clue-round ${isCurrent ? 'current' : ''}`}>
            <button
              class="round-header"
              onClick={() => toggleRound(entry.round)}
              aria-expanded={isOpen}
            >
              <span class="round-label">{t.endRoundN(entry.round)}</span>
              <span class="toggle-icon">{isOpen ? '▼' : '▶'}</span>
            </button>

            {isOpen && (
              <div class="round-content">
                {entry.cursed ? (
                  <span class="cursed">{t.clueCursed}</span>
                ) : entry.clue ? (
                  <>
                    <div class="clue-eerie">
                      {clueText(entry.clue, names, t, 0, -1, lang).text}
                    </div>
                    <div class="clue-plain">{clueTextPlain(entry.clue, names, t)}</div>
                    <div class="name-chips">
                      {extractNames(entry.clue).map((seatIdx) => {
                        const name = seatIdx === 0 ? t.you : names[seatIdx] || t.playerN(seatIdx + 1);
                        const mark = marks.get(name) || 'unknown';
                        return (
                          <button
                            key={seatIdx}
                            class={`name-chip ${mark}`}
                            onClick={() => cycleMark(name)}
                            title={name}
                          >
                            {name}
                            {mark === 'trusted' && <span class="mark trusted">✓</span>}
                            {mark === 'suspect' && <span class="mark suspect">✗</span>}
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : null}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
