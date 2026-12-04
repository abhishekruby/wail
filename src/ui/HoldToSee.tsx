/**
 * HoldToSee component: The Ghost's Letter (R39)
 * Three-tap envelope reveal for roles and clues.
 * Premium envelope with gold foil edge, V-shaped flap, calligraphic address, wax seal, 3D card reveal.
 */

import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { useI18n } from './i18n/use-i18n.js';
import { knock, vibrate } from './sound.js';
import { clueText, clueTextPlain } from './clue-text.js';
import type { Role, HushClue } from '../game/types.js';

interface HoldToSeeProps {
  kind: 'role' | 'clue';
  data: { role: Role } | { clues: HushClue[]; cursed: boolean; reason?: 'blackout' | 'lost' | null };
  names: readonly string[];
  onDone: () => void;
}

export function HoldToSee({ kind, data, names, onDone }: HoldToSeeProps) {
  const { t, lang } = useI18n();
  const [taps, setTaps] = useState(0);
  const [cardShown, setCardShown] = useState(false);
  const [textVisible, setTextVisible] = useState(false);
  const [buttonVisible, setButtonVisible] = useState(false);
  const calmMode = document.body.classList.contains('calm');

  useEffect(() => {
    if (taps === 3 && !cardShown) {
      // Seal broken, show card
      const delay = calmMode ? 0 : 300;
      setTimeout(() => {
        setCardShown(true);
        // Start letter-by-letter reveal
        const textDelay = calmMode ? 0 : 400;
        setTimeout(() => {
          setTextVisible(true);
          // Show button after text completes
          const buttonDelay = calmMode ? 0 : 1200;
          setTimeout(() => {
            setButtonVisible(true);
          }, buttonDelay);
        }, textDelay);
      }, delay);
    }
  }, [taps, cardShown, calmMode]);

  const handleTap = () => {
    if (taps < 3) {
      const newTaps = taps + 1;
      setTaps(newTaps);
      knock();
      if (newTaps === 3) {
        vibrate(100);
      } else {
        vibrate(50);
      }
    }
  };

  const handleDismiss = () => {
    onDone();
  };

  const renderContent = () => {
    if (kind === 'role' && 'role' in data) {
      const isHuman = data.role === 'Living';
      const roleText = isHuman ? t.roleHuman : t.rolePossessed;
      const subtitle = isHuman ? t.roleHumanSubtitle : t.rolePossessedSubtitle;
      const roleClass = isHuman ? 'human' : 'possessed';

      return (
        <>
          <div class={`role-text ${roleClass} ${textVisible ? 'visible' : ''}`}>
            {roleText}
          </div>
          <div class={`subtitle ${textVisible ? 'visible' : ''}`}>
            {subtitle}
          </div>
        </>
      );
    } else if (kind === 'clue' && 'clues' in data) {
      if (data.cursed) {
        return (
          <div class={`ghost-line ${textVisible ? 'visible' : ''}`}>
            {t.clueCursed}
          </div>
        );
      } else if (data.clues.length === 0) {
        const ghostLine = data.reason === 'blackout' ? t.clueEmptyBlackout : t.clueEmptyLost;
        return (
          <div class={`ghost-line ${textVisible ? 'visible' : ''}`}>
            {ghostLine}
          </div>
        );
      } else {
        return (
          <>
            {data.clues.map((clue, i) => (
              <div key={i} class="clue-entry">
                <div class={`clue-eerie ${textVisible ? 'visible' : ''}`}>
                  {clueText(clue, names, t, 0, -1, lang).text}
                </div>
                <div class={`clue-plain ${textVisible ? 'visible' : ''}`}>
                  {clueTextPlain(clue, names, t)}
                </div>
              </div>
            ))}
          </>
        );
      }
    }
    return null;
  };

  const addressLine = t.envelopeAddress; // "For the one who listens"

  const content = (
    <div class="letter-overlay">
      <div class="letter-dim" onClick={(e) => e.stopPropagation()} />
      
      {!cardShown && (
        <div class="envelope-container">
          <div class="envelope">
            {/* V-shaped flap with calligraphic address */}
            <svg class="envelope-flap" viewBox="0 0 520 173" preserveAspectRatio="none">
              <path d="M 0 0 L 260 173 L 520 0 Z" fill="var(--cream)" stroke="var(--brass)" stroke-width="1" />
            </svg>
            <div class="envelope-address" lang={lang}>{addressLine}</div>
            
            {/* Wax seal at flap tip */}
            <div 
              class={`wax-seal ${taps > 0 ? 'crack-1' : ''} ${taps > 1 ? 'crack-2' : ''} ${taps === 3 ? 'broken' : ''}`} 
              onClick={handleTap} 
              onPointerDown={(e) => e.preventDefault()}
            >
              <svg viewBox="0 0 100 100" class="seal-svg">
                <circle cx="50" cy="50" r="40" fill="var(--blood)" stroke="var(--brass)" stroke-width="2" />
                {/* Planchette mark */}
                <path d="M 50 35 Q 40 40 40 50 Q 40 60 50 70 Q 60 60 60 50 Q 60 40 50 35 Z" fill="var(--brass)" opacity="0.6" />
                <circle cx="50" cy="45" r="6" fill="var(--bg)" opacity="0.4" />
                {/* Crack lines */}
                {taps > 0 && <path d="M 50 10 L 55 50" stroke="var(--bg)" stroke-width="2" class="crack" />}
                {taps > 1 && <path d="M 50 10 L 45 50 M 70 30 L 50 50" stroke="var(--bg)" stroke-width="2" class="crack" />}
                {taps === 3 && <path d="M 50 10 L 50 90 M 30 70 L 50 50 M 70 70 L 50 50" stroke="var(--bg)" stroke-width="2" class="crack" />}
              </svg>
              {/* Wax shards (fall away on third tap) */}
              {taps === 3 && !calmMode && (
                <>
                  <div class="shard shard-1" />
                  <div class="shard shard-2" />
                  <div class="shard shard-3" />
                  <div class="shard shard-4" />
                </>
              )}
            </div>
          </div>
          
          {/* Instruction below envelope with tap pips */}
          <div class="tap-instruction-wrapper">
            <div class="tap-instruction">{t.tapSealThreeTimes}</div>
            <div class="tap-pips">
              <span class={taps >= 1 ? 'filled' : ''}>●</span>
              <span class={taps >= 2 ? 'filled' : ''}>●</span>
              <span class={taps >= 3 ? 'filled' : ''}>●</span>
            </div>
          </div>
        </div>
      )}

      {cardShown && (
        <div class={`letter-card ${cardShown ? 'visible' : ''}`}>
          {/* Gold double border with corner ornaments */}
          <div class="card-ornament corner-tl" />
          <div class="card-ornament corner-tr" />
          <div class="card-ornament corner-bl" />
          <div class="card-ornament corner-br" />
          
          <div class="card-header">{t.ghostWhispers}</div>
          <div class="card-content">
            {renderContent()}
          </div>
          {buttonVisible && (
            <button class="btn dismiss-btn" onClick={handleDismiss}>
              {t.iWillRemember}
            </button>
          )}
        </div>
      )}
    </div>
  );

  // Render as portal to document.body to avoid ancestor containing-block traps
  return createPortal(content, document.body);
}
