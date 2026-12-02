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
  const [subtitle, setSubtitle] = useState('');

  useEffect(() => {
    vibrate(200);
    setSubtitle(t.hushSubtitle);
    sleep(700).then(() => onVoice());
  }, []);

  const handleCurse = async () => {
    if (!onCurse || cursing) return;
    setCursing(true);
    onCurse();

    // FR9.3: Curse feedback
    // 1. Vibrate
    vibrate(300);

    // 2. Change subtitle
    setSubtitle(t.curseSubtitle);

    // 3. Glitch effect (skipped in calm mode)
    // Play ghost-like tones
    if (!calm) {
      for (let i = 0; i < 3; i++) {
        await ghostVoice(16);
        await sleep(100);
      }
    }
  };

  return (
    <div class={`layer on dim hush-overlay ${cursing && !calm ? 'glitch' : ''}`}>
      <div class="hush-content">
        <h1>{t.hushTitle}</h1>
        <p>{subtitle}</p>

        {possessed && !curseUsed && onCurse && (
          <button class="btn curse-btn" onClick={handleCurse} disabled={cursing}>
            {t.curseBtnLabel}
          </button>
        )}
      </div>
    </div>
  );
}
