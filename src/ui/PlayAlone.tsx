/**
 * PlayAlone screen (FR4.1–FR4.3, FR4.10–FR4.11, FR4.19–FR4.20, Tasks 11, 12, 23, 24)
 * Main game screen: 3D table, controller, all phases from role reveal to end.
 */

import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import type { Strings } from './i18n/en.js';
import { PlayAloneController } from '../app/play-alone.js';
import type { PlayAloneEvents } from '../app/play-alone.js';
import { seededRNG } from '../game/rng.js';
import type { Role, HushClue, ChallengeType, Event, RNG } from '../game/types.js';
import type { ChallengeData } from '../game/challenges.js';
import type { Line } from '../game/bots.js';
import { createTable } from './table/scene.js';
import type { TableController, ModeChangeEvent } from './table/types.js';
import { StepBar } from './StepBar.js';
import { StatusLine, showStatus } from './StatusLine.js';
import { CluePanel } from './CluePanel.js';
import { Chat, addChat } from './Chat.js';
import { Actions } from './Actions.js';
import { HoldToSee } from './HoldToSee.js';
import { ChallengeScreen } from './ChallengeScreen.js';
import { HushOverlay } from './HushOverlay.js';
import { RevealScreen } from './RevealScreen.js';
import { VoteTallyScreen } from './VoteTallyScreen.js';
import { EndScreen } from './EndScreen.js';
import { GhostError } from './GhostError.js';
import { initAudio, playSamples, vibrate, getAudioCtx } from './sound.js';
import { resumeAudio } from '../audio/index.js';
import { loadSettings } from './settings.js';
import { clueText } from './clue-text.js';
import { setGameActive } from './game-active.js';
import { CandleIcon } from './icons.js';
import './play-alone.css';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer';

type Phase = 'join' | 'role' | 'event' | 'challenge' | 'hush' | 'clue' | 'talk' | 'vote' | 'reveal' | 'end' | 'wait';

type ToastMessage = { id: number; line: string; explanation: string };

interface PlayAloneProps {
  navigate: (s: Screen) => void;
}

// Bug 1 fix: Safe get/set for night counter in sessionStorage (survives remount)
function getNightNumber(): number {
  try {
    const stored = sessionStorage.getItem('hush.night');
    return stored ? parseInt(stored, 10) || 1 : 1;
  } catch {
    return 1;
  }
}

function setNightNumber(n: number): void {
  try {
    sessionStorage.setItem('hush.night', String(n));
  } catch {
    // sessionStorage unavailable, ignore
  }
}

function resetNightNumber(): void {
  try {
    sessionStorage.removeItem('hush.night');
  } catch {
    // sessionStorage unavailable, ignore
  }
}

