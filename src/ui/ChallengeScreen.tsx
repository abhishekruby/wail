/**
 * ChallengeScreen component (FR4.17, R42)
 * Shows rituals: spell, flame, sigil, lying, wisps, knocks, song.
 * Each ritual has intro card → countdown → play → result card.
 */

import './rituals.css';
import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { tone, knock, tick, vibrate } from './sound.js';
import { MoonIcon, StarIcon, SunIcon, SparkleIcon, DoorIcon } from './icons.js';
import { BoardHeader } from './board-motifs.js';
import { loadSettings } from './settings.js';
import type { ChallengeType } from '../game/types.js';
import type { 
  SongData, 
  KnocksData, 
  SpellData, 
  FlameData, 
  SigilData, 
  LyingCandleData, 
  WispsData,
  RiddleData,
  SequenceData,
  ChallengeData 
} from '../game/challenges.js';

/**
 * G4: Type-safe ritual result data for feedback.
 * Each ritual returns its specific data shape for the result card.
 */
type RitualResultData =
  | { kind: 'spell'; input: number[]; word: string }
  | { kind: 'flame'; onTimeMs: number }
  | { kind: 'sigil'; percent: number }
  | { kind: 'lying'; tapped: number; liar: number }
  | { kind: 'wisps'; paleTapped: number; redTapped: number }
  | { kind: 'knocks'; input: number; count: number }
  | { kind: 'song'; input: number[]; sequence: number[] }
  | { kind: 'riddle'; input: number; answer: number }
  | { kind: 'sequence'; items: Array<number | string>; input: number | string; answer: number | string };

