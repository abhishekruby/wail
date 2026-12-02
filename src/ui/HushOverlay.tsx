/**
 * HushOverlay component (FR4.18, R35, R36)
 * The Hush ritual and optional Curse button.
 */

import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { vibrate, ghostVoice } from './sound.js';

interface HushOverlayProps {
  onVoice: () => Promise<void>;
  possessed: boolean;
  curseUsed: boolean;
  calm: boolean;
  onCurse?: () => void;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function HushOverlay({ onVoice, possessed, curseUsed, calm, onCurse }: HushOverlayProps) {
  const { t } = useI18n();
  const [cursing, setCursing] = useState(false);

  useEffect(() => {
    vibrate(200);
    sleep(700).then(() => onVoice());
  }, []);

  const handleCurse = async () => {
    if (!onCurse || cursing) return;
    setCursing(true);
    onCurse();

    // Play ghost-like tones and glitch effect
    if (!calm) {
      for (let i = 0; i < 3; i++) {
        await ghostVoice(16);
        await sleep(100);
      }
    }
  };

  return (
    <div class="layer on dim hush-overlay">
      <div class="hush-content">
        <h1>{t.hushTitle}</h1>
        <p>{t.hushSubtitle}</p>

        {possessed && !curseUsed && onCurse && (
          <button class="btn curse-btn" onClick={handleCurse} disabled={cursing}>
            {t.curseBtnLabel}
          </button>
        )}
      </div>
    </div>
  );
}
