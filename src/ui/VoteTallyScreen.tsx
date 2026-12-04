/**
 * VoteTallyScreen (R43): Displays vote-by-vote tally with arrows and running counts
 * before the reveal.
 */

import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { vibrate } from './sound.js';
import { loadSettings } from './settings.js';

interface VoteTallyScreenProps {
  votes: Array<{ from: number; to: number }>;
  names: string[];
  chosen: number; // Bug 2 fix: controller decides
  tied: number[]; // Bug 2 fix: controller decides
  onContinue: () => void;
}

export function VoteTallyScreen({ votes, names, chosen, tied, onContinue }: VoteTallyScreenProps) {
  const { t } = useI18n();
  const [revealedCount, setRevealedCount] = useState(0);
  const [counts, setCounts] = useState<Map<number, number>>(new Map());
  const [showFinal, setShowFinal] = useState(false);
  const [showTie, setShowTie] = useState(false);
  const [showButton, setShowButton] = useState(false);
  const timersRef = useRef<number[]>([]);
  const cancelledRef = useRef(false);
  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const calmMode = settings.calm || (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Bug 1 fix: Run the whole sequence in a single mount effect
  useEffect(() => {
    cancelledRef.current = false;
    timersRef.current = [];

    const runSequence = async () => {
      // Calm mode: instant reveal
      if (calmMode) {
        if (cancelledRef.current) return;
        const finalCounts = new Map<number, number>();
        for (const vote of votes) {
          finalCounts.set(vote.to, (finalCounts.get(vote.to) ?? 0) + 1);
        }
        setCounts(finalCounts);
        setRevealedCount(votes.length);
        setShowTie(tied.length > 1);
        setShowFinal(true);
        setShowButton(true);
        return;
      }

      // Step 1: Reveal each vote every 0.9 s
      for (let i = 0; i < votes.length; i++) {
        if (cancelledRef.current) return;
        await new Promise<void>((resolve) => {
          const id = window.setTimeout(() => {
            if (cancelledRef.current) {
              resolve();
              return;
            }
            const vote = votes[i]!;
            setCounts((prev) => {
              const next = new Map(prev);
              next.set(vote.to, (next.get(vote.to) ?? 0) + 1);
              return next;
            });
            setRevealedCount((c) => c + 1);
            
            // Bug 3 fix: Use shared audio context
            if (settings.sound) {
              import('./sound.js').then(({ tick }) => tick()).catch(() => {});
            }
            vibrate(30);
            resolve();
          }, 900);
          timersRef.current.push(id);
        });
      }

      if (cancelledRef.current) return;

      // Step 2: Wait 1.5 s
      await new Promise<void>((resolve) => {
        const id = window.setTimeout(() => {
          resolve();
        }, 1500);
        timersRef.current.push(id);
      });

      if (cancelledRef.current) return;

      // Step 3: Show tie line if needed, wait 1.5 s
      if (tied.length > 1) {
        setShowTie(true);
        await new Promise<void>((resolve) => {
          const id = window.setTimeout(() => {
            resolve();
          }, 1500);
          timersRef.current.push(id);
        });
      }

      if (cancelledRef.current) return;

      // Step 4: Show final line + drumroll
      setShowFinal(true);
      if (settings.sound) {
        import('./sound.js').then((m) => {
          const ctx = m.getAudioCtx();
          if (!ctx) return;
          for (let i = 0; i < 3; i++) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.frequency.value = 80;
            osc.type = 'sawtooth';
            gain.gain.value = 0.15;
            const startTime = ctx.currentTime + i * 0.3;
            osc.start(startTime);
            osc.stop(startTime + 0.15);
          }
        }).catch(() => {});
      }

      // Step 5: Wait 1.5 s
      await new Promise<void>((resolve) => {
        const id = window.setTimeout(() => {
          resolve();
        }, 1500);
        timersRef.current.push(id);
      });

      if (cancelledRef.current) return;

      // Step 6: Show Continue button
      setShowButton(true);
    };

    runSequence();

    // Cleanup: cancel sequence and clear all timers
    return () => {
      cancelledRef.current = true;
      for (const id of timersRef.current) {
        clearTimeout(id);
      }
      timersRef.current = [];
    };
  }, [votes, tied, chosen, calmMode, settings.sound]);

  return (
    <div class="vote-tally-screen">
      <div class="vote-tally-card">
        <h2 class="vote-tally-header">{t.votesCast}</h2>
        
        <div class="vote-tally-list">
          {votes.slice(0, revealedCount).map((vote, i) => (
            <div key={i} class="vote-tally-line">
              <span class="vote-arrow">→</span>
              <span class="vote-text">{names[vote.from]} → {names[vote.to]}</span>
            </div>
          ))}
        </div>
        
        <div class="vote-counts">
          {Array.from(counts.entries()).map(([seat, count]) => (
            <div key={seat} class="vote-count">
              <span class="vote-count-name">{names[seat]}</span>
              <span class="vote-count-value">{count}</span>
            </div>
          ))}
        </div>
        
        {showTie && (
          <div class="vote-final-line tie-line">
            {t.ghostBreaksTie}
          </div>
        )}
        
        {showFinal && (
          <div class="vote-final-line">
            {t.tableChosen(names[chosen]!)}
          </div>
        )}
        
        {showButton && (
          <button class="btn vote-continue-btn" onClick={onContinue}>
            {t.continue}
          </button>
        )}
      </div>
    </div>
  );
}
