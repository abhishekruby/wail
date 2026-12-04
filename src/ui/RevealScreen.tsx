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
  name: string; // Part F: show name above verdict
  role: Role;
  calm: boolean;
  table: TableController;
  onDone: () => void;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function RevealScreen({ seat, name, role, calm, table, onDone }: RevealScreenProps) {
  const { t } = useI18n();
  const [showButton, setShowButton] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    runReveal();
  }, []);

  const runReveal = async () => {
    // Dim all except accused
    table.focus(seat);

    // Task 22: Check calm mode and prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const skipCinematic = calm || prefersReducedMotion;

    // Part G critical fix: helper to race sound against timeout (4s) and swallow errors
    const safeSound = async (fn: () => Promise<void>) => {
      try {
        await Promise.race([
          fn(),
          new Promise<void>((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))
        ]);
      } catch (err) {
        console.warn('Sound failed or timed out:', err);
        // Continue anyway - sound must never block the game
      }
    };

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
      
      setRevealed(true);
      
      await sleep(1800);
    } else {
      // Task 13: Full cinematic - speeding heartbeat, screen pulse, vibration pattern
      
      // Speeding heartbeat: 3 beats over ~2s with rising pitch
      speedingHeartbeat();
      
      // Vibration pattern: 3 pulses
      vibrate([100, 150, 100, 150, 100]);
      
      // Wait for heartbeat to finish
      await sleep(2500);
      
      // Ghost voice - wrapped with timeout and error handling
      await safeSound(() => ghostVoice(16));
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

      setRevealed(true);

      await sleep(1800);
    }

    // Blow out candle
    table.candle(seat, false);
    table.figure(seat, 'gone');
    blow();

    await sleep(600);

    // R43.1: Wait at least 2s, then show Continue button
    await sleep(2000);
    setShowButton(true);
  };

  const handleContinue = () => {
    onDone();
  };

  return (
    <div class="layer on reveal-screen">
      {revealed && (
        <div class="verdict-container">
          <div class="verdict-name">
            {seat === 0 ? t.revealYouWere : `${name} was…`}
          </div>
          <div class={`verdict big ${role === 'Living' ? 'human' : 'possessed'}`}>
            {role === 'Living' ? t.revealHuman : t.revealPossessed}
          </div>
        </div>
      )}
      {showButton && (
        <button class="btn reveal-continue-btn" onClick={handleContinue}>
          {t.continue}
        </button>
      )}
    </div>
  );
}