interface ChallengeScreenProps {
  kind: ChallengeType;
  data: ChallengeData;
  night: number; // R42.6: night number for difficulty
  onResult: (won: boolean) => void;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function ChallengeScreen({ kind, data, night, onResult }: ChallengeScreenProps) {
  const { t } = useI18n();
  const [state, setState] = useState<'intro' | 'ready' | 'countdown' | 'play' | 'result'>('intro');
  const [won, setWon] = useState(false);
  const [nearMiss, setNearMiss] = useState<string | null>(null);
  const [showContinue, setShowContinue] = useState(false);
  const [progress, setProgress] = useState<string>('');
  const [feedbackData, setFeedbackData] = useState<RitualResultData | null>(null); // G4: typed, not any
  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const calm = settings.calm;

  // R42: Show intro card for 1.5s, then ready screen
  useEffect(() => {
    if (state === 'intro') {
      const delay = calm ? 0 : 1500;
      const timer = setTimeout(() => setState('ready'), delay);
      return () => clearTimeout(timer);
    }
  }, [state, calm]);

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

  const handleDone = (result: boolean, nearMissMsg?: string, extraData?: RitualResultData) => {
    setWon(result);
    setNearMiss(nearMissMsg ?? null);
    setFeedbackData(extraData ?? null); // G4: typed parameter
    setState('result');

    // R43.1: Show Continue button after 2s
    setTimeout(() => {
      setShowContinue(true);
    }, 2000);
  };

  const handleContinue = () => {
    onResult(won);
  };

  const title = {
    spell: t.ritualSpellTitle,
    flame: t.ritualFlameTitle,
    sigil: t.ritualSigilTitle,
    lying: t.ritualLyingTitle,
    wisps: t.ritualWispsTitle,
    knocks: t.challengeKnocksTitle,
    song: t.challengeSongTitle,
    riddle: t.ritualRiddleTitle,
    sequence: t.ritualSequenceTitle,
  }[kind];

  const rule = {
    spell: t.ritualSpellRule,
    flame: t.ritualFlameRule,
    sigil: t.ritualSigilRule,
    lying: t.ritualLyingRule,
    wisps: t.ritualWispsRule,
    knocks: t.challengeKnocksRule,
    song: t.challengeSongRule,
    riddle: t.ritualRiddleRule,
    sequence: t.ritualSequenceRule,
  }[kind];
  
  // R44.1: Compute feedback line from feedbackData
  // Part G defect 1 fix: narrow on feedbackData.kind so TypeScript knows the exact type of each field
  const getFeedbackLine = () => {
    if (!feedbackData) return null;
    
    if (feedbackData.kind === 'spell') {
      // TypeScript now knows feedbackData is { kind: 'spell'; input: number[]; word: string }
      const inputStr = feedbackData.input.map((n) => String.fromCharCode(65 + n)).join('');
      return won ? t.ritualFeedbackSpellWon : t.ritualFeedbackSpellLost(inputStr, feedbackData.word);
    }
    if (feedbackData.kind === 'flame') {
      // TypeScript now knows feedbackData is { kind: 'flame'; onTimeMs: number }
      const seconds = (feedbackData.onTimeMs / 1000).toFixed(1);
      const target = '5.0';
      return won ? t.ritualFeedbackFlameWon : t.ritualFeedbackFlameLost(seconds, target);
    }
    if (feedbackData.kind === 'sigil') {
      // TypeScript now knows feedbackData is { kind: 'sigil'; percent: number }
      return won ? t.ritualFeedbackSigilWon : t.ritualFeedbackSigilLost(feedbackData.percent);
    }
    if (feedbackData.kind === 'lying') {
      // TypeScript now knows feedbackData is { kind: 'lying'; tapped: number; liar: number }
      return won ? t.ritualFeedbackLyingWon : t.ritualFeedbackLyingLost(feedbackData.tapped + 1, feedbackData.liar + 1); // 1-indexed
    }
    if (feedbackData.kind === 'knocks') {
      // TypeScript now knows feedbackData is { kind: 'knocks'; input: number; count: number }
      return won ? t.ritualFeedbackKnocksWon : t.ritualFeedbackKnocksLost(feedbackData.input, feedbackData.count);
    }
    if (feedbackData.kind === 'riddle') {
      // TypeScript now knows feedbackData is { kind: 'riddle'; input: number; answer: number }
      // G20: Detect timeout (input === -1) and use separate string
      if (!won && feedbackData.input === -1) {
        return t.ritualFeedbackRiddleTimeout(feedbackData.answer);
      }
      return won ? t.ritualFeedbackRiddleWon : t.ritualFeedbackRiddleLost(feedbackData.input, feedbackData.answer);
    }
    if (feedbackData.kind === 'sequence') {
      // G19: TypeScript now knows feedbackData is { kind: 'sequence'; items: Array<number | string>; input: number | string; answer: number | string }
      const itemsStr = feedbackData.items.join(', ');
      const answerStr = String(feedbackData.answer);
      
      if (!won) {
        // G19: Detect timeout (input === -1 for numbers, '?' for strings) and show appropriate message
        const isTimeout = (typeof feedbackData.input === 'number' && feedbackData.input === -1) || feedbackData.input === '?';
        if (isTimeout) {
          return t.ritualFeedbackSequenceTimeout(itemsStr, answerStr);
        } else {
          // G19: Show what the player chose, then the sequence and answer
          const inputStr = String(feedbackData.input);
          return t.ritualFeedbackSequenceChose(inputStr) + ' ' + t.ritualFeedbackSequenceLost(itemsStr, answerStr);
        }
      }
      
      return t.ritualFeedbackSequenceWon;
    }
    
    return null;
  };
  
  const feedbackLine = getFeedbackLine();
  const rewardLine = won ? t.ritualRewardSharp : t.ritualRewardFoggy;

  // Shared ritual stage wrapper
  const renderPlayPhase = () => {
    if (kind === 'spell') return <SpellPlay data={data as SpellData} night={night} onDone={handleDone} onProgress={setProgress} />;
    if (kind === 'flame') return <FlamePlay data={data as FlameData} night={night} onDone={handleDone} onProgress={setProgress} />;
    if (kind === 'sigil') return <SigilPlay data={data as SigilData} night={night} onDone={handleDone} onProgress={setProgress} />;
    if (kind === 'lying') return <LyingCandlePlay data={data as LyingCandleData} night={night} onDone={handleDone} onProgress={setProgress} />;
    if (kind === 'wisps') return <WispsPlay data={data as WispsData} night={night} onDone={handleDone} onProgress={setProgress} />;
    if (kind === 'knocks') return <KnocksPlay data={data as KnocksData} onDone={handleDone} onProgress={setProgress} />;
    if (kind === 'song') return <SongPlay data={data as SongData} onDone={handleDone} onProgress={setProgress} />;
    if (kind === 'riddle') return <RiddlePlay data={data as RiddleData} onDone={handleDone} onProgress={setProgress} />;
    if (kind === 'sequence') return <SequencePlay data={data as SequenceData} onDone={handleDone} onProgress={setProgress} />;
    return null;
  };

  return (
    <div class="layer on dim challenge-screen">
      {/* R42: Intro card */}
      {state === 'intro' && (
        <div class={`ritual-intro ${calm ? '' : 'fade-in'}`}>
          <div class="ritual-icon">
            {kind === 'song' && '🎵'}
            {kind === 'knocks' && '🚪'}
            {kind === 'spell' && '✍️'}
            {kind === 'flame' && '🕯️'}
            {kind === 'sigil' && '☯️'}
            {kind === 'lying' && '🕯️🕯️🕯️'}
            {kind === 'wisps' && '👻'}
            {kind === 'riddle' && '🧮'}
            {kind === 'sequence' && '🔢'}
          </div>
          <h2 class="ritual-title">{title}</h2>
          <p class="ritual-rule">{rule}</p>
        </div>
      )}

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

      {/* Shared ritual stage for all play phases */}
      {state === 'play' && (
        <div class="ritual-stage">
          <div class="ritual-header">
            <div class="ritual-title-small">{title}</div>
            <div class="ritual-rule-small">{rule}</div>
          </div>
          
          <div class="ritual-play-area">
            {renderPlayPhase()}
          </div>
          
          {progress && (
            <div class="ritual-feedback">{progress}</div>
          )}
        </div>
      )}

      {/* R42: Result card with Continue button (R43.1) */}
      {state === 'result' && (
        <div class={`ritual-result ${won ? 'won' : 'lost'} ${calm ? '' : 'fade-in'}`}>
          {/* R44.1: Headline */}
          <div class="result-message">
            {won ? t.ritualSuccess : t.ritualFailure}
          </div>
          
          {/* R44.1: Feedback line */}
          {feedbackLine && (
            <div class="result-feedback">{feedbackLine}</div>
          )}
          
          {/* R44.1: Reward line */}
          <div class="result-reward">{rewardLine}</div>
          
          {showContinue && (
            <button class="btn" onClick={handleContinue}>
              {t.continueBtnLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * SongPlay: listen to the Ghost's melody, then repeat it (R42.6, Task 21).
 * Design: arc of 4 runes, planchette points to each in sequence.
 */
function SongPlay({ data, onDone, onProgress }: { data: SongData; onDone: (won: boolean, nearMiss?: string) => void; onProgress: (s: string) => void }) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<'listen' | 'play'>('listen');
  const [input, setInput] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [currentShow, setCurrentShow] = useState(-1);
  const inputRef = useRef<number[]>([]);
  const finishedRef = useRef(false);
  
  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const calm = settings.calm;

  const runes = [MoonIcon, StarIcon, SunIcon, SparkleIcon];
  const runeNames = ['moon', 'star', 'sun', 'sparkle'];
  const freqs = [330, 440, 554, 659]; // E4, A4, C#5, E5

  // Keep inputRef in sync
  useEffect(() => {
    inputRef.current = input;
  }, [input]);

  // 9-second timeout when play phase starts
  useEffect(() => {
    if (phase !== 'play' || finishedRef.current) return;

    const timer = window.setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const currentInput = inputRef.current;
      if (currentInput.length < data.sequence.length) {
        // Near-miss: count how many were correct
        let correct = 0;
        for (let i = 0; i < currentInput.length; i++) {
          if (data.sequence[i] === currentInput[i]) correct++;
        }
        const nearMiss = correct > 0 ? t.ritualNearMissSong(correct, data.sequence.length) : undefined;
        onDone(false, nearMiss);
      }
    }, 9000);

    return () => clearTimeout(timer);
  }, [phase, data.sequence, t]);

  useEffect(() => {
    playSequence();
  }, []);

  const playSequence = async () => {
    setPlaying(true);
    onProgress('Listen');
    
    for (let i = 0; i < data.sequence.length; i++) {
      const idx = data.sequence[i]!;
      setCurrentShow(idx);
      tone(freqs[idx]!, 480);
      vibrate([30]);
      await sleep(calm ? 100 : 640);
      setCurrentShow(-1);
      await sleep(calm ? 0 : 160);
    }
    
    setPlaying(false);
    setPhase('play');
    onProgress(`0 / ${data.sequence.length}`);
  };

  const handleTap = (idx: number) => {
    if (phase !== 'play' || playing || finishedRef.current) return;

    tone(freqs[idx]!, 200);
    vibrate([30]);
    const newInput = [...input, idx];
    setInput(newInput);
    onProgress(`${newInput.length} / ${data.sequence.length}`);

    // Check if correct so far
    if (data.sequence[newInput.length - 1] !== idx) {
      if (finishedRef.current) return;
      finishedRef.current = true;

      // Near-miss: count how many were correct before this mistake
      const correct = newInput.length - 1; // all before this one were correct
      const nearMiss = correct > 0 ? t.ritualNearMissSong(correct, data.sequence.length) : undefined;
      onDone(false, nearMiss);
      return;
    }

    // Check if complete
    if (newInput.length === data.sequence.length) {
      if (finishedRef.current) return;
      finishedRef.current = true;
      vibrate([200]);
      onDone(true);
    }
  };
  
  // Calculate positions for runes in a 90° arc
  const arcRadius = 35; // percentage units
  const arcStartAngle = 225; // degrees from horizontal (bottom-left)
  const arcSpan = 90;
  
  const getRunePosition = (idx: number) => {
    const angle = arcStartAngle - (idx / 3) * arcSpan; // distribute 4 runes over 90°
    const rad = (angle * Math.PI) / 180;
    return {
      x: 50 + Math.cos(rad) * arcRadius,
      y: 50 + Math.sin(rad) * arcRadius,
    };
  };
  
  // Planchette position (follows current rune in listen phase)
  const planchetteIdx = phase === 'listen' && currentShow >= 0 ? currentShow : -1;
  const planchettePos = planchetteIdx >= 0 ? getRunePosition(planchetteIdx) : null;

  return (
    <div class="song-play">
      {/* Rune arc */}
      <div class="rune-arc">
        {runes.map((Rune, i) => {
          const pos = getRunePosition(i);
          const isShowing = currentShow === i;
          const isUsed = input.includes(i);
          
          return (
            <button
              key={i}
              class={`rune ${isShowing ? 'glowing' : ''} ${isUsed ? 'used' : ''}`}
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                position: 'absolute',
                transform: 'translate(-50%, -50%)',
              }}
              onClick={() => handleTap(i)}
              disabled={phase === 'listen' || isUsed}
              aria-label={runeNames[i]}
            >
              {h(Rune, { size: 72 })}
            </button>
          );
        })}
      </div>
      
      {/* Planchette (only during listen phase) */}
      {phase === 'listen' && planchettePos && (
        <div
          class={`song-planchette ${calm ? '' : 'drift'}`}
          style={{
            left: `${planchettePos.x}%`,
            top: `${planchettePos.y - 12}%`, // above the rune
            position: 'absolute',
            transform: 'translate(-50%, -50%)',
          }}
        >
          <svg width="48" height="60" viewBox="0 0 50 60" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <mask id="planchette-window-mask-song">
                <rect width="50" height="60" fill="white" />
                <circle cx="25" cy="30" r="8" fill="black" />
              </mask>
            </defs>
            <path
              d="M 25,6 Q 40,15 40,30 Q 40,45 25,57 Q 10,45 10,30 Q 10,15 25,6 Z"
              fill="rgba(58, 38, 22, 0.8)"
              stroke="var(--brass)"
              stroke-width="2"
              mask="url(#planchette-window-mask-song)"
            />
            <circle cx="25" cy="30" r="8" fill="none" stroke="var(--brass)" stroke-width="2" />
          </svg>
        </div>
      )}
    </div>
  );
}

/**
 * KnocksPlay: count the knocks, then choose (R42.6, Task 21, Part F).
 * Design: large wooden door panel that thumps (scale pulse) with each knock, then 3x3 grid of brass number plates.
 */
function KnocksPlay({ data, onDone, onProgress }: { data: KnocksData; onDone: (won: boolean, nearMiss?: string) => void; onProgress: (s: string) => void }) {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(true);
  const [knockCount, setKnockCount] = useState(0);
  const [choices, setChoices] = useState<number[]>([]);
  const [knocking, setKnocking] = useState(false);
  const doorRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);
  
  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const calm = settings.calm;

  // 12s timeout after knocks end
  useEffect(() => {
    if (playing || finishedRef.current) return;

    const timer = window.setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      onDone(false); // Lost by timeout
    }, 12000);

    return () => clearTimeout(timer);
  }, [playing]);

