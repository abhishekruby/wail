/**
 * ChallengeScreen component (FR4.17)
 * Shows song, knocks, or catch challenge with countdown.
 */

import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { tone, knock, tick } from './sound.js';
import { MoonIcon, StarIcon, SunIcon, SparkleIcon, DoorIcon } from './icons.js';
import type { ChallengeType } from '../game/types.js';
import type { SongData, KnocksData, CatchData, ChallengeData } from '../game/challenges.js';

interface ChallengeScreenProps {
  kind: ChallengeType;
  data: ChallengeData;
  onResult: (won: boolean) => void;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function ChallengeScreen({ kind, data, onResult }: ChallengeScreenProps) {
  const { t } = useI18n();
  const [state, setState] = useState<'ready' | 'countdown' | 'play' | 'result'>('ready');
  const [won, setWon] = useState(false);

  const handleReady = async () => {
    setState('countdown');
    await sleep(300);

    // Countdown: 3-2-1
    for (let i = 3; i > 0; i--) {
      tick();
      await sleep(800);
    }

    tone(880, 200);
    setState('play');
  };

  const handleDone = (result: boolean) => {
    setWon(result);
    setState('result');

    setTimeout(() => {
      onResult(result);
    }, 1300);
  };

  const title = {
    song: t.challengeSongTitle,
    knocks: t.challengeKnocksTitle,
    catch: t.challengeCatchTitle,
  }[kind];

  const rule = {
    song: t.challengeSongRule,
    knocks: t.challengeKnocksRule,
    catch: t.challengeCatchRule,
  }[kind];

  return (
    <div class="layer on dim challenge-screen">
      {state === 'ready' && (
        <>
          <h2>{title}</h2>
          <p>{rule}</p>
          <button class="btn" onClick={handleReady}>
            {t.challengeReady}
          </button>
        </>
      )}

      {state === 'countdown' && (
        <div class="countdown">
          <div class="number">3</div>
        </div>
      )}

      {state === 'play' && kind === 'song' && (
        <SongPlay data={data as SongData} onDone={handleDone} />
      )}

      {state === 'play' && kind === 'knocks' && (
        <KnocksPlay data={data as KnocksData} onDone={handleDone} />
      )}

      {state === 'play' && kind === 'catch' && (
        <CatchPlay data={data as CatchData} onDone={handleDone} />
      )}

      {state === 'result' && (
        <div class="result">
          <div class={won ? 'win' : 'lose'}>{won ? t.challengeWin : t.challengeLose}</div>
        </div>
      )}
    </div>
  );
}

/**
 * SongPlay: listen to the Ghost's melody, then repeat it.
 */
function SongPlay({ data, onDone }: { data: SongData; onDone: (won: boolean) => void }) {
  const [phase, setPhase] = useState<'listen' | 'play'>('listen');
  const [input, setInput] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);

  const runes = [MoonIcon, StarIcon, SunIcon, SparkleIcon];
  const freqs = [330, 440, 554, 659]; // E4, A4, C#5, E5

  useEffect(() => {
    playSequence();
  }, []);

  const playSequence = async () => {
    setPlaying(true);
    for (const idx of data.sequence) {
      tone(freqs[idx]!, 480);
      await sleep(640);
    }
    setPlaying(false);
    setPhase('play');

    // Start 9-second timeout
    setTimeout(() => {
      if (input.length < data.sequence.length) {
        onDone(false);
      }
    }, 9000);
  };

  const handleTap = (idx: number) => {
    if (phase !== 'play' || playing) return;

    tone(freqs[idx]!, 200);
    const newInput = [...input, idx];
    setInput(newInput);

    // Check if correct so far
    if (data.sequence[newInput.length - 1] !== idx) {
      onDone(false);
      return;
    }

    // Check if complete
    if (newInput.length === data.sequence.length) {
      onDone(true);
    }
  };

  return (
    <div class="song-play">
      <div class="rune-buttons">
        {runes.map((Rune, i) => (
          <button
            key={i}
            class={`rune ${playing && data.sequence[input.length] === i ? 'lit' : ''}`}
            onClick={() => handleTap(i)}
            disabled={phase === 'listen'}
          >
            {h(Rune, { size: 72 })}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * KnocksPlay: count the knocks, then choose.
 */
function KnocksPlay({ data, onDone }: { data: KnocksData; onDone: (won: boolean) => void }) {
  const [playing, setPlaying] = useState(true);
  const [choices, setChoices] = useState<number[]>([]);

  useEffect(() => {
    playKnocks();
  }, []);

  const playKnocks = async () => {
    for (let i = 0; i < data.count; i++) {
      knock();
      const gap = 260 + Math.random() * 420; // 260-680 ms
      await sleep(gap);
    }

    setPlaying(false);

    // Generate choices: [count - 1, count, count + 1], shuffled
    const opts = [data.count - 1, data.count, data.count + 1].sort(() => Math.random() - 0.5);
    setChoices(opts);
  };

  const handleChoice = (n: number) => {
    onDone(n === data.count);
  };

  return (
    <div class="knocks-play">
      <div class="door">{h(DoorIcon, { size: 96 })}</div>
      {!playing && (
        <div class="choices">
          {choices.map((n) => (
            <button key={n} class="choice" onClick={() => handleChoice(n)}>
              {n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * CatchPlay: tap each spirit as it appears.
 */
function CatchPlay({ data, onDone }: { data: CatchData; onDone: (won: boolean) => void }) {
  const [caught, setCaught] = useState(0);
  const [spirits, setSpirits] = useState<{ id: number; x: number; y: number; got: boolean }[]>([]);

  useEffect(() => {
    spawnSpirits();
  }, []);

  const spawnSpirits = async () => {
    for (let i = 0; i < data.targets; i++) {
      const spirit = {
        id: i,
        x: 20 + Math.random() * 60, // 20%-80%
        y: 20 + Math.random() * 60,
        got: false,
      };

      setSpirits((prev) => [...prev, spirit]);
      await sleep(900);

      // If not caught by now, remove it
      setSpirits((prev) => prev.filter((s) => s.id !== spirit.id || s.got));

      // Random gap before next spirit
      const gap = 250 + Math.random() * 400; // 250-650 ms
      await sleep(gap);
    }

    // All spirits spawned, evaluate
    setTimeout(() => {
      setCaught((c) => {
        onDone(c >= 3);
        return c;
      });
    }, 100);
  };

  const handleCatch = (id: number) => {
    setSpirits((prev) =>
      prev.map((s) => (s.id === id ? { ...s, got: true } : s))
    );
    setCaught((c) => c + 1);
    tick();
  };

  return (
    <div class="catch-play">
      {spirits.map((s) => (
        <button
          key={s.id}
          class={`spirit ${s.got ? 'got' : ''}`}
          style={{ left: `${s.x}%`, top: `${s.y}%` }}
          onPointerDown={() => handleCatch(s.id)}
          disabled={s.got}
        >
          👻
        </button>
      ))}
    </div>
  );
}
