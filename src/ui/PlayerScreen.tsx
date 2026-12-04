/**
 * PlayerScreen component (FR5, R21, R22–R25, R27, R35, R36)
 * The player's view: joining phase and night mode.
 */

import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { PlayerController } from '../app/multiplayer.js';
import type { PlayerControllerEvents } from '../app/multiplayer.js';
import type { Role, HushClue } from '../game/types.js';
import type { ChallengeData, ChallengeType } from '../game/challenges.js';
import { generateRitual, pickRitual } from '../game/challenges.js';
import { seededRNG } from '../game/rng.js';
import { initAudio, playSamples, vibrate, getAudioCtx } from './sound.js';
import { resumeAudio } from '../audio/index.js';
import { startMic } from '../audio/index.js';
import type { MicError } from '../audio/index.js';
import { HushOverlay } from './HushOverlay.js';
import { HoldToSee } from './HoldToSee.js';
import { ChallengeScreen } from './ChallengeScreen.js';
import { RevealScreen } from './RevealScreen.js';
import { EndScreen } from './EndScreen.js';
import { StepBar } from './StepBar.js';
import { GhostError } from './GhostError.js';
import { loadSettings } from './settings.js';
import { setGameActive } from './game-active.js';
import { CandleIcon } from './icons.js';
import './multiplayer.css';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer' | 'ghost' | 'player';

type Mode = 'joining' | 'night' | 'end';
type Phase = 'waiting' | 'role' | 'hush' | 'challenge' | 'clue' | 'talk' | 'reveal';

interface PlayerScreenProps {
  navigate: (s: Screen) => void;
}

