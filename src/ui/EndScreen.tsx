/**
 * EndScreen component (FR4.13-FR4.15, Tasks 15-19, 23)
 * Shows winner, roles, XP gain, level progress, badges, teaser, near-miss, score, rank, countdown.
 */

import { h } from 'preact';
import { useState, useEffect, useRef, useMemo } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import type { Role, GameResult, HushClue } from '../game/types.js';
import type { Strings } from './i18n/en.js';
import { clueTextForSeat } from './clue-text.js';
import { isClueTrue } from '../game/clues.js';
import { nearMiss } from '../game/near-miss.js';
import { loadMemory, saveMemory, endOfNightMemory } from '../game/memory.js';
import { rankName, rankProgress } from '../game/ranks.js';

interface RoundClueRecord {
  round: number;
  seat: number;
  clues: HushClue[];
  blackout: boolean;
  cursed: boolean;
}

interface EndScreenProps {
  winner: 'living' | 'possessed';
  myRole: Role;
  stats: GameResult;
  roles: Role[];
  names: string[];
  roundClues?: RoundClueRecord[];
  votes?: Map<number, number>; // Task 15: for near-miss
  myVote?: number | null; // Task 15: for near-miss (-1 = abstain, null = was banished)
  greeting?: string; // Task 23: passed from PlayAlone
  onPlayAgain?: () => void; // Task 18: callback for next night
}

const LEVEL_XP = 300;

