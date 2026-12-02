/**
 * RevealScreen component (FR4.12)
 * Cinematic reveal of a banished player's role.
 */

import { h } from 'preact';
import { useEffect } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { heartbeat, ghostVoice, scream, sting, blow } from './sound.js';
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

  useEffect(() => {
    runReveal();
  }, []);

  const runReveal = async () => {
    const startTime = Date.now(); // Fix bug 4: track start time for minimum 3s duration

    // Dim all except accused
    table.focus(seat);

    // 3 heartbeats
    await sleep(400);
    heartbeat(0.9);
    await sleep(1200);
    heartbeat(0.9);
    await sleep(1200);
    heartbeat(0.9);
    await sleep(1200);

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

    // Blow out candle
    table.candle(seat, false);
    table.figure(seat, 'gone');
    blow();

    await sleep(600);

    // Fix bug 4: Ensure minimum 3s total duration even with ?fast
    const elapsed = Date.now() - startTime;
    const remaining = Math.max(0, 3000 - elapsed);
    if (remaining > 0) {
      await sleep(remaining);
    }

    onDone();
  };

  return (
    <div class="layer on reveal-screen">
      <div class={`verdict big ${role === 'Living' ? 'green' : 'red'}`}>
        {role === 'Living' ? t.revealHuman : t.revealPossessed}
      </div>
    </div>
  );
}