export function PlayerScreen({ navigate }: PlayerScreenProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>('joining');
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<Phase>('waiting');
  const [role, setRole] = useState<Role | null>(null);
  const [candle, setCandle] = useState<number | null>(null);
  const [otherPossessed, setOtherPossessed] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const [clearClues, setClearClues] = useState<HushClue[]>([]);
  const [foggyClues, setFoggyClues] = useState<HushClue[]>([]);
  const [challengeKind, setChallengeKind] = useState<ChallengeType | null>(null);
  const [challengeData, setChallengeData] = useState<ChallengeData | null>(null);
  const [showHush, setShowHush] = useState(false);
  const [showCurse, setShowCurse] = useState(false);
  const [curseUsed, setCurseUsed] = useState(false);
  const [cursedRound, setCursedRound] = useState<number | null>(null);
  const [showCursedToast, setShowCursedToast] = useState(false);
  const [revealSeat, setRevealSeat] = useState<number | null>(null);
  const [revealRole, setRevealRole] = useState<Role | null>(null);
  const [winner, setWinner] = useState<'living' | 'possessed' | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [error, setError] = useState<{ kind: string } | null>(null);
  const [challengeWon, setChallengeWon] = useState(false);
  const [joinProgress, setJoinProgress] = useState<{ pass: number; total: number } | null>(null);
  const [needsAudioWake, setNeedsAudioWake] = useState(false);

  const controllerRef = useRef<PlayerController | null>(null);
  const lastTwoRef = useRef<ChallengeType[]>([]);

  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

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

      // Audio initialized successfully; show join progress view
      setLoading(false);

      // Create controller
      const controller = new PlayerController({
        listen: async (onSamples) => {
          const ctx = getAudioCtx();
          if (!ctx) {
            const err = new Error('Audio context not initialized') as MicError;
            err.code = 'unknown';
            throw err;
          }
          const capture = await startMic(ctx, onSamples);
          return () => capture.stop();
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
      controller.on('joined', () => {
        setPhase('waiting');
        setLoading(false);
      });

      controller.on('join-progress', (e) => {
        setJoinProgress({ pass: e.pass, total: e.total });
      });

      controller.on('role', (e) => {
        setRole(e.role);
        setCandle(e.candle);
        setOtherPossessed(e.otherPossessed ?? null);
        setMode('night');
        setPhase('role');
        vibrate(200);
      });

      controller.on('hush', (e) => {
        setRound(e.round);
        setShowHush(true);
        setShowCurse(e.next === 'clue' && controller.canCurse());

        // Hide hush after 3s
        setTimeout(() => {
          setShowHush(false);
          setShowCurse(false);
        }, 3000);
      });

      controller.on('clue', (e) => {
        setRound(e.round);
        setClearClues(e.clear);
        setFoggyClues(e.foggy);

        // Generate challenge using pickRitual with lastTwoRef
        const rng = seededRNG(Date.now() + e.round);
        const kind = pickRitual(1, lastTwoRef.current, rng);
        
        // Update lastTwoRef: push new kind, keep only last 2
        lastTwoRef.current.push(kind);
        if (lastTwoRef.current.length > 2) {
          lastTwoRef.current.shift();
        }
        
        const data = generateRitual(kind, 1, rng);

        setChallengeKind(kind);
        setChallengeData(data);
        setPhase('challenge');
      });

      controller.on('cursed', (e) => {
        setCursedRound(e.round);
        setShowCursedToast(true);
        vibrate(200);

        // Auto-hide toast after 3s
        setTimeout(() => {
          setShowCursedToast(false);
        }, 3000);
      });

      controller.on('reveal', (e) => {
        setRevealSeat(e.candle);
        setRevealRole(e.role);
        setPhase('reveal');
      });

      controller.on('end', (e) => {
        setWinner(e.winner);
        setRoles(Array.from(e.roles));
        setMode('end');
      });

      controller.on('error', (e) => {
        setError({ kind: e.kind });
      });

      // Start the player
      await controller.start();
      setLoading(false);
    };

    run();

    return () => {
      if (controllerRef.current) {
        controllerRef.current.dispose();
      }
    };
  }, []);

  const handleCurse = () => {
    if (controllerRef.current) {
      controllerRef.current.playCurse();
      setCurseUsed(true);
      setShowCurse(false);
      vibrate([100, 50, 100]);
    }
  };

  const handleChallengeResult = (won: boolean) => {
    setChallengeWon(won);
    if (controllerRef.current) {
      controllerRef.current.submitChallenge(won);
    }
    setPhase('clue');
  };

  const handleClueAck = () => {
    setPhase('talk');
  };

  const handleRevealDone = () => {
    setPhase('talk');
  };

  const handleStop = () => {
    navigate('friends');
  };

  const handlePlayAgain = () => {
    window.location.reload();
  };

  if (loading) {
    return (
      <div class="loading-screen">
        <div class="loading-content">
          <div class="loading-ghost-line">{t.loadingGhostLine}</div>
          <div class={`loading-candle ${settings.calm ? '' : 'pulse'}`}>{h(CandleIcon, { size: 24 })}</div>
          <div class="loading-subline">{t.loadingGhostSubline}</div>
        </div>
      </div>
    );
  }

  if (error) {
    if (error.kind === 'no-roles') {
      return (
        <GhostError
          line={t.didntHearYou}
          explanation={t.didntHearYouHint}
          buttonLabel={t.tryAgain}
          onAction={() => window.location.reload()}
        />
      );
    }
    if (error.kind === 'mic-blocked' || error.kind === 'mic-busy') {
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

  if (mode === 'end' && winner && roles.length > 0 && role && candle !== null) {
    const names = Array.from({ length: roles.length }, (_, i) => t.playerN(i + 1));
    return (
      <EndScreen
        winner={winner}
        myRole={role}
        stats={{ won: false, challengesWon: 0, votesCorrect: 0 }}
        roles={roles}
        names={names}
      />
    );
  }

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

  return (
    <>
      {mode === 'joining' && (
        <div class="player-joining">
          <div class="waiting-content">
            {joinProgress ? (
              <>
                <h2 class="ghost-line">{t.callingGhost}</h2>
                <div class="join-progress">
                  {Array.from({ length: joinProgress.total }, (_, i) => (
                    <div key={i} class={`progress-dot ${i < joinProgress.pass ? 'done' : ''}`} />
                  ))}
                </div>
                <div class="join-hint">{t.holdNearGhost}</div>
              </>
            ) : phase === 'waiting' ? (
              <>
                <h2 class="ghost-line">{t.joined}</h2>
                <div class={`waiting-candle ${settings.calm ? '' : 'pulse'}`}>{h(CandleIcon, { size: 24 })}</div>
                <div class="join-hint">{t.yourCandleLit}</div>
              </>
            ) : (
              <>
                <h2 class="ghost-line">{t.waitingForGhost}</h2>
                <div class={`waiting-candle ${settings.calm ? '' : 'pulse'}`}>{h(CandleIcon, { size: 24 })}</div>
              </>
            )}
          </div>
        </div>
      )}

      {mode === 'night' && (
        <>
          {phase !== 'role' && phase !== 'hush' && phase !== 'challenge' && phase !== 'clue' && phase !== 'reveal' && (
            <div class="player-night">
              <StepBar active={phase === 'talk' ? 'talk' : 'clue'} />
            </div>
          )}

          {showHush && (
            <HushOverlay
              onVoice={async () => {
                // Voice playback handled by controller
              }}
              possessed={role === 'Possessed'}
              curseUsed={curseUsed}
              calm={settings.calm}
              onCurse={showCurse ? handleCurse : undefined}
            />
          )}

          {phase === 'role' && role && (
            <HoldToSee
              kind="role"
              data={{ role }}
              names={[]}
              onDone={() => setPhase('talk')}
            />
          )}

          {phase === 'challenge' && challengeKind && challengeData && (
            <ChallengeScreen
              kind={challengeKind}
              data={challengeData}
              night={1}
              onResult={handleChallengeResult}
            />
          )}

          {phase === 'clue' && (
            <HoldToSee
              kind="clue"
              data={{
                clues: challengeWon ? clearClues : foggyClues,
                cursed: cursedRound === round && clearClues.length === 0 && foggyClues.length === 0,
              }}
              names={[]}
              onDone={handleClueAck}
            />
          )}

          {phase === 'reveal' && revealSeat !== null && revealRole && (
            <RevealScreen
              seat={revealSeat}
              name={t.playerN(revealSeat + 1)}
              role={revealRole}
              calm={settings.calm}
              table={{} as any} // No table in player view
              onDone={handleRevealDone}
            />
          )}

          {showCursedToast && (
            <div class="cursed-toast" onClick={() => setShowCursedToast(false)}>
              {t.cursedNotification}
            </div>
          )}
        </>
      )}
    </>
  );
}