export function EndScreen({ 
  winner, 
  myRole, 
  stats, 
  roles, 
  names, 
  roundClues = [], 
  votes, 
  myVote, 
  greeting = '',
  onPlayAgain
}: EndScreenProps) {
  const { t, lang } = useI18n();
  const [progress, setProgress] = useState(loadProgress());
  const [oldXp] = useState(progress.xp);
  const [xpGain] = useState(calculateXP(stats));
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const [countdown, setCountdown] = useState(5); // Task 18: countdown from 5
  const [countdownCancelled, setCountdownCancelled] = useState(false);
  const countdownTimerRef = useRef<number | null>(null);
  
  // Task 24: Load night number from sessionStorage
  const night = (() => {
    try {
      const stored = sessionStorage.getItem('hush.night');
      return stored ? parseInt(stored, 10) : 1;
    } catch {
      return 1;
    }
  })();
  
  // Task 16: Load and update memory
  const [memory, setMemory] = useState(() => loadMemory((k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  }));

  // Task 15: Calculate near-miss line
  const nearMissLine = votes && myVote !== undefined ? nearMiss(
    votes,
    roles,
    myVote,
    myRole,
    names,
    t
  ) : null;

  // Task 15: Find possessed seat
  const possessedSeat = roles.findIndex((r) => r === 'Possessed');

  // G17 fix: Compute updated memory exactly once using useMemo over the initial memory value
  // This prevents double-counting: even if the component re-renders after setMemory(updatedMemory),
  // useMemo ensures endOfNightMemory is called only once with the memory from mount.
  const updatedMemory = useMemo(() => {
    return possessedSeat !== -1 ? endOfNightMemory(
      memory,
      winner,
      myRole,
      myVote ?? null,
      possessedSeat,
      greeting
    ) : memory;
  }, []); // Empty deps: compute once at mount, never recompute

  useEffect(() => {
    // Update progress
    const updated = {
      ...progress,
      xp: progress.xp + xpGain,
      games: progress.games + 1,
      wins: stats.won ? progress.wins + 1 : progress.wins,
    };
    setProgress(updated);
    saveProgress(updated);

    // Check for new badges
    const badges = checkBadges(updated, stats, myRole);
    const earned = badges.filter((b) => !progress.badges.includes(b));
    setNewBadges(earned);

    // Update progress with new badges
    if (earned.length > 0) {
      const withBadges = { ...updated, badges: [...updated.badges, ...earned] };
      setProgress(withBadges);
      saveProgress(withBadges);
    }

    // Bug 4 fix: Save the updated memory
    if (possessedSeat !== -1) {
      setMemory(updatedMemory);
      saveMemory(updatedMemory, (k, v) => {
        try {
          localStorage.setItem(k, v);
        } catch {
          // localStorage full or private mode, ignore
        }
      });
    }
  }, []);

  // Task 18: Countdown timer
  useEffect(() => {
    if (countdownCancelled || !onPlayAgain) return;

    if (countdown > 0) {
      countdownTimerRef.current = window.setTimeout(() => {
        setCountdown(countdown - 1);
      }, 1000);
    } else {
      // Countdown reached 0, start new game
      onPlayAgain();
    }

    return () => {
      if (countdownTimerRef.current !== null) {
        clearTimeout(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
    };
  }, [countdown, countdownCancelled, onPlayAgain]);

  // Task 18: Cancel countdown on tap elsewhere
  const handleCancelCountdown = () => {
    if (!countdownCancelled && onPlayAgain) {
      setCountdownCancelled(true);
      if (countdownTimerRef.current !== null) {
        clearTimeout(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
    }
  };
  
  // Task 24: Increment night when Play again is tapped
  const handlePlayAgain = () => {
    try {
      sessionStorage.setItem('hush.night', String(night + 1));
    } catch {
      // sessionStorage unavailable, ignore
    }
    if (onPlayAgain) {
      onPlayAgain();
    }
  };

  const oldLevel = levelOf(oldXp);
  const newLevel = levelOf(progress.xp);
  
  // Bug 5 fix: Use rankProgress to calculate percentage within current rank
  const { pct: newPct } = rankProgress(progress.xp);

  const wonGame = (winner === 'living' && myRole === 'Living') || (winner === 'possessed' && myRole === 'Possessed');
  const title = winner === 'living' ? t.endWinnerLiving : t.endWinnerPossessed;
  const subtitle = winner === 'living' ? t.endSubtitleCaught : t.endSubtitleDawn;

  const teasers = [t.teaserMultiplayer, t.teaserCurse, t.teaserEvents];
  const teaser = teasers[Math.floor(Math.random() * teasers.length)]!;

  // Task 17: Get rank name
  const rank = rankName(progress.xp, lang);

  // Bug 4 fix: Get score line from updated memory, not initial memory
  const scoreLine = t.ghostScoreLine(updatedMemory.humanWins, updatedMemory.ghostWins, updatedMemory.streak);

  return (
    <div class="layer on dim end-screen" onClick={handleCancelCountdown}>
      <div class="end-content">
        {/* Task 24: Display night number */}
        <div class="night-number">
          {t.nightN ? t.nightN(night) : `Night ${night}`}
        </div>
        
        <h1 class={winner === 'living' ? 'green' : 'red'}>{title}</h1>
        <p class="subtitle">{subtitle}</p>

        <div class="roles-list">
          {roles.map((role, i) => (
            <div key={i} class={`role-item ${role === 'Living' ? 'green' : 'red'}`}>
              <span class="name">{names[i]}</span>
              <span class="role">{role === 'Living' ? t.roleHuman : t.rolePossessed}</span>
            </div>
          ))}
        </div>

        {/* Task 15: Near-miss line */}
        {nearMissLine && <p class="near-miss-line">{nearMissLine}</p>}

        {/* FR12.6: What the Ghost told each phone */}
        {roundClues.length > 0 && (
          <div class="ghost-told">
            <h2 class="ghost-told-heading">{t.endWhatGhostTold}</h2>
            {/* Group by round */}
            {Array.from(new Set(roundClues.map((r) => r.round))).map((roundNum) => {
              const roundRecords = roundClues.filter((r) => r.round === roundNum);
              return (
                <div key={roundNum} class="ghost-told-round">
                  <div class="round-label">{t.endRoundN(roundNum)}</div>
                  <div class="round-clues">
                    {roundRecords.map((record) => {
                      const name = names[record.seat] ?? `Seat ${record.seat}`;
                      let clueDisplay: h.JSX.Element | string;
                      if (record.blackout) {
                        clueDisplay = t.endSeatBlackout;
                      } else if (record.cursed) {
                        clueDisplay = t.endSeatCursed;
                      } else if (record.clues.length === 0) {
                        clueDisplay = '—';
                      } else {
                        // Format each clue from that seat's perspective, check if it's a lie
                        clueDisplay = (
                          <>
                            {record.clues.map((c, idx) => {
                              const text = clueTextForSeat(c, names, record.seat, t).text;
                              const isLie = !isClueTrue(c, roles);
                              return (
                                <span key={idx}>
                                  {idx > 0 && ', '}
                                  {text}
                                  {isLie && <span class="lie-tag"> {t.endClueLie}</span>}
                                </span>
                              );
                            })}
                          </>
                        );
                      }
                      return (
                        <div key={record.seat} class="seat-clue">
                          <span class="seat-name">{name}:</span> {clueDisplay}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div class="xp-gain">
          +{xpGain} {t.endXpGain}
        </div>

        <div class="level-bar">
          {/* Task 17: Show rank name instead of level number */}
          <div class="level-label">
            {rank}
          </div>
          <div class="bar">
            <div class="fill" style={{ width: `${newPct}%` }} />
          </div>
        </div>

        {/* Task 17: Show score */}
        <p class="ghost-score">{scoreLine}</p>

        {newBadges.length > 0 && (
          <div class="badges">
            {newBadges.map((badge) => (
              <div key={badge} class="badge">
                {getBadgeDisplay(badge, t)}
              </div>
            ))}
          </div>
        )}

        <p class="teaser">{teaser}</p>

        {/* Task 18: Next night button with countdown */}
        {onPlayAgain ? (
          <button 
            class={`btn ${!countdownCancelled ? 'countdown-btn' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              if (countdownCancelled) {
                handlePlayAgain();
              }
            }}
          >
            {countdownCancelled 
              ? t.endPlayAgain 
              : `${t.nextNightButton} (${countdown})`}
          </button>
        ) : (
          <button class="btn" onClick={handlePlayAgain}>
            {t.endPlayAgain}
          </button>
        )}
      </div>
    </div>
  );
}

type Progress = { xp: number; games: number; wins: number; badges: string[] };

function loadProgress(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem('hush.progress.v1') ?? '') as Progress;
    if (typeof p.xp === 'number') return p;
  } catch {
    /* first game */
  }
  return { xp: 0, games: 0, wins: 0, badges: [] };
}

function saveProgress(p: Progress): void {
  try {
    localStorage.setItem('hush.progress.v1', JSON.stringify(p));
  } catch {
    /* private window */
  }
}

function levelOf(xp: number): number {
  return Math.floor(xp / LEVEL_XP) + 1;
}

function calculateXP(stats: GameResult): number {
  let xp = 100; // Base XP
  if (stats.won) xp += 150;
  xp += stats.challengesWon * 30;
  xp += stats.votesCorrect * 30;
  return xp;
}

function checkBadges(progress: Progress, stats: GameResult, myRole: Role): string[] {
  const badges: string[] = [...progress.badges];

  if (stats.won && !badges.includes('first-win')) {
    badges.push('first-win');
  }

  // Note: These require persistent stats tracking which isn't fully implemented
  // For now, only award first-win
  return badges;
}

function getBadgeDisplay(badge: string, t: Strings): string {
  switch (badge) {
    case 'first-win':
      return t.badgeFirstWin;
    case 'sharp-eye':
      return t.badgeSharpEye;
    case 'master-liar':
      return t.badgeMasterLiar;
    case 'perfect-memory':
      return t.badgePerfectMemory;
    case 'ghost-friend':
      return t.badgeGhostFriend;
    default:
      return badge;
  }
}
