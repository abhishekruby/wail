/**
 * EndScreen component (FR4.13-FR4.15)
 * Shows winner, roles, XP gain, level progress, badges, and teaser.
 */

import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import type { Role, GameResult, HushClue } from '../game/types.js';
import type { Strings } from './i18n/en.js';
import { clueTextForSeat } from './clue-text.js';
import { isClueTrue } from '../game/clues.js';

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
  roundClues?: RoundClueRecord[]; // FR12.6
}

const LEVEL_XP = 300;

export function EndScreen({ winner, myRole, stats, roles, names, roundClues = [] }: EndScreenProps) {
  const { t } = useI18n();
  const [progress, setProgress] = useState(loadProgress());
  const [oldXp] = useState(progress.xp);
  const [xpGain] = useState(calculateXP(stats));
  const [newBadges, setNewBadges] = useState<string[]>([]);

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
  }, []);

  const oldLevel = levelOf(oldXp);
  const newLevel = levelOf(progress.xp);
  const oldPct = ((oldXp % LEVEL_XP) / LEVEL_XP) * 100;
  const newPct = ((progress.xp % LEVEL_XP) / LEVEL_XP) * 100;

  const wonGame = (winner === 'living' && myRole === 'Living') || (winner === 'possessed' && myRole === 'Possessed');
  const title = winner === 'living' ? t.endWinnerLiving : t.endWinnerPossessed;
  const subtitle = winner === 'living' ? t.endSubtitleCaught : t.endSubtitleDawn;

  const teasers = [t.teaserMultiplayer, t.teaserCurse, t.teaserEvents];
  const teaser = teasers[Math.floor(Math.random() * teasers.length)]!;

  return (
    <div class="layer on dim end-screen">
      <div class="end-content">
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
                              const text = clueTextForSeat(c, names, record.seat, t);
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
          <div class="level-label">
            {t.endLevel} {newLevel}
          </div>
          <div class="bar">
            <div class="fill" style={{ width: `${newPct}%` }} />
          </div>
        </div>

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

        <button class="btn" onClick={() => location.reload()}>
          {t.endPlayAgain}
        </button>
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
