/**
 * RevealScreen component (FR4.12, Task 13, 22)
 * Cinematic reveal of a banished player's role with speeding heartbeat.
 */

import { h } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { heartbeat, ghostVoice, scream, sting, blow, speedingHeartbeat, vibrate } from './sound.js';
import type { Role } from '../game/types.js';
import type { TableController } from './table/types.js';

interface RevealScreenProps {
  seat: number;
  role: Role;
  calm: boolean;
  table: TableController;
  onDone: () => void;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function RevealScreen({ seat, role, calm, table, onDone }: RevealScreenProps) {
  const { t } = useI18n();
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    runReveal();
  }, []);

  const runReveal = async () => {
    const startTime = Date.now();

    // Dim all except accused
    table.focus(seat);

    // Task 22: Check calm mode and prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const skipCinematic = calm || prefersReducedMotion;

    if (skipCinematic) {
      // Task 22: Calm mode - 1s wait, single vibration, show verdict
      await sleep(1000);
      vibrate(100);
      
      // Show verdict and play sting
      if (role === 'Possessed') {
        sting(true); // dark
      } else {
        sting(false); // bright
      }
      
      await sleep(1800);
    } else {
      // Task 13: Full cinematic - speeding heartbeat, screen pulse, vibration pattern
      
      // Speeding heartbeat: 3 beats over ~2s with rising pitch
      speedingHeartbeat();
      
      // Vibration pattern: 3 pulses
      vibrate([100, 150, 100, 150, 100]);
      
      // Wait for heartbeat to finish
      await sleep(2500);
      
      // Ghost voice
      await ghostVoice(16);
      await sleep(300);

      // Reveal verdict
      if (role === 'Possessed') {
        if (!calm) {
          scream();
        } else {
          sting(true);
        }
      } else {
        sting(false);
      }

      await sleep(1800);
    }

    // Blow out candle
    table.candle(seat, false);
    table.figure(seat, 'gone');
    blow();

    await sleep(600);

    // Ensure minimum 3s total duration
    const elapsed = Date.now() - startTime;
    const remaining = Math.max(0, 3000 - elapsed);
    if (remaining > 0) {
      await sleep(remaining);
    }

    onDone();
  };

  // Task 13: User may tap anywhere to skip
  const handleSkip = () => {
    if (!skipped) {
      setSkipped(true);
      onDone();
    }
  };

  return (
    <div class="layer on reveal-screen" onClick={handleSkip} onTouchStart={handleSkip}>
      <div class={`verdict big ${role === 'Living' ? 'human' : 'possessed'}`}>
        {role === 'Living' ? t.revealHuman : t.revealPossessed}
      </div>
    </div>
  );
}
