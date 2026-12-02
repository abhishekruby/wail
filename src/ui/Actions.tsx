/**
 * Actions component (FR4.9)
 * Quick-say buttons during talk phase.
 */

import { h } from 'preact';
import { useI18n } from './i18n/use-i18n.js';
import type { HushClue } from '../game/types.js';

interface ActionsProps {
  phase: 'talk' | 'vote';
  alive: boolean;
  possessed: boolean;
  clue: HushClue | null;
  onAccuse: () => void;
  onDefend: () => void;
  onShare: () => void;
  onFake: () => void;
  onVoteNow: () => void;
}

export function Actions({
  phase,
  alive,
  possessed,
  clue,
  onAccuse,
  onDefend,
  onShare,
  onFake,
  onVoteNow,
}: ActionsProps) {
  const { t } = useI18n();

  if (!alive) return null;

  return (
    <div id="actions">
      {phase === 'talk' && (
        <>
          <div class="row">
            <button class="chip" onClick={onAccuse}>
              {t.sayAccuse}
            </button>
            <button class="chip" onClick={onDefend}>
              {t.sayDefend}
            </button>
            <button class="chip" onClick={onShare} disabled={!clue}>
              {t.sayShare}
            </button>
            {possessed && (
              <button class="chip" onClick={onFake}>
                {t.sayFake}
              </button>
            )}
          </div>
          <button class="btn small-btn" onClick={onVoteNow}>
            {t.sayVoteNow}
          </button>
        </>
      )}
    </div>
  );
}
