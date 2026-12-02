/**
 * GhostScreen component (FR4, R20, R22–R25, R30, R33)
 * The Ghost's view: joining phase and night mode.
 */

import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { GhostController } from '../app/multiplayer.js';
import type { GhostControllerEvents } from '../app/multiplayer.js';
import type { Role, Event } from '../game/types.js';
import { seededRNG } from '../game/rng.js';
import { initAudio, playSamples, getAudioCtx } from './sound.js';
import { resumeAudio } from '../audio/index.js';
import { startMic } from '../audio/index.js';
import type { MicError } from '../audio/index.js';
import { createTable } from './table/scene.js';
import type { TableController } from './table/types.js';
import { StepBar } from './StepBar.js';
import { EndScreen } from './EndScreen.js';
import { GhostError } from './GhostError.js';
import { loadSettings } from './settings.js';
import { setGameActive } from './game-active.js';
import { CandleIcon } from './icons.js';
import './multiplayer.css';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer' | 'ghost' | 'player';

type Mode = 'joining' | 'night' | 'end';
type Phase = 'roles' | 'round-start' | 'clue' | 'talk' | 'awaiting-banish' | 'reveal';

interface GhostScreenProps {
  navigate: (s: Screen) => void;
}

export function GhostScreen({ navigate }: GhostScreenProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>('joining');
  const [loading, setLoading] = useState(true);
  const [candles, setCandles] = useState<Array<{ candle: number; fingerprint: string }>>([]);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<Phase>('roles');
  const [currentEvent, setCurrentEvent] = useState<Event | null>(null);
  const [talkRemaining, setTalkRemaining] = useState(0);
  const [talkDuration, setTalkDuration] = useState(0);
  const [aliveCandles, setAliveCandles] = useState<number[]>([]);
  const [winner, setWinner] = useState<'living' | 'possessed' | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [isDawn, setIsDawn] = useState(false);
  const [error, setError] = useState<{ kind: string } | null>(null);
  const [banished, setBanished] = useState<Set<number>>(new Set());
  const [needsAudioWake, setNeedsAudioWake] = useState(false);

  const controllerRef = useRef<GhostController | null>(null);
  const tableRef = useRef<TableController | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const talkTimerRef = useRef<HTMLDivElement>(null);
  const micLevelRef = useRef<number>(0);
  const levelUpdateTimerRef = useRef<number | null>(null);

  // Store live values for handlers
  const liveRef = useRef({ aliveCandles, banished });
  useEffect(() => {
    liveRef.current = { aliveCandles, banished };
  }, [aliveCandles, banished]);

  // Set game active flag on mount (FR7.6)
  useEffect(() => {
    setGameActive(true);
    return () => {
      setGameActive(false);
    };
  }, []);

  // Check if audio context is suspended after 1500ms (audio start reliability fix)
  useEffect(() => {
    const timer = setTimeout(() => {
      const ctx = getAudioCtx();
      if (ctx && ctx.state === 'suspended') {
        setNeedsAudioWake(true);
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  const handleAudioWake = () => {
    // Resume audio synchronously as the first thing in the click handler (audio start reliability fix)
    resumeAudio().catch(() => {
      // Keep showing button if it fails
    }).then(() => {
      const ctx = getAudioCtx();
      if (ctx && ctx.state === 'running') {
        setNeedsAudioWake(false);
      }
    });
  };

  // Initialize
  useEffect(() => {
    const run = async () => {
      try {
        await initAudio();
      } catch (err) {
        setError({ kind: 'no-web-audio' });
        setLoading(false);
        return;
      }

      const settings = loadSettings(
        (k) => localStorage.getItem(k),
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );

      // Create table
      if (rootRef.current) {
        const table = createTable({
          root: rootRef.current,
          players: 8,
          you: -1, // Ghost has no seat
          calm: () => settings.calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          level: () => 1,
          onModeChange: (evt) => {
            if (evt.type === 'webgl-failed') {
              // Continue without 3D
            }
          },
          onTagTap: (seat) => {
            const live = liveRef.current;
            if (controllerRef.current && mode === 'night' && phase === 'awaiting-banish') {
              if (!live.banished.has(seat) && live.aliveCandles.includes(seat)) {
                controllerRef.current.banish(seat);
              }
            }
          },
        });
        tableRef.current = table;
      }

      // Create controller
      const controller = new GhostController({
        listen: async (onSamples) => {
          const ctx = getAudioCtx();
          if (!ctx) {
            const err = new Error('Audio context not initialized') as MicError;
            err.code = 'unknown';
            throw err;
          }
          const capture = await startMic(ctx, (samples) => {
            // Compute RMS for level bar
            let sum = 0;
            for (let i = 0; i < samples.length; i++) {
              const s = samples[i]!;
              sum += s * s;
            }
            const rms = Math.sqrt(sum / samples.length);
            micLevelRef.current = rms;
            
            // Pass samples to controller
            onSamples(samples);
          });
          
          // Start level update loop (100 ms interval)
          levelUpdateTimerRef.current = window.setInterval(() => {
            const bar = document.getElementById('mic-level-bar');
            if (bar) {
              const level = micLevelRef.current;
              // Scale RMS (typically 0–0.3) to 0–100% width
              const percent = Math.min(100, level * 300);
              bar.style.width = `${percent}%`;
            }
          }, 100);
          
          return () => {
            capture.stop();
            if (levelUpdateTimerRef.current !== null) {
              clearInterval(levelUpdateTimerRef.current);
              levelUpdateTimerRef.current = null;
            }
          };
        },
        play: async (samples) => {
          await playSamples(samples);
        },
        wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
        rng: seededRNG(Date.now()),
        sampleRate: 48000,
      });

      controllerRef.current = controller;

      // Subscribe to events
      controller.on('join', (e) => {
        setCandles((prev) => [...prev, { candle: e.candle, fingerprint: e.fingerprint }]);
        tableRef.current?.candle(e.candle, true);
        tableRef.current?.figure(e.candle, 'idle');
      });

      controller.on('roles-sent', () => {
        setPhase('roles');
      });

      controller.on('round-start', (e) => {
        setRound(e.round);
        setCurrentEvent(e.event);
        setPhase('round-start');
      });

      controller.on('clue-sent', () => {
        setPhase('clue');
      });

      controller.on('talk-start', (e) => {
        setPhase('talk');
        setTalkDuration(e.duration);
        setTalkRemaining(e.duration);

        // Start countdown
        if (talkTimerRef.current) {
          talkTimerRef.current.style.setProperty('--talk-ms', `${e.duration}ms`);
          talkTimerRef.current.classList.add('running');
        }

        // Update remaining time every second
        const interval = setInterval(() => {
          setTalkRemaining((prev) => {
            const next = prev - 1000;
            if (next <= 0) {
              clearInterval(interval);
              return 0;
            }
            return next;
          });
        }, 1000);
      });

      controller.on('awaiting-banish', (e) => {
        setPhase('awaiting-banish');
        setAliveCandles(e.alive);
        tableRef.current?.clearArrows();
      });

      controller.on('reveal-sent', (e) => {
        setPhase('reveal');
        setBanished((prev) => new Set(prev).add(e.candle));
        tableRef.current?.figure(e.candle, e.role === 'Possessed' ? 'possessed' : 'gone');
        tableRef.current?.candle(e.candle, false);
      });

      controller.on('end', (e) => {
        setWinner(e.winner);
        setRoles(Array.from(e.roles));
        setIsDawn(e.isDawn);
        setMode('end');
      });

      controller.on('error', (e) => {
        setError({ kind: e.kind });
      });

      // Start listening for joins
      await controller.start();
      setLoading(false);
    };

    run();

    return () => {
      if (levelUpdateTimerRef.current !== null) {
        clearInterval(levelUpdateTimerRef.current);
      }
      if (controllerRef.current) {
        controllerRef.current.dispose();
      }
      if (tableRef.current) {
        tableRef.current.dispose();
      }
    };
  }, []);

  const handleBegin = async () => {
    if (controllerRef.current && candles.length >= 4 && candles.length <= 8) {
      setMode('night');
      await controllerRef.current.begin();
    }
  };

  const handleStop = () => {
    navigate('friends');
  };

  const handlePlayAgain = () => {
    window.location.reload();
  };

  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  if (loading) {
    return (
      <div class="loading-screen">
        <div class="loading-content">
          <div class="loading-ghost-line">{t.loadingGhostLine}</div>
          <div class={`loading-candle ${settings.calm ? '' : 'pulse'}`}>{h(CandleIcon, { size: 24 })}</div>
          <div class="loading-subline">{t.loadingGhostSubline}</div>
          {needsAudioWake && (
            <button class="btn wake-btn" onClick={handleAudioWake}>
              {t.tapToWakeGhost}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (error) {
    if (error.kind === 'mic-blocked') {
      return (
        <GhostError
          line={t.errorMicBlocked.line}
          explanation={t.errorMicBlocked.explanation}
          buttonLabel={t.errorMicBlocked.button}
          onAction={handleStop}
        />
      );
    }
    if (error.kind === 'mic-busy') {
      return (
        <GhostError
          line={t.errorMicBlocked.line}
          explanation={t.errorMicBlocked.explanation}
          buttonLabel={t.errorMicBlocked.button}
          onAction={handleStop}
        />
      );
    }
    if (error.kind === 'no-web-audio') {
      return (
        <GhostError
          line={t.errorNoWebAudio.line}
          explanation={t.errorNoWebAudio.explanation}
          buttonLabel={t.back}
          onAction={handleStop}
        />
      );
    }
  }

  if (mode === 'end' && winner && roles.length > 0) {
    const names = Array.from({ length: roles.length }, (_, i) => t.playerN(i + 1));
    return (
      <EndScreen
        winner={winner}
        myRole="Living"
        stats={{ won: false, challengesWon: 0, votesCorrect: 0 }}
        roles={roles}
        names={names}
      />
    );
  }

  return (
    <>
      <div class="table-container" ref={rootRef} />

      {mode === 'joining' && (
        <div class="ghost-joining">
          <div class="ghost-status">
            <h2 class="ghost-line">{t.oneAtATime}</h2>
            
            <div class="candle-circle">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} class={`candle-slot ${candles.some(c => c.candle === i) ? 'lit' : ''}`}>
                  {h(CandleIcon, { size: 20 })}
                </div>
              ))}
            </div>
            
            <div class="mic-level-container">
              <div class="mic-level-label">{t.listening}</div>
              <div class={`mic-level-track ${settings.calm ? '' : 'glow'}`}>
                <div id="mic-level-bar" class="mic-level-bar" />
              </div>
            </div>

            <div class="player-count">
              {candles.length < 4 ? (
                <>{candles.length} {t.phonesJoined} · {t.atLeast4ToBegin}</>
              ) : (
                <>{candles.length} {t.phonesJoined}</>
              )}
            </div>

            <div class="player-list">
              {candles.map((c) => (
                <div key={c.candle} class="player-item">
                  <span class="candle-num">{h(CandleIcon, { size: 16 })} {c.candle + 1}</span>
                  <span class="fingerprint">{c.fingerprint}</span>
                </div>
              ))}
            </div>
            
            <div class="btn-row">
              <button
                class="btn begin-btn"
                onClick={handleBegin}
                disabled={candles.length < 4 || candles.length > 8}
              >
                {t.begin}
              </button>
              <button class="btn stop-btn" onClick={handleStop}>
                {t.stop}
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === 'night' && (
        <div class="ghost-night">
          <div class="top">
            <StepBar active={phase === 'talk' || phase === 'awaiting-banish' ? 'talk' : phase === 'reveal' ? 'vote' : 'clue'} />
            {currentEvent && (
              <div class="event-label">
                {currentEvent === 'blackout' && t.eventBlackout}
                {currentEvent === 'truth' && t.eventTruth}
                {currentEvent === 'double' && t.eventDouble}
                {currentEvent === 'silence' && t.eventSilence}
              </div>
            )}
          </div>

          {phase === 'talk' && (
            <div class="talk-timer" ref={talkTimerRef}>
              {Math.ceil(talkRemaining / 1000)}
            </div>
          )}

          {phase === 'awaiting-banish' && (
            <div class="banish-prompt">
              <div class="ghost-line">{t.tapCandleVotedOut}</div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