export function PlayAlone({ navigate }: PlayAloneProps) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>('join');
  const [loading, setLoading] = useState(true);
  const [myRole, setMyRole] = useState<Role | null>(null);
  const [names, setNames] = useState<string[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [currentEvent, setCurrentEvent] = useState<Event | null>(null);
  const [challengeKind, setChallengeKind] = useState<ChallengeType | null>(null);
  const [challengeData, setChallengeData] = useState<ChallengeData | null>(null);
  const [night, setNight] = useState(1); // R42.6: track night number for difficulty
  const roundRef = useRef(0); // Bug 2 fix: round number in a ref so clue-ready handler sees latest value
  const [clues, setClues] = useState<HushClue[]>([]);
  const [cursed, setCursed] = useState(false);
  const [clueReason, setClueReason] = useState<'blackout' | 'lost' | null>(null); // Bug 2 fix
  const [won, setWon] = useState(false);
  const [currentClue, setCurrentClue] = useState<HushClue | null>(null);
  const [clueJournal, setClueJournal] = useState<Array<{ round: number; clue: HushClue | null; cursed: boolean }>>([]);
  const [talkDuration, setTalkDuration] = useState(0);
  const [talkElapsed, setTalkElapsed] = useState(0);
  const [revealSeat, setRevealSeat] = useState<number | null>(null);
  const [revealRole, setRevealRole] = useState<Role | null>(null);
  const [winner, setWinner] = useState<'living' | 'possessed' | null>(null);
  const [gameResult, setGameResult] = useState<{ won: boolean; challengesWon: number; votesCorrect: number } | null>(null);
  const [picking, setPicking] = useState<'accuse' | 'defend' | 'fake' | 'vote' | null>(null);
  const [hushActive, setHushActive] = useState(false);
  const [hushCanCurse, setHushCanCurse] = useState(false);
  const [banished, setBanished] = useState<Set<number>>(new Set());
  const [cursedUsed, setCursedUsed] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [toastIdCounter, setToastIdCounter] = useState(0);
  const [sealedBoxes, setSealedBoxes] = useState<Array<{ seat: number; name: string; hex: string }>>([]);
  const [boxOpened, setBoxOpened] = useState(false);
  const [roundClues, setRoundClues] = useState<Array<{ round: number; seat: number; clues: HushClue[]; blackout: boolean; cursed: boolean }>>([]);
  const [totalFrames, setTotalFrames] = useState(0); // Task 32-33 fix 1
  const [frameStatus, setFrameStatus] = useState<boolean[]>([]); // Task 32-33 fix 1
  const [messageComplete, setMessageComplete] = useState(false); // Task 32-33 fix 1
  const [needsAudioWake, setNeedsAudioWake] = useState(false);
  const [voteTimeRemaining, setVoteTimeRemaining] = useState(20); // Vote countdown
  const [greeting, setGreeting] = useState<string>(''); // Task 12, 23: Store greeting from controller
  const [votes, setVotes] = useState<Map<number, number> | null>(null); // Task 15: votes for near-miss
  const [myVote, setMyVote] = useState<number | null>(null); // Task 15: my vote for near-miss
  const [voteTally, setVoteTally] = useState<{ votes: Array<{ from: number; to: number }>; chosen: number; tied: number[] } | null>(null); // R43: vote tally list with chosen and tied
  const voteTimerRef = useRef<number | null>(null);

  const controllerRef = useRef<PlayAloneController | null>(null);
  const tableRef = useRef<TableController | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const talkTimerRef = useRef<HTMLDivElement>(null);
  
  // Fix bug 2: Store live values in a ref so handlers see current state
  const liveRef = useRef({ picking, phase, names, myRole, banished, cursedUsed });
  useEffect(() => {
    liveRef.current = { picking, phase, names, myRole, banished, cursedUsed };
  }, [picking, phase, names, myRole, banished, cursedUsed]);

  // Task 33 fix 3: Hide seat tags during full-screen overlays
  useEffect(() => {
    const shouldHide = 
      phase === 'role' || 
      phase === 'clue' || 
      phase === 'challenge' || 
      hushActive || 
      phase === 'reveal' || 
      phase === 'end';

    if (shouldHide) {
      tableRef.current?.hideTags();
    } else {
      tableRef.current?.showTags();
    }
  }, [phase, hushActive]);

  // Apply tappable/dimmed classes to tags during vote phase
  useEffect(() => {
    if (phase === 'vote' && picking === 'vote') {
      // Tappable: alive, not you, not banished
      // Dimmed: you or banished
      for (let i = 0; i < 5; i++) {
        const btn = document.querySelector(`.tags button:nth-child(${i + 1})`) as HTMLButtonElement | null;
        if (!btn) continue;

        btn.classList.remove('tappable', 'dimmed');

        if (i === 0 || banished.has(i)) {
          btn.classList.add('dimmed');
        } else {
          btn.classList.add('tappable');
        }
      }
    } else {
      // Clear classes when not voting
      for (let i = 0; i < 5; i++) {
        const btn = document.querySelector(`.tags button:nth-child(${i + 1})`) as HTMLButtonElement | null;
        if (!btn) continue;
        btn.classList.remove('tappable', 'dimmed');
      }
    }
  }, [phase, picking, banished]);

  // Apply tappable/dimmed classes to tags during vote phase
  useEffect(() => {
    if (phase === 'vote' && picking === 'vote') {
      // Tappable: alive, not you, not banished
      // Dimmed: you or banished
      for (let i = 0; i < 5; i++) {
        const btn = document.querySelector(`.tags button:nth-child(${i + 1})`) as HTMLButtonElement | null;
        if (!btn) continue;

        btn.classList.remove('tappable', 'dimmed');

        if (i === 0 || banished.has(i)) {
          btn.classList.add('dimmed');
        } else {
          btn.classList.add('tappable');
        }
      }
    } else {
      // Clear classes when not voting
      for (let i = 0; i < 5; i++) {
        const btn = document.querySelector(`.tags button:nth-child(${i + 1})`) as HTMLButtonElement | null;
        if (!btn) continue;
        btn.classList.remove('tappable', 'dimmed');
      }
    }
  }, [phase, picking, banished]);

  // onTagTap handler ref (fix bug 2)
  const onTagTapRef = useRef<((seat: number) => void) | null>(null);

  // Bot line variant tracking: RNG and last-used indices per bot
  const botRng = useRef<RNG | null>(null);
  const lastVariantIndex = useRef<Map<string, number>>(new Map());

  // Parse URL params
  const params = new URLSearchParams(window.location.search);
  const fast = params.has('fast');
  const forceRole = params.get('role') === 'possessed' ? 'possessed' : params.get('role') === 'human' ? 'human' : undefined;

  // Add toast helper (fix bug 4: non-blocking toasts)
  const addToast = (line: string, explanation: string) => {
    const id = toastIdCounter;
    setToastIdCounter((prev) => prev + 1);
    setToasts((prev) => [...prev, { id, line, explanation }]);
    
    // Auto-hide after 5s
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  };

  const removeToast = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Set game active flag on mount (FR7.6)
  useEffect(() => {
    setGameActive(true);
    return () => {
      setGameActive(false);
    };
  }, []);

  // Check if audio context is suspended (poll every 1s while loading)
  useEffect(() => {
    if (!loading) return; // Only check while loading screen is shown
    
    const checkAudio = () => {
      const ctx = getAudioCtx();
      if (ctx && ctx.state === 'suspended') {
        setNeedsAudioWake(true);
      } else if (!ctx) {
        // Context not created yet, may need wake button
        setNeedsAudioWake(true);
      } else {
        setNeedsAudioWake(false);
      }
    };
    
    // Check immediately
    checkAudio();
    
    // Then poll every 1s while loading
    const interval = setInterval(checkAudio, 1000);
    
    return () => clearInterval(interval);
  }, [loading]);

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
        // Fix bug 5: Web Audio error should show no-Web-Audio Ghost error
        addToast(t.errorNoWebAudio.line, t.errorNoWebAudio.explanation);
        return;
      }

      const settings = loadSettings(
        (k) => localStorage.getItem(k),
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
      const seed = Date.now();

      // Initialize bot line variant RNG
      botRng.current = seededRNG(seed + 1);

      // Create table
      if (rootRef.current) {
        const table = createTable({
          root: rootRef.current,
          players: 5,
          you: 0,
          calm: () => settings.calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          level: () => 1,
          onModeChange: (evt) => {
            // Fix bug 4: show non-blocking toasts for low-power and no-webgl
            if (evt.type === 'low-power') {
              addToast(t.errorLowPowerLine, t.errorLowPowerExplanation);
            } else if (evt.type === 'webgl-failed') {
              addToast(t.errorNoWebGL.line, t.errorNoWebGL.explanation);
            }
          },
          onTagTap: (seat) => {
            // Fix bug 2: call the latest handler through a ref
            if (onTagTapRef.current) {
              onTagTapRef.current(seat);
            }
          },
        });
        tableRef.current = table;
      }

      // Create controller (Bug 1 fix: pass night number from sessionStorage)
      const currentNight = getNightNumber();
      setNight(currentNight); // R42.6: sync night state
      const controller = new PlayAloneController({
        rng: seededRNG(seed),
        wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
        fast,
        forceRole,
        night: currentNight, // Bug 1 fix: pass night counter for event selection
      });

      controllerRef.current = controller;

      // Task 12: Subscribe to greeting event
      controller.on('greeting', (e) => {
        setGreeting(e.line);
        showStatus(e.line, 3000);
      });

      // Subscribe to events (fix bug 2: handlers read liveRef.current)
      controller.on('roles-assigned', (e) => {
        setLoading(false);
        setMyRole(e.myRole);
        setNames(e.names);
        setRoles(e.roles);
        tableRef.current?.setNames(e.names, [false, true, true, true, true]);
        
        // Light all candles
        for (let i = 0; i < 5; i++) {
          tableRef.current?.candle(i, true);
          tableRef.current?.figure(i, 'idle');
        }
        
        setPhase('role');
      });

      controller.on('event', (e) => {
        setCurrentEvent(e.event);
        if (e.event) {
          setPhase('event');
        }
      });

      controller.on('round-start', (e) => {
        // Fix bug 5: Clear vote arrows at start of each round
        tableRef.current?.clearArrows();
        // Bug 2 fix: Increment round number in ref for journal
        roundRef.current += 1;
      });

      controller.on('challenge-start', (e) => {
        setChallengeKind(e.kind);
        setChallengeData(e.data);
        setPhase('challenge');
      });

      // Bug 3 fix: Handle challenge-result event
      // Player already saw the result card and pressed Continue on the ritual.
      // Unmount ChallengeScreen and call acknowledge() on next tick.
      controller.on('challenge-result', (e) => {
        setPhase('wait');
        setTimeout(() => {
          controllerRef.current?.acknowledge();
        }, 0);
      });

      controller.on('hush-start', (e) => {
        const live = liveRef.current;
        setHushActive(true);
        setHushCanCurse(live.myRole === 'Possessed' && !live.cursedUsed);
        setPhase('hush');
        
        // Task 32-33 fix 1: Set totalFrames and reset frameStatus
        setTotalFrames(e.totalFrames);
        setFrameStatus(new Array(e.totalFrames).fill(undefined));
        setMessageComplete(false);
        
        // Play samples
        playSamples(e.samples).catch((err) => {
          console.error('Failed to play hush audio:', err);
        });
      });

      // Task 32-33 fix 1: Handle frame-heard events
      controller.on('frame-heard', (e) => {
        const frameIndex = e.pass * Math.floor(totalFrames / 3) + e.index;
        setFrameStatus((prev) => {
          const next = [...prev];
          next[frameIndex] = e.ok;
          return next;
        });
      });

      // Task 32-33 fix 1: Handle message-complete event
      controller.on('message-complete', () => {
        setMessageComplete(true);
      });

      // FR12.5: Handle sealed-boxes event
      controller.on('sealed-boxes', (e) => {
        setSealedBoxes(e.boxes);
        setBoxOpened(e.opened);
      });

      controller.on('hush-end', () => {
        setHushActive(false);
        setHushCanCurse(false);
      });

      controller.on('clue-ready', (e) => {
        setClues(e.clues);
        setCursed(e.cursed);
        setClueReason(e.reason); // Bug 2 fix
        setWon(e.won);
        setPhase('clue');
        
        if (e.clues.length > 0) {
          setCurrentClue(e.clues[0]!);
        }
        
        // Bug 2 fix: Append to clue journal using roundRef
        setClueJournal((prev) => [
          ...prev,
          {
            round: roundRef.current,
            clue: e.clues.length > 0 ? e.clues[0]! : null,
            cursed: e.cursed && e.clues.length === 0,
          },
        ]);
      });

      controller.on('truth', (e) => {
        const live = liveRef.current;
        // Truth event always sends 'human' or 'next-to' clue (both have .a)
        const clue = e.clue;
        if (clue.kind === 'human' || clue.kind === 'next-to' || clue.kind === 'same-side') {
          const name = live.names[clue.a] || t.playerN(clue.a + 1);
          addChat('ghost', '', t.nameIsHuman(name));
          vibrate(80);
        }
      });

      controller.on('silence', (e) => {
        showStatus(t.eventSilence, e.ms);
      });

      controller.on('you-are-out', () => {
        setBanished((prev) => new Set(prev).add(0));
        showStatus(t.statusYouAreOut);
        tableRef.current?.figure(0, 'gone');
      });

      controller.on('talk-start', (e) => {
        setTalkDuration(e.duration);
        setTalkElapsed(0);
        setPhase('talk');
        
        // Fix bug 3: use CSS animation instead of RAF
        if (talkTimerRef.current) {
          talkTimerRef.current.style.setProperty('--talk-ms', `${e.duration}ms`);
          talkTimerRef.current.classList.add('running');
        }
      });

      controller.on('bot-line', (e) => {
        const live = liveRef.current;
        const name = live.names[e.bot] || t.botN(e.bot);
        const text = formatLine(e.line, e.bot, live.names, t, botRng.current!, lastVariantIndex.current);
        addChat('bot', name, text);
        
        tableRef.current?.figure(e.bot, 'talk');
        setTimeout(() => {
          tableRef.current?.figure(e.bot, 'idle');
        }, 1500);
      });

      controller.on('vote-start', () => {
        const live = liveRef.current;
        setPhase('vote');
        if (talkTimerRef.current) {
          talkTimerRef.current.classList.remove('running');
        }
        
        // Auto-enable voting if alive
        if (!live.banished.has(0)) {
          setPicking('vote');
          showStatus(t.tapNameToVote);
          
          // Start 20-second countdown
          setVoteTimeRemaining(20);
          
          // Clear any existing timer
          if (voteTimerRef.current) {
            clearInterval(voteTimerRef.current);
          }
          
          // Countdown every second
          voteTimerRef.current = window.setInterval(() => {
            setVoteTimeRemaining((prev) => {
              if (prev <= 1) {
                // Timeout: abstain
                if (voteTimerRef.current) {
                  clearInterval(voteTimerRef.current);
                  voteTimerRef.current = null;
                }
                // Call abstain method
                if (controllerRef.current) {
                  controllerRef.current.abstain();
                }
                setPicking(null);
                return 0;
              }
              return prev - 1;
            });
          }, 1000);
        }
      });

      controller.on('vote-cast', (e) => {
        tableRef.current?.addArrow(e.from, e.to);
        vibrate(40);
      });

      // R43: Handle votes-tally event
      controller.on('votes-tally', (e) => {
        setVoteTally({ votes: e.votes, chosen: e.chosen, tied: e.tied });
      });

      controller.on('tie', (e) => {
        addChat('ghost', '', t.ghostLineTie);
      });

      controller.on('reveal', (e) => {
        setRevealSeat(e.seat);
        setRevealRole(e.role);
        setPhase('reveal');
        
        tableRef.current?.figure(e.seat, e.role === 'Possessed' ? 'possessed' : 'gone');
        setBanished((prev) => new Set(prev).add(e.seat));
      });

      controller.on('end', (e) => {
        // FR9.4: Clear vote arrows when end screen arrives
        tableRef.current?.clearArrows();
        setWinner(e.winner);
        setGameResult(e.stats);
        setRoundClues(e.roundClues); // FR12.6
        setVotes(e.votes); // Task 15: capture votes for near-miss
        setMyVote(e.myVote !== undefined ? e.myVote : null); // Task 15: capture my vote for near-miss
        setPhase('end');
      });

      // Start the game
      controller.start().catch((err) => {
        console.error('Game error:', err);
      });
    };

    run();

    return () => {
      if (controllerRef.current) {
        controllerRef.current.dispose();
      }
      if (tableRef.current) {
        tableRef.current.dispose();
      }
      if (voteTimerRef.current) {
        clearInterval(voteTimerRef.current);
      }
    };
  }, []);

  // Fix bug 2: define handleTagTap with live values from ref
  useEffect(() => {
    onTagTapRef.current = (seat: number) => {
      if (!controllerRef.current) return;

      const live = liveRef.current;

      if (live.picking === 'accuse') {
        controllerRef.current.say({ kind: 'accuse', target: seat });
        const name = live.names[seat]!;
        addChat('me', t.you, t.iThinkIts(name));
        setPicking(null);
      } else if (live.picking === 'defend') {
        controllerRef.current.say({ kind: 'defend', blame: seat });
        const name = live.names[seat]!;
        addChat('me', t.you, t.imHumanLookAt(name));
        setPicking(null);
      } else if (live.picking === 'fake') {
        // Make up a one-of clue framing the target
        const otherAlive = Array.from({ length: 5 }, (_, i) => i)
          .filter((i) => !live.banished.has(i) && i !== 0 && i !== seat);
        if (otherAlive.length > 0) {
          const other = otherAlive[Math.floor(Math.random() * otherAlive.length)]!;
          const fakeClue: HushClue = { kind: 'one-of', ids: [Math.min(seat, other), Math.max(seat, other)] };
          controllerRef.current.say({ kind: 'claim', s: fakeClue });
          addChat('me', t.you, t.myClue(clueText(fakeClue, live.names, t).text));
        }
        setPicking(null);
      } else if (live.picking === 'vote' && live.phase === 'vote') {
        if (seat !== 0 && !live.banished.has(seat)) {
          controllerRef.current.submitVote(seat);
          setPicking(null);
          
          // Clear vote timer
          if (voteTimerRef.current) {
            clearInterval(voteTimerRef.current);
            voteTimerRef.current = null;
          }
        }
      }
    };
  });

  // Bot line variant tracking: never use the same phrasing twice in a row
  const lastVariant = useRef<Map<string, number>>(new Map());

  const handleAccuse = () => {
    setPicking('accuse');
    showStatus(t.tapNameToAccuse);
  };

  const handleDefend = () => {
    setPicking('defend');
    showStatus(t.tapNameToShiftBlame);
  };

  const handleShare = () => {
    if (currentClue && controllerRef.current) {
      controllerRef.current.say({ kind: 'claim', s: currentClue });
      addChat('me', t.you, t.myClue(clueText(currentClue, names, t).text));
    }
  };

  const handleFake = () => {
    setPicking('fake');
    showStatus(t.tapNameToFrame);
  };

  const handleVoteNow = () => {
    if (controllerRef.current) {
      controllerRef.current.skipToVote();
    }
  };

  const handleCurse = () => {
    if (controllerRef.current) {
      controllerRef.current.curse();
      setCursedUsed(true);
      setHushCanCurse(false);
      vibrate([100, 50, 100]);
    }
  };

  const handlePlayAgain = () => {
    // Bug 1 fix: Increment night number in sessionStorage and navigate to 'alone'
    const currentNight = getNightNumber();
    setNightNumber(currentNight + 1);
    navigate('alone');
  };

  const alive = !banished.has(0);
  const settings = loadSettings(
    (k) => localStorage.getItem(k),
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  return (
    <>
      {/* Bug 1 fix: table container always rendered */}
      <div class="table-container" ref={rootRef} />

      {/* Loading overlay (Bug 1 fix: overlay, not replacement) */}
      {loading && (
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
      )}

      {/* Toasts for low-power and no-webgl (fix bug 4) */}
      {toasts.length > 0 && (
        <div class="toasts">
          {toasts.map((toast) => (
            <div key={toast.id} class="toast" onClick={() => removeToast(toast.id)}>
              <div class="toast-line">{toast.line}</div>
              <div class="toast-explanation">{toast.explanation}</div>
            </div>
          ))}
        </div>
      )}

      {/* HUD */}
      {(phase === 'talk' || phase === 'vote') && (
        <div class={`hud ${phase === 'vote' && picking === 'vote' ? 'vote-active' : ''}`}>
          <div class="top">
            <StepBar active={phase === 'talk' ? 'talk' : 'vote'} />
            <StatusLine />
            {currentEvent && (
              <div class="event-label">
                {currentEvent === 'blackout' && t.eventBlackout}
                {currentEvent === 'truth' && t.eventTruth}
                {currentEvent === 'double' && t.eventDouble}
                {currentEvent === 'silence' && t.eventSilence}
              </div>
            )}
          </div>

          <div class="bottom">
            <CluePanel roundClues={clueJournal} names={names} />
            <Chat />
            {phase === 'talk' && alive && (
              <div class="timer-bar" ref={talkTimerRef} />
            )}
            {phase === 'vote' && alive && picking !== 'vote' && (
              <div class="vote-countdown-bar">
                <div class="vote-countdown-fill" style={{ width: `${(voteTimeRemaining / 20) * 100}%` }} />
              </div>
            )}
            {alive && (
              <Actions
                phase={phase === 'talk' ? 'talk' : 'vote'}
                alive={alive}
                possessed={myRole === 'Possessed'}
                clue={currentClue}
                onAccuse={handleAccuse}
                onDefend={handleDefend}
                onShare={handleShare}
                onFake={handleFake}
                onVoteNow={handleVoteNow}
              />
            )}
          </div>
        </div>
      )}

      {/* Vote countdown at top during vote picking */}
      {phase === 'vote' && alive && picking === 'vote' && (
        <div class="vote-countdown-bar-top">
          <div class="vote-countdown-fill" style={{ width: `${(voteTimeRemaining / 20) * 100}%` }} />
        </div>
      )}

      {/* Overlays */}
      {phase === 'role' && myRole && (
        <HoldToSee
          kind="role"
          data={{ role: myRole }}
          names={names}
          onDone={() => {
            controllerRef.current?.acknowledge();
            setPhase('wait');
          }}
        />
      )}

      {phase === 'clue' && (
        <HoldToSee
          kind="clue"
          data={{ clues, cursed: cursed && clues.length === 0, reason: clueReason }} // Bug 2 fix: pass reason
          names={names}
          onDone={() => {
            controllerRef.current?.acknowledge();
            setPhase('wait');
          }}
        />
      )}

      {phase === 'challenge' && challengeKind && challengeData && (
        <ChallengeScreen
          kind={challengeKind}
          data={challengeData}
          night={night}
          onResult={(won: boolean) => {
            if (controllerRef.current) {
              controllerRef.current.submitChallenge(won);
            }
          }}
        />
      )}

      {hushActive && (
        <HushOverlay
          onVoice={async () => {
            // Voice playback is handled in hush-start event
          }}
          possessed={myRole === 'Possessed'}
          curseUsed={cursedUsed}
          calm={loadSettings(
            (k) => localStorage.getItem(k),
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ).calm}
          onCurse={hushCanCurse ? handleCurse : undefined}
          totalFrames={totalFrames}
          frameStatus={frameStatus}
          messageComplete={messageComplete}
          sealedBoxes={sealedBoxes}
          boxOpened={boxOpened}
        />
      )}

      {/* R43: Vote tally screen */}
      {voteTally && (
        <VoteTallyScreen
          votes={voteTally.votes}
          names={names}
          chosen={voteTally.chosen}
          tied={voteTally.tied}
          onContinue={() => {
            setVoteTally(null);
            controllerRef.current?.acknowledge();
          }}
        />
      )}

      {phase === 'reveal' && revealSeat !== null && revealRole && (
        <RevealScreen
          seat={revealSeat}
          name={names[revealSeat] || `Seat ${revealSeat + 1}`} // Part F: pass name
          role={revealRole}
          calm={loadSettings(
            (k) => localStorage.getItem(k),
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ).calm}
          table={tableRef.current!}
          onDone={() => {
            // Fix bug 4: Call acknowledge after reveal cinematic
            controllerRef.current?.acknowledge();
            setPhase('wait');
          }}
        />
      )}

      {phase === 'end' && winner && gameResult && myRole && (
        <EndScreen
          winner={winner}
          myRole={myRole}
          stats={gameResult}
          roles={roles}
          names={names}
          roundClues={roundClues}
          votes={votes ?? undefined} // Task 15: pass votes for near-miss
          myVote={myVote} // Task 15: pass myVote for near-miss
          greeting={greeting} // Task 23: pass greeting for memory update
          onPlayAgain={() => {
            // Task 24: Increment night and restart game
            const currentNight = getNightNumber();
            setNightNumber(currentNight + 1);
            navigate('alone');
          }}
        />
      )}

      {/* Vote phase UI */}
      {phase === 'vote' && picking === 'vote' && alive && (
        <>
          <div class="vote-hint-banner">{t.tapNameToVote}</div>
          <div class="vote-bar">
            {names.map((name, i) => {
              if (i === 0 || banished.has(i)) return null;
              return (
                <button
                  key={i}
                  class="vote-btn"
                  onClick={() => {
                    if (controllerRef.current) {
                      controllerRef.current.submitVote(i);
                      setPicking(null);
                    }
                  }}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

// Helper to format bot lines with variety (FR8.3)
function formatLine(
  line: Line,
  bot: number,
  names: string[],
  t: Strings,
  rng: RNG,
  lastVariantIndex: Map<string, number>
): string {
  const name = (i: number) => (i === 0 ? t.you : names[i] || t.playerN(i + 1));

  // Pick a variant from an array, never the same index twice in a row
  const pickVariant = <T,>(key: string, variants: readonly T[]): T => {
    const last = lastVariantIndex.get(key) ?? -1;
    let idx: number;
    if (variants.length === 1) {
      idx = 0;
    } else {
      // Pick a random index that's not the last one
      do {
        idx = Math.floor(rng() * variants.length);
      } while (idx === last && variants.length > 1);
    }
    lastVariantIndex.set(key, idx);
    return variants[idx]!;
  };

  switch (line.kind) {
    case 'claim': {
      const clueTextStr = clueText(line.s, names, t).text;
      const fn = pickVariant(`bot${bot}-claim`, t.botClaimVariants);
      return fn(clueTextStr);
    }
    case 'accuse': {
      if (line.target === 0) {
        return pickVariant(`bot${bot}-accuseYou`, t.botAccuseYouVariants);
      } else {
        const fn = pickVariant(`bot${bot}-accusePlayer`, t.botAccusePlayerVariants);
        return fn(name(line.target));
      }
    }
    case 'trust': {
      if (line.target === 0) {
        return pickVariant(`bot${bot}-trustYou`, t.botTrustYouVariants);
      } else {
        const fn = pickVariant(`bot${bot}-trustPlayer`, t.botTrustPlayerVariants);
        return fn(name(line.target));
      }
    }
    case 'defend': {
      if (line.blame === 0) {
        return pickVariant(`bot${bot}-defendYou`, t.botDefendBlameYouVariants);
      } else {
        const fn = pickVariant(`bot${bot}-defendPlayer`, t.botDefendBlamePlayerVariants);
        return fn(name(line.blame));
      }
    }
  }
}