  useEffect(() => {
    playKnocks();
  }, []);

  const playKnocks = async () => {
    onProgress('Listen');
    
    for (let i = 0; i < data.count; i++) {
      knock();
      vibrate([50]);
      
      // Pulse door (calm mode: no animation)
      if (!calm && doorRef.current) {
        setKnocking(true);
        setTimeout(() => setKnocking(false), 300);
      }
      
      setKnockCount(i + 1);
      onProgress(`${i + 1} knocks`);
      const gap = 260 + Math.random() * 420; // 260-680 ms
      await sleep(gap);
    }

    setPlaying(false);
    onProgress('Which number?');

    // Generate choices: 1-9, brass plates in 3x3 grid
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    setChoices(all);
  };

  const handleChoice = (n: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onDone(n === data.count);
  };

  return (
    <div class="knocks-play">
      {/* Large wooden door panel */}
      <div 
        ref={doorRef}
        class={`door-panel ${knocking ? 'knocking' : ''}`}
      >
        {/* Knock count shown on door while playing */}
        {playing && knockCount > 0 && (
          <div style={{ font: '700 48px var(--font)', color: 'var(--brass)', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
            {knockCount}
          </div>
        )}
      </div>
      
      {/* 3x3 answer grid (shown after knocks end) */}
      {!playing && (
        <div class="knock-answer-grid">
          {choices.map((n) => (
            <button key={n} class="knock-number-plate" onClick={() => handleChoice(n)}>
              {n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * SpellPlay: show letters with planchette, player taps them in order (R42.1, Task 16, Part F).
 * Design: BoardHeader arc, planchette glides to each letter, invisible circular hit targets.
 */
function SpellPlay({ data, night, onDone, onProgress }: { data: SpellData; night: number; onDone: (won: boolean, nearMiss?: string, extraData?: any) => void; onProgress: (s: string) => void }) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<'show' | 'input'>('show');
  const [currentShow, setCurrentShow] = useState(0);
  const [input, setInput] = useState<number[]>([]);
  const [glowing, setGlowing] = useState<Set<number>>(new Set());
  const boardRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<number[]>([]);
  const finishedRef = useRef(false);
  
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const calm = settings.calm;
  
  // Calculate letter positions from BoardHeader geometry (same as board-motifs.tsx)
  const viewBoxWidth = 420;
  const viewBoxHeight = 240;
  const arcRadius = viewBoxWidth / 2.5;
  const arcCx = viewBoxWidth / 2;
  const arcCy = 110 + arcRadius * 0.5;
  const arcStartAngle = 180;
  const arcSpan = 180;
  
  const getLetterPosition = (idx: number): { x: number; y: number } => {
    const angleRad = ((arcStartAngle - ((idx + 0.5) / 26) * arcSpan) * Math.PI) / 180;
    const x = arcCx + Math.cos(angleRad) * arcRadius;
    const y = arcCy - Math.sin(angleRad) * arcRadius;
    return { x, y };
  };
  
  // Keep inputRef in sync
  useEffect(() => {
    inputRef.current = input;
  }, [input]);

  // 10s timeout when input phase starts
  useEffect(() => {
    if (phase !== 'input' || finishedRef.current) return;

    const timer = window.setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const currentInput = inputRef.current;
      if (currentInput.length < data.letters.length) {
        const correct = currentInput.filter((v, i) => v === data.letters[i]).length;
        const nearMiss = correct > 0 ? t.ritualNearMissSpell(correct, data.letters.length) : undefined;
        
        // R44.1: Pass feedback data (input as letters, word as letters)
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
        const inputWord = currentInput.map((i) => letters[i]).join('');
        onDone(false, nearMiss, { input: inputWord, word: data.word });
      }
    }, 10000);

    return () => clearTimeout(timer);
  }, [phase, data.letters, data.word, t]);
  
  useEffect(() => {
    if (phase === 'show') {
      const showNext = (idx: number) => {
        if (idx >= data.letters.length) {
          setPhase('input');
          onProgress('Your turn');
          return;
        }
        
        setCurrentShow(idx);
        setGlowing((prev) => new Set([...prev, data.letters[idx]!]));
        
        const holdTime = calm ? 100 : 800;
        setTimeout(() => {
          setGlowing((prev) => {
            const next = new Set(prev);
            next.delete(data.letters[idx]!);
            return next;
          });
          setTimeout(() => showNext(idx + 1), 200);
        }, holdTime);
      };
      
      onProgress('Watch the planchette');
      showNext(0);
    }
  }, [phase, calm, data.letters]);
  
  useEffect(() => {
    if (phase === 'input') {
      onProgress(`${input.length} / ${data.letters.length}`);
    }
  }, [input.length, phase, data.letters.length]);
  
  const handleTap = (idx: number, e: MouseEvent | TouchEvent) => {
    if (phase !== 'input' || finishedRef.current) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    const newInput = [...input, idx];
    setInput(newInput);
    setGlowing((prev) => new Set([...prev, idx]));
    
    // Play tone
    const freqs = [261.63, 329.63, 392.00, 523.25];
    tone(freqs[newInput.length % 4]!, 150);
    vibrate([30]);
    
    setTimeout(() => {
      setGlowing((prev) => {
        const next = new Set(prev);
        next.delete(idx);
        return next;
      });
    }, 300);
    
    // Check if correct
    if (data.letters[newInput.length - 1] !== idx) {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const correct = newInput.length - 1;
      const nearMiss = correct > 0 ? t.ritualNearMissSpell(correct, data.letters.length) : undefined;
      
      // R44.1: Pass feedback data
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      const inputWord = newInput.map((i) => letters[i]).join('');
      
      // Shake board (calm mode off)
      if (!calm && boardRef.current) {
        boardRef.current.classList.add('shake');
        boardRef.current.style.borderColor = 'var(--blood)';
        setTimeout(() => {
          if (boardRef.current) {
            boardRef.current.classList.remove('shake');
            boardRef.current.style.borderColor = '';
          }
        }, 400);
      }
      
      onDone(false, nearMiss, { input: inputWord, word: data.word });
      return;
    }
    
    // Check if complete
    if (newInput.length === data.letters.length) {
      if (finishedRef.current) return;
      finishedRef.current = true;
      vibrate([200]);
      onDone(true, undefined, { input: data.word, word: data.word });
    }
  };
  
  // Planchette position
  const planchetteIdx = phase === 'show' && currentShow < data.letters.length 
    ? data.letters[currentShow]! 
    : -1;
  const planchettePos = planchetteIdx >= 0 ? getLetterPosition(planchetteIdx) : null;
  
  return (
    <div class="spell-play-container">
      <div class="spell-board" ref={boardRef}>
        {/* BoardHeader with glowing letters */}
        <BoardHeader width={Math.min(window.innerWidth * 0.86, window.innerHeight * 0.62, 520)} />
        
        {/* Invisible hit targets over letters */}
        <svg class="spell-hit-layer" viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`} xmlns="http://www.w3.org/2000/svg">
          {letters.map((letter, idx) => {
            const pos = getLetterPosition(idx);
            const isGlowing = glowing.has(idx);
            const isUsed = input.includes(idx);
            
            return (
              <g key={idx}>
                {/* Glow effect */}
                {isGlowing && (
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r="20"
                    fill="var(--brass)"
                    opacity="0.4"
                    style={{ pointerEvents: 'none' }}
                  />
                )}
                {/* Hit target */}
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r="18"
                  fill="transparent"
                  style={{ cursor: phase === 'input' && !isUsed ? 'pointer' : 'default' }}
                  onClick={(e: any) => !isUsed && handleTap(idx, e)}
                  onTouchEnd={(e: any) => !isUsed && handleTap(idx, e)}
                />
              </g>
            );
          })}
        </svg>
        
        {/* Planchette */}
        {planchettePos && (
          <svg class="spell-planchette" viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`} xmlns="http://www.w3.org/2000/svg">
            <g transform={`translate(${planchettePos.x}, ${planchettePos.y - 30})`}>
              <path
                d="M 0,-10 Q 8,-5 8,5 Q 8,15 0,25 Q -8,15 -8,5 Q -8,-5 0,-10 Z"
                fill="rgba(58, 38, 22, 0.8)"
                stroke="var(--brass)"
                stroke-width="1.5"
              />
              <circle cx="0" cy="5" r="4" fill="none" stroke="var(--brass)" stroke-width="1.5" />
            </g>
          </svg>
        )}
      </div>
      
      {/* Word row (underscores filled) */}
      {phase === 'input' && (
        <div class="spell-word-row">
          {data.letters.map((_, i) => (
            <span key={i} class={input.length > i ? 'filled' : ''}>
              {input.length > i ? letters[input[i]!] : '_'}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * FlamePlay: hold pointer on drifting flame for 5s (R42.1, Task 17, Part F).
 * Design: real CSS candle inside a drifting glow target with progress ring.
 */
function FlamePlay({ data, night, onDone, onProgress }: { data: FlameData; night: number; onDone: (won: boolean, nearMiss?: string) => void; onProgress: (s: string) => void }) {
  const { t } = useI18n();
  const [onTimeMs, setOnTimeMs] = useState(0);
  const [holding, setHolding] = useState(false);
  const [targetPos, setTargetPos] = useState({ x: 50, y: 50 });
  const [gustCount, setGustCount] = useState(0);
  const startTimeRef = useRef<number>(0);
  const lastUpdateRef = useRef<number>(Date.now());
  const startPosRef = useRef({ x: 40 + Math.random() * 20, y: 40 + Math.random() * 20 });
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const onTimeMsRef = useRef(0);
  const finishedRef = useRef(false);
  
  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const calm = settings.calm;
  
  // Keep onTimeMsRef in sync
  useEffect(() => {
    onTimeMsRef.current = onTimeMs;
  }, [onTimeMs]);

  // 10s timeout
  useEffect(() => {
    if (finishedRef.current) return;

    const timer = window.setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const currentOnTimeMs = onTimeMsRef.current;
      const seconds = Math.floor(currentOnTimeMs / 1000);
      const nearMiss = seconds >= 4 ? t.ritualNearMissFlame(seconds) : undefined;
      onDone(currentOnTimeMs >= 4800, nearMiss);
    }, 10000);

    return () => clearTimeout(timer);
  }, [t]);
  
  useEffect(() => {
    let frame: number;
    let gustTimer: number;
    
    const scheduleGust = () => {
      if (gustCount >= data.gusts) return;
      
      const delay = 1000 + Math.random() * 1000;
      gustTimer = window.setTimeout(() => {
        // Jerk target
        const angle = Math.random() * Math.PI * 2;
        const dist = (60 + Math.random() * 60) / 5;
        setTargetPos((prev) => ({
          x: Math.max(15, Math.min(85, prev.x + Math.cos(angle) * dist)),
          y: Math.max(15, Math.min(85, prev.y + Math.sin(angle) * dist)),
        }));
        setGustCount((c) => c + 1);
        scheduleGust();
      }, delay);
    };
    
    const update = () => {
      const now = Date.now();
      const elapsed = (now - startTimeRef.current) / 1000;
      
      // Drift target (smooth noise)
      if (!calm) {
        setTargetPos((prev) => {
          const baseX = startPosRef.current.x;
          const baseY = startPosRef.current.y;
          return {
            x: baseX + Math.sin(elapsed * 2) * 2,
            y: baseY + Math.cos(elapsed * 1.4) * 2,
          };
        });
      }
      
      // Check if pointer is on target
      if (pointerPosRef.current && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const targetX = (targetPos.x / 100) * rect.width;
        const targetY = (targetPos.y / 100) * rect.height;
        const dist = Math.hypot(pointerPosRef.current.x - targetX, pointerPosRef.current.y - targetY);
        
        if (dist <= 56) {
          if (!holding) setHolding(true);
          setOnTimeMs((prev) => prev + (now - lastUpdateRef.current));
        } else {
          if (holding) setHolding(false);
          setOnTimeMs((prev) => Math.max(0, prev - (now - lastUpdateRef.current) * 2));
        }
      } else {
        if (holding) setHolding(false);
        setOnTimeMs((prev) => Math.max(0, prev - (now - lastUpdateRef.current) * 2));
      }
      
      lastUpdateRef.current = now;
      frame = requestAnimationFrame(update);
    };
    
    startTimeRef.current = Date.now();
    frame = requestAnimationFrame(update);
    if (!calm) scheduleGust();
    
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(gustTimer);
    };
  }, [data.gusts, calm, holding, targetPos]);
  
  // Update progress display
  useEffect(() => {
    onProgress(`${(onTimeMs / 1000).toFixed(1)}s / 5.0s`);
  }, [onTimeMs, onProgress]);
  
  // Check win condition
  useEffect(() => {
    if (onTimeMs >= 5000 && !finishedRef.current) {
      finishedRef.current = true;
      vibrate([200]);
      onDone(true);
    }
  }, [onTimeMs]);
  
  const handlePointerMove = (e: PointerEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    pointerPosRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };
  
  const handlePointerLeave = () => {
    pointerPosRef.current = null;
  };
  
  const progress = Math.min(100, (onTimeMs / 5000) * 100);
  
  return (
    <div 
      class="flame-play-container"
      ref={containerRef}
      onPointerMove={handlePointerMove as any}
      onPointerLeave={handlePointerLeave}
      style={{ touchAction: 'none' }}
    >
      <div
        class="flame-target-glow"
        style={{
          left: `${targetPos.x}%`,
          top: `${targetPos.y}%`,
        }}
      >
        {/* Target glow circle (visible) */}
        <div class="target-glow-circle"></div>
        
        {/* Progress ring (always visible, fills when holding) */}
        <svg class="flame-progress-ring" width="112" height="112" viewBox="0 0 112 112" xmlns="http://www.w3.org/2000/svg">
          <circle
            cx="56"
            cy="56"
            r="54"
            fill="none"
            stroke="var(--brass)"
            stroke-width="3"
            opacity="0.3"
          />
          {progress > 0 && (
            <circle
              cx="56"
              cy="56"
              r="54"
              fill="none"
              stroke="var(--brass-hi)"
              stroke-width="3"
              stroke-dasharray={`${2 * Math.PI * 54}`}
              stroke-dashoffset={`${2 * Math.PI * 54 * (1 - progress / 100)}`}
              transform="rotate(-90 56 56)"
              stroke-linecap="round"
            />
          )}
        </svg>
        
        {/* Real CSS candle inside the target */}
        <div class="candle-wax"></div>
        <div class="candle-wick"></div>
        <div class="candle-flame-glow"></div>
      </div>
    </div>
  );
}

/**
 * SigilPlay: trace a path (R42.1, Task 18, Part F follow-up).
 * Design: faint path fades over 7s, player drags to trace, ink follows pointer, hint in feedback line.
 */
function SigilPlay({ data, night, onDone, onProgress }: { data: SigilData; night: number; onDone: (won: boolean, nearMiss?: string) => void; onProgress: (s: string) => void }) {
  const { t } = useI18n();
  const [traced, setTraced] = useState<Array<{ x: number; y: number }>>([]);
  const [tracing, setTracing] = useState(false);
  const [opacity, setOpacity] = useState(1.0);
  const [started, setStarted] = useState(false);
  const startTimeRef = useRef<number>(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const tracedRef = useRef<Array<{ x: number; y: number }>>([]);
  const finishedRef = useRef(false);
  
  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const calm = settings.calm;
  
  // Keep tracedRef in sync
  useEffect(() => {
    tracedRef.current = traced;
  }, [traced]);

  useEffect(() => {
    // Initial hint in feedback line
    onProgress(t.ritualSigilHint || 'Trace from brass to light');
  }, [t, onProgress]);
  
  // 7s timeout on mount (play phase begins)
  useEffect(() => {
    if (finishedRef.current) return;

    const timer = window.setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const currentTraced = tracedRef.current;
      const percent = checkSigil(currentTraced, data);
      const won = percent >= 85;
      const nearMiss = percent >= 70 && percent < 85 ? t.ritualNearMissSigil(percent) : undefined;
      onDone(won, nearMiss);
    }, 7000);

    return () => clearTimeout(timer);
  }, [data, t]);
  
  // Fade and progress loop on mount (not gated on started)
  useEffect(() => {
    let frame: number;
    
    const update = () => {
      const elapsed = (Date.now() - startTimeRef.current) / 1000;
      const newOpacity = Math.max(0, 1.0 - elapsed / 7);
      setOpacity(newOpacity);
      
      // Update progress with time remaining
      const percent = checkSigil(tracedRef.current, data);
      onProgress(`Traced ${percent}% · ${Math.max(0, Math.floor(7 - elapsed))}s`);
      
      if (elapsed < 7 && !finishedRef.current) {
        frame = requestAnimationFrame(update);
      }
    };
    
    startTimeRef.current = Date.now();
    frame = requestAnimationFrame(update);
    
    return () => {
      if (frame) cancelAnimationFrame(frame);
    };
  }, [data, onProgress]);
  
  const handlePointerDown = (e: PointerEvent) => {
    if (!started) setStarted(true);
    setTracing(true);
    addTracedPoint(e);
  };
  
  const handlePointerMove = (e: PointerEvent) => {
    if (!tracing) return;
    addTracedPoint(e);
  };
  
  const handlePointerUp = () => {
    setTracing(false);
  };
  
  const addTracedPoint = (e: PointerEvent) => {
    if (!svgRef.current) return;
    
    const rect = svgRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    
    setTraced((prev) => [...prev, { x, y }]);
  };
  
  // Check if traced near start marker to trigger auto-start
  useEffect(() => {
    if (!started && traced.length > 0) {
      const start = data.path[0]!;
      const dist = Math.hypot(traced[0]!.x - start.x, traced[0]!.y - start.y);
      if (dist <= 0.05) { // 5% of canvas
        setStarted(true);
      }
    }
  }, [traced, started, data.path]);
  
  // Auto-complete if reached end marker
  useEffect(() => {
    if (started && traced.length > 0 && data.path.length > 0 && !finishedRef.current) {
      const end = data.path[data.path.length - 1]!;
      const last = traced[traced.length - 1]!;
      const dist = Math.hypot(last.x - end.x, last.y - end.y);
      
      if (dist <= 0.05) { // reached end
        finishedRef.current = true;
        
        const percent = checkSigil(traced, data);
        const won = percent >= 85;
        const nearMiss = percent >= 70 && percent < 85 ? t.ritualNearMissSigil(percent) : undefined;
        
        if (won) vibrate([200]);
        onDone(won, nearMiss);
      }
    }
  }, [traced, started, data, t]);
  
  return (
    <div 
      class="sigil-play"
      onPointerDown={handlePointerDown as any}
      onPointerMove={handlePointerMove as any}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      style={{ touchAction: 'none' }}
    >
      <svg 
        ref={svgRef}
        class="sigil-canvas" 
        viewBox="0 0 1 1" 
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Target path (fades out) */}
        <polyline
          points={data.path.map((p) => `${p.x},${p.y}`).join(' ')}
          stroke="var(--line)"
          fill="none"
          stroke-width="0.003"
          stroke-dasharray={calm ? undefined : "0.01 0.005"}
          opacity={calm ? 1 : opacity}
        />
        
        {/* Start marker (brass circle) */}
        {data.path.length > 0 && (
          <circle
            cx={data.path[0]!.x}
            cy={data.path[0]!.y}
            r="0.015"
            fill="var(--brass)"
            stroke="var(--brass-hi)"
            stroke-width="0.002"
          />
        )}
        
        {/* End marker (spirit glow circle) */}
        {data.path.length > 0 && (
          <circle
            cx={data.path[data.path.length - 1]!.x}
            cy={data.path[data.path.length - 1]!.y}
            r="0.015"
            fill="var(--spirit)"
            stroke="var(--spirit)"
            stroke-width="0.002"
            opacity="0.8"
          />
        )}
        
        {/* Traced ink line */}
        {traced.length > 1 && (
          <polyline
            points={traced.map((p) => `${p.x},${p.y}`).join(' ')}
            stroke="var(--spirit)"
            fill="none"
            stroke-width="0.004"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        )}
      </svg>
    </div>
  );
}

/**
 * Helper: calculate distance from point to line segment (for sigil checking).
 */
function distanceToSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

/**
 * Check what percentage of the sigil path was traced correctly (from challenges.ts, inlined for UI).
 */
function checkSigil(traced: Array<{ x: number; y: number }>, data: SigilData): number {
  if (traced.length === 0) return 0;
  
  let covered = 0;
  for (let i = 0; i < data.path.length - 1; i++) {
    const a = data.path[i]!;
    const b = data.path[i + 1]!;
    
    // Check if any traced point is within tolerance of this segment
    for (const p of traced) {
      const dist = distanceToSegment(p, a, b);
      if (dist <= data.tolerance / 1000) { // normalize tolerance to 0-1 scale
        covered++;
        break;
      }
    }
  }
  
  return Math.floor((covered / (data.path.length - 1)) * 100);
}

/**
 * LyingCandlePlay: find the off-beat candle (R42.1, Task 19, Part F follow-up).
 * Design: 5-7 candles on arc, flicker during watch and answer, only extinguish/flare after tap.
 */
function LyingCandlePlay({ data, night, onDone, onProgress }: { data: LyingCandleData; night: number; onDone: (won: boolean) => void; onProgress: (s: string) => void }) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<'watch' | 'answer'>('watch');
  const [tapped, setTapped] = useState<number | null>(null);
  const [result, setResult] = useState<'won' | 'lost' | null>(null);
  const [candleStates, setCandleStates] = useState<boolean[]>(Array(data.count).fill(true)); // true = lit
  const flickerTimersRef = useRef<number[]>([]);
  const finishedRef = useRef(false);
  
  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const calm = settings.calm;
  
  // 8s timeout when answer phase starts
  useEffect(() => {
    if (phase !== 'answer' || finishedRef.current) return;

    const timer = window.setTimeout(() => {
      if (finishedRef.current || tapped !== null) return;
      finishedRef.current = true;
      
      flickerTimersRef.current.forEach(clearTimeout);
      setCandleStates(Array(data.count).fill(true)); // All lit
      setResult('lost');
      setTimeout(() => onDone(false), 800);
    }, 8000);

    return () => clearTimeout(timer);
  }, [phase, tapped, data.count]);

  useEffect(() => {
    // Watch phase: 4 seconds
    onProgress('Watch the rhythm…');
    
    if (!calm) {
      // Start flickering for each candle
      for (let i = 0; i < data.count; i++) {
        const isLiar = i === data.liar;
        const freq = isLiar ? (Math.random() < 0.5 ? 0.8 : 1.3) : 1.0; // 0.8 Hz or 1.3 Hz for liar, 1 Hz for others
        const onTime = isLiar ? (freq === 0.8 ? 500 : 300) : 400;
        const offTime = isLiar ? (freq === 0.8 ? 500 : 300) : 400;
        
        const flicker = () => {
          if (tapped !== null) return; // Stop flickering after tap
          
          // Turn off
          setCandleStates((prev) => {
            const next = [...prev];
            next[i] = false;
            return next;
          });
          
          const offTimer = window.setTimeout(() => {
            // Turn on
            setCandleStates((prev) => {
              const next = [...prev];
              next[i] = true;
              return next;
            });
            
            const onTimer = window.setTimeout(flicker, onTime);
            flickerTimersRef.current.push(onTimer);
          }, offTime);
          
          flickerTimersRef.current.push(offTimer);
        };
        
        // Start each candle's flicker with a small random offset
        const startDelay = Math.random() * 100;
        const startTimer = window.setTimeout(flicker, startDelay);
        flickerTimersRef.current.push(startTimer);
      }
    }
    
    // Switch to answer phase after 4s
    const watchTimer = window.setTimeout(() => {
      setPhase('answer');
      onProgress('Which candle lies?');
    }, 4000);
    
    return () => {
      clearTimeout(watchTimer);
      flickerTimersRef.current.forEach(clearTimeout);
    };
  }, [data.count, data.liar, calm, tapped, onProgress]);
  
  const handleTap = (idx: number) => {
    if (phase !== 'answer' || tapped !== null || finishedRef.current) return;
    
    finishedRef.current = true;
    setTapped(idx);
    flickerTimersRef.current.forEach(clearTimeout);
    
    const won = idx === data.liar;
    setResult(won ? 'won' : 'lost');
    
    // Show result visually: right one flares, wrong one gutters
    if (won) {
      // Keep all flames lit, flare the correct one
      setCandleStates(Array(data.count).fill(true));
      vibrate([200]);
    } else {
      // Gutter the wrong one, light the liar
      setCandleStates((prev) => {
        const next = [...prev];
        next[idx] = false; // Wrong one goes out
        next[data.liar] = true; // Liar stays lit
        return next;
      });
      vibrate([100]);
    }
    
    setTimeout(() => onDone(won), 800);
  };
  
  // Calculate arc positions for candles (centred, even gentle arc)
  const getCandlePosition = (idx: number, count: number) => {
    const t = count === 1 ? 0.5 : idx / (count - 1);
    return {
      x: 12 + 76 * t,
      y: 64 - 18 * Math.sin(Math.PI * t),
    };
  };
  
  return (
    <div class="lying-candle-play">
      <div class="candles-arc">
        {Array.from({ length: data.count }, (_, i) => {
          const pos = getCandlePosition(i, data.count);
          return (
            <button
              key={i}
              class={`candle-btn ${tapped === i ? 'tapped' : ''} ${result !== null && i === data.liar ? 'liar' : ''}`}
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
              }}
              onClick={() => handleTap(i)}
              disabled={phase === 'watch' || tapped !== null}
            >
              {/* Brass candle holder */}
              <svg width="36" height="72" viewBox="0 0 36 72" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id={`brass-grad-${i}`} x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="var(--brass-hi)" />
                    <stop offset="100%" stop-color="var(--brass)" />
                  </linearGradient>
                </defs>
                {/* Holder body */}
                <rect x="9" y="20" width="18" height="48" fill={`url(#brass-grad-${i})`} stroke="#8b6f3a" stroke-width="1" />
                {/* Base */}
                <ellipse cx="18" cy="68" rx="15" ry="3" fill="var(--brass)" stroke="#8b6f3a" stroke-width="1" />
                {/* Top rim */}
                <ellipse cx="18" cy="20" rx="10" ry="2" fill="var(--brass-hi)" stroke="#8b6f3a" stroke-width="1" />
              </svg>
              
              {/* Flame (always lit until tap result) */}
              {candleStates[i] && (
                <div class="candle-flame">
                  <svg width="20" height="28" viewBox="0 0 20 28" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <radialGradient id={`flame-grad-${i}`}>
                        <stop offset="0%" stop-color="var(--candle)" stop-opacity="1" />
                        <stop offset="70%" stop-color="var(--candle)" stop-opacity="0.6" />
                        <stop offset="100%" stop-color="transparent" />
                      </radialGradient>
                    </defs>
                    <ellipse cx="10" cy="16" rx="8" ry="12" fill={`url(#flame-grad-${i})`} />
                  </svg>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * WispsPlay: tap pale wisps, avoid red (R42.1, Task 20).
 * Design: Pale and red wisps drift across screen, tap pale only.
 */
function WispsPlay({ data, night, onDone, onProgress }: { data: WispsData; night: number; onDone: (won: boolean, nearMiss?: string) => void; onProgress: (s: string) => void }) {
  const { t } = useI18n();
  const [paleTapped, setPaleTapped] = useState(0);
  const [redTapped, setRedTapped] = useState(0);
  const [wisps, setWisps] = useState<Array<{ 
    id: number; 
    isPale: boolean; 
    x: number; 
    y: number; 
    vx: number;
    vy: number;
    tapped: boolean;
  }>>([]);
  const frameRef = useRef<number>(0);
  const spawnedRef = useRef(0);
  const nextSpawnRef = useRef(Date.now() + 400 + Math.random() * 400);
  const paleTappedRef = useRef(0);
  const redTappedRef = useRef(0);
  const finishedRef = useRef(false);
  
  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const calm = settings.calm;
  
  // Keep refs in sync
  useEffect(() => {
    paleTappedRef.current = paleTapped;
  }, [paleTapped]);

  useEffect(() => {
    redTappedRef.current = redTapped;
  }, [redTapped]);

  // 8s timeout
  useEffect(() => {
    if (finishedRef.current) return;

    const timer = window.setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const currentPale = paleTappedRef.current;
      const currentRed = redTappedRef.current;
      const won = currentPale >= data.pale && currentRed === 0;
      const nearMiss = currentPale >= data.pale - 1 || currentRed > 0 
        ? t.ritualNearMissWisps(currentPale, data.pale, currentRed) 
        : undefined;
      onDone(won, nearMiss);
    }, 8000);

    return () => clearTimeout(timer);
  }, [data.pale, t]);
  
  useEffect(() => {
    // Spawn and move wisps
    const update = () => {
      const now = Date.now();
      
      // Spawn new wisps
      if (spawnedRef.current < data.pale + data.red && now >= nextSpawnRef.current) {
        const isPale = spawnedRef.current < data.pale;
        const edge = Math.floor(Math.random() * 4); // 0=top, 1=right, 2=bottom, 3=left
        let x, y, vx, vy;
        
        if (edge === 0) { // top
          x = Math.random() * 100;
          y = -5;
          vx = (Math.random() - 0.5) * 0.5;
          vy = 0.6 + Math.random() * 0.4; // downward
        } else if (edge === 1) { // right
          x = 105;
          y = Math.random() * 100;
          vx = -(0.6 + Math.random() * 0.4); // leftward
          vy = (Math.random() - 0.5) * 0.5;
        } else if (edge === 2) { // bottom
          x = Math.random() * 100;
          y = 105;
          vx = (Math.random() - 0.5) * 0.5;
          vy = -(0.6 + Math.random() * 0.4); // upward
        } else { // left
          x = -5;
          y = Math.random() * 100;
          vx = 0.6 + Math.random() * 0.4; // rightward
          vy = (Math.random() - 0.5) * 0.5;
        }
        
        setWisps((prev) => [
          ...prev,
          {
            id: spawnedRef.current++,
            isPale,
            x,
            y,
            vx: calm ? 0 : vx,
            vy: calm ? 0 : vy,
            tapped: false,
          },
        ]);
        
        nextSpawnRef.current = now + 400 + Math.random() * 400; // 400-800 ms between spawns
      }
      
      // Move wisps
      if (!calm) {
        setWisps((prev) =>
          prev
            .map((w) => ({
              ...w,
              x: w.x + w.vx,
              y: w.y + w.vy,
            }))
            .filter((w) => {
              // Remove if off-screen
              return w.x >= -10 && w.x <= 110 && w.y >= -10 && w.y <= 110;
            })
        );
      }
      
      if (!finishedRef.current) {
        frameRef.current = requestAnimationFrame(update);
      }
    };
    
    frameRef.current = requestAnimationFrame(update);
    
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [data.pale, data.red, calm]);
  
  useEffect(() => {
    onProgress(`${paleTapped} / ${data.pale}`);
  }, [paleTapped, data.pale, onProgress]);
  
  const handleTap = (id: number, isPale: boolean) => {
    if (finishedRef.current) return;

    setWisps((prev) => prev.map((w) => (w.id === id ? { ...w, tapped: true } : w)));
    
    if (isPale) {
      setPaleTapped((prev) => {
        const next = prev + 1;
        // Check win condition
        if (next >= data.pale && redTappedRef.current === 0 && !finishedRef.current) {
          finishedRef.current = true;
          if (frameRef.current) cancelAnimationFrame(frameRef.current);
          vibrate([200]);
          onDone(true);
        }
        return next;
      });
      tick();
      vibrate([20]);
    } else {
      setRedTapped((prev) => prev + 1);
      finishedRef.current = true;
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      vibrate([100]);
      // Instant fail
      const nearMiss = t.ritualNearMissWisps(paleTappedRef.current, data.pale, 1);
      onDone(false, nearMiss);
    }
  };
  
  return (
    <div class="wisps-play">
      {wisps.map((w) =>
        w.tapped ? null : (
          <button
            key={w.id}
            class={`wisp ${w.isPale ? 'pale' : 'red'}`}
            style={{
              left: `${w.x}%`,
              top: `${w.y}%`,
              position: 'absolute',
              transform: 'translate(-50%, -50%)',
            }}
            onClick={() => handleTap(w.id, w.isPale)}
          >
            {/* Wisp circle with glow */}
            <svg width="32" height="32" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <radialGradient id={`wisp-grad-${w.id}`}>
                  <stop offset="0%" stop-color={w.isPale ? 'var(--spirit)' : 'var(--blood)'} stop-opacity="1" />
                  <stop offset="70%" stop-color={w.isPale ? 'var(--spirit)' : 'var(--blood)'} stop-opacity="0.6" />
                  <stop offset="100%" stop-color="transparent" />
                </radialGradient>
              </defs>
              <circle cx="16" cy="16" r="14" fill={`url(#wisp-grad-${w.id})`} />
              <circle cx="16" cy="16" r="10" fill={w.isPale ? 'var(--spirit)' : 'var(--blood)'} opacity="0.8" />
            </svg>
          </button>
        )
      )}
    </div>
  );
}

/**
 * RiddlePlay: solve the Ghost's arithmetic riddle (R44.3.1, G5).
 * Design: question text at top, 4 brass answer plates in 2×2 grid, 15 s timeout.
 */
function RiddlePlay({ data, onDone, onProgress }: { 
  data: RiddleData; 
  onDone: (won: boolean, nearMiss?: string, extraData?: RitualResultData) => void; 
  onProgress: (s: string) => void 
}) {
  const { t } = useI18n();
  const [tapped, setTapped] = useState<number | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    onProgress(t.ritualRiddleRule);
  }, [onProgress, t]);

  // 15 s timeout
  useEffect(() => {
    if (finishedRef.current) return;

    const timer = window.setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const won = false;
      const correctAnswer = data.choices[data.answer]!;
      // G4: typed extraData with kind
      onDone(won, undefined, { kind: 'riddle', input: -1, answer: correctAnswer });
    }, 15000);

    return () => clearTimeout(timer);
  }, [data]);

  const handleTap = (choiceIdx: number) => {
    if (tapped !== null || finishedRef.current) return;

    finishedRef.current = true;
    setTapped(choiceIdx);

    const won = choiceIdx === data.answer;
    const tappedValue = data.choices[choiceIdx]!;
    const correctAnswer = data.choices[data.answer]!;

    // Visual feedback
    if (won) {
      vibrate([200]);
    } else {
      vibrate([100]);
    }

    setTimeout(() => {
      // G4: typed extraData with kind
      onDone(won, undefined, { kind: 'riddle', input: tappedValue, answer: correctAnswer });
    }, 800);
  };

  return (
    <div class="riddle-play">
      <div class="riddle-question">{data.question}</div>
      
      <div class="answer-grid">
        {data.choices.map((choice, idx) => (
          <button
            key={idx}
            class={`answer-plate ${tapped === idx ? (idx === data.answer ? 'correct' : 'wrong') : ''}`}
            onClick={() => handleTap(idx)}
            disabled={tapped !== null}
          >
            {choice}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * SequencePlay: find the next item in a pattern (R44.3.2, G5).
 * Design: sequence items at top, 4 brass answer plates in 2×2 grid, 15 s timeout.
 */
function SequencePlay({ data, onDone, onProgress }: { 
  data: SequenceData; 
  onDone: (won: boolean, nearMiss?: string, extraData?: RitualResultData) => void; 
  onProgress: (s: string) => void 
}) {
  const { t } = useI18n();
  const [tapped, setTapped] = useState<number | string | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    onProgress(t.ritualSequenceRule);
  }, [onProgress, t]);

  // 15 s timeout
  useEffect(() => {
    if (finishedRef.current) return;

    const timer = window.setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const won = false;
      // G19: Pass items array for feedback
      onDone(won, undefined, { 
        kind: 'sequence',
        items: data.items,
        input: typeof data.answer === 'number' ? -1 : '?', 
        answer: data.answer 
      });
    }, 15000);

    return () => clearTimeout(timer);
  }, [data]);

  const handleTap = (choice: number | string) => {
    if (tapped !== null || finishedRef.current) return;

    finishedRef.current = true;
    setTapped(choice);

    const won = choice === data.answer;

    // Visual feedback
    if (won) {
      vibrate([200]);
    } else {
      vibrate([100]);
    }

    setTimeout(() => {
      // G19: Pass items array for feedback
      onDone(won, undefined, { kind: 'sequence', items: data.items, input: choice, answer: data.answer });
    }, 800);
  };

  return (
    <div class="sequence-play">
      <div class="sequence-items">
        {data.items.map((item, idx) => (
          <span key={idx}>
            {item}
            {idx < data.items.length - 1 && <span class="sequence-dot"> • </span>}
          </span>
        ))}
      </div>
      
      <div class="answer-grid">
        {data.choices.map((choice, idx) => (
          <button
            key={idx}
            class={`answer-plate ${tapped === choice ? (choice === data.answer ? 'correct' : 'wrong') : ''}`}
            onClick={() => handleTap(choice)}
            disabled={tapped !== null}
          >
            {choice}
          </button>
        ))}
      </div>
    </div>
  );
}
