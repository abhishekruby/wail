/**
 * HoldToSee component (FR4.16)
 * Hold-to-reveal for roles and clues.
 */

import { h } from 'preact';
import { useState, useRef, useEffect } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { heartLoop } from './sound.js';
import { clueText } from './clue-text.js';
import type { Role, HushClue } from '../game/types.js';

interface HoldToSeeProps {
  kind: 'role' | 'clue';
  data: { role: Role } | { clues: HushClue[]; cursed: boolean; reason?: 'blackout' | 'lost' | null };
  names: readonly string[];
  onDone: () => void;
}

export function HoldToSee({ kind, data, names, onDone }: HoldToSeeProps) {
  const { t } = useI18n();
  const [holding, setHolding] = useState(false);
  const [since, setSince] = useState(0);
  const stopHeartRef = useRef<(() => void) | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    return () => {
      if (stopHeartRef.current) {
        stopHeartRef.current();
        stopHeartRef.current = null;
      }
    };
  }, []);

  const handleDown = (e: PointerEvent) => {
    e.preventDefault();
    if (buttonRef.current) {
      buttonRef.current.setPointerCapture(e.pointerId);
    }
    setSince(Date.now());
    setHolding(true);
    stopHeartRef.current = heartLoop(() => 70, 0.7);
  };

  const handleUp = () => {
    if (stopHeartRef.current) {
      stopHeartRef.current();
      stopHeartRef.current = null;
    }

    const duration = Date.now() - since;
    if (duration >= 1000) {
      onDone();
    } else {
      setHolding(false);
      setSince(0);
    }
  };

  const label = kind === 'role' ? t.holdToSeeRole : t.holdToSeeClue;

  return (
    <div class="layer on dim hold-to-see">
      <button
        ref={buttonRef}
        class="seal"
        onPointerDown={handleDown}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
      >
        {label}
      </button>

      {holding && (
        <div class="fate">
          {kind === 'role' && 'role' in data && (
            <>
              <div class={`verdict ${data.role === 'Living' ? 'green' : 'red'}`}>
                {data.role === 'Living' ? t.roleHuman : t.rolePossessed}
              </div>
              <div class="subtitle">
                {data.role === 'Living' ? t.roleHumanSubtitle : t.rolePossessedSubtitle}
              </div>
            </>
          )}

          {kind === 'clue' && 'clues' in data && (
            <>
              {data.cursed ? (
                <div class="verdict red">{t.clueCursed}</div>
              ) : data.clues.length === 0 ? (
                // Bug 2 fix: Show Ghost line when clues are empty
                <div class="verdict red">
                  {data.reason === 'blackout' ? t.clueEmptyBlackout : t.clueEmptyLost}
                </div>
              ) : (
                <>
                  {data.clues.map((clue, i) => (
                    <div key={i} class="verdict green">
                      {clueText(clue, names, t)}
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
