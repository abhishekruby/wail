// Balance simulation (spike): 5 bots, 1 Possessed, dawn after 2 votes. How often does the Possessed win,
// with and without the Curse? Run: npx vitest run --config spikes/sim.config.ts
import { it } from 'vitest';
import { assignRoles, banish, winner } from '../src/game/rules';
import type { GameState } from '../src/game/types';
import { makeClue } from './hush-clues';
import { Bots } from './hush-bots';

const PLAYERS = 5;
const LAST_ROUND = 2;
const GAMES = 5000;

type Curse = { chance: number; suspicion: number } | null;

function night(curse: Curse, rng: () => number): { possessedWins: boolean; cursedRound: boolean } {
  const dealt = assignRoles(PLAYERS, rng);
  if (!dealt.ok) throw new Error(dealt.error);
  let state: GameState = dealt.state;
  const seats = [...Array(PLAYERS).keys()];
  const bots = new Bots(state.roles, seats, rng);
  const p = state.roles.indexOf('Possessed');
  let used = false;
  let cursedRound = false;
  for (let round = 1; round <= LAST_ROUND; round++) {
    const alive = new Set(seats.filter((i) => !state.banished.has(i)));
    let cursed: number[] = [];
    if (curse && !used && alive.has(p) && rng() < curse.chance) {
      used = cursedRound = true;
      cursed = [p - 1, p, p + 1].map((s) => (s + PLAYERS) % PLAYERS).filter((s) => alive.has(s));
    }
    for (const b of alive) {
      if (!cursed.includes(b) && rng() < 0.5) bots.readClue(b, makeClue(b, { roles: state.roles, alive }, rng, rng() < 0.3));
    }
    if (cursed.length) bots.cursed(cursed, curse!.suspicion);
    bots.newRound();
    const talkers = [...alive];
    for (let k = 0; k < 7; k++) {
      const b = talkers[Math.floor(rng() * talkers.length)]!;
      bots.hear(b, bots.speak(b, alive));
    }
    const tally = new Map<number, number>();
    for (const b of alive) {
      const v = bots.vote(b, alive);
      tally.set(v, (tally.get(v) ?? 0) + 1);
    }
    const top = Math.max(...tally.values());
    const tied = [...tally.keys()].filter((k) => tally.get(k) === top);
    const res = banish(state, tied[Math.floor(rng() * tied.length)]!);
    if (!res.ok) throw new Error(res.error);
    state = res.state;
    const w = winner(state);
    if (w) return { possessedWins: w === 'possessed', cursedRound };
  }
  return { possessedWins: true, cursedRound }; // dawn
}

it('prints the Possessed win rate for each Curse rule', () => {
  const rows: [string, Curse][] = [
    ['no Curse', null],
    ['Curse always used, suspicion +0', { chance: 1, suspicion: 0 }],
    ['Curse always used, suspicion +0.3', { chance: 1, suspicion: 0.3 }],
    ['Curse always used, suspicion +0.5', { chance: 1, suspicion: 0.5 }],
    ['Curse always used, suspicion +0.9', { chance: 1, suspicion: 0.9 }],
    ['Curse always used, suspicion +1.5', { chance: 1, suspicion: 1.5 }],
  ];
  for (const [name, curse] of rows) {
    let wins = 0;
    let cursedGames = 0;
    for (let g = 0; g < GAMES; g++) {
      const r = night(curse, Math.random);
      if (r.possessedWins) wins++;
      if (r.cursedRound) cursedGames++;
    }
    console.log(`${name.padEnd(36)} Possessed wins ${((100 * wins) / GAMES).toFixed(1)}% (cursed in ${((100 * cursedGames) / GAMES).toFixed(0)}% of games)`);
  }
}, 120_000);
