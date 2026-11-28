// HUSH prototype bots (spike): simple "suspicion" brains so solo play feels like a real table.
// Human bots believe their own clue and weigh what others say by how much they trust the speaker.
// The possessed bot picks a scapegoat, makes up clues about them, and defends itself when cornered.
import type { Role } from '../src/game/types';
import type { Statement } from './hush-clues';

export type Line =
  | { kind: 'claim'; s: Statement } // "My clue says ..."
  | { kind: 'accuse'; target: number }
  | { kind: 'trust'; target: number }
  | { kind: 'defend'; blame: number }; // "Not me. Look at ..."

export const CLAIM_WEIGHT = 0.4;
export const VOTE_NOISE = 1.6;

export class Bots {
  private sus: number[][]; // sus[bot][seat]: how much this bot suspects that seat
  private shared = new Set<number>();
  private clue = new Map<number, Statement>();
  private said = new Set<string>(); // accusations already counted this round

  constructor(
    private roles: readonly Role[],
    private bots: readonly number[],
    private rng: () => number,
  ) {
    this.sus = roles.map(() => roles.map(() => rng() * 1.5));
  }

  private n(): number {
    return this.roles.length;
  }
  private trust(bot: number, speaker: number): number {
    return Math.max(0.15, 1 - this.sus[bot]![speaker]! / 5);
  }
  private isPossessed(i: number): boolean {
    return this.roles[i] === 'Possessed';
  }

  /** Apply a statement to one bot's beliefs with a given weight. */
  private apply(bot: number, s: Statement, w: number): void {
    const sus = this.sus[bot]!;
    const n = this.n();
    switch (s.kind) {
      case 'human':
        sus[s.a]! -= 3.5 * w;
        break;
      case 'one-of':
        for (const i of s.ids) if (i !== bot) sus[i]! += (s.ids.length === 2 ? 1.3 : 0.8) * w;
        break;
      case 'next-to':
        for (const i of [(s.a + 1) % n, (s.a + n - 1) % n]) if (i !== bot) sus[i]! += 0.8 * w;
        break;
      case 'same-side': {
        const avg = (sus[s.a]! + sus[s.b]!) / 2;
        sus[s.a] = sus[s.a]! + (avg - sus[s.a]!) * w;
        sus[s.b] = sus[s.b]! + (avg - sus[s.b]!) * w;
        break;
      }
    }
  }

  newRound(): void {
    this.said.clear();
  }

  /** A bot privately reads its own clue. Humans believe it fully. */
  readClue(bot: number, s: Statement | null): void {
    if (!s) return;
    this.clue.set(bot, s);
    this.shared.delete(bot);
    if (!this.isPossessed(bot)) this.apply(bot, s, 1);
  }

  /** Everyone hears a line from a speaker (a bot or the player). */
  hear(speaker: number, line: Line): void {
    if (line.kind === 'accuse') {
      const key = `${speaker}>${line.target}`;
      if (this.said.has(key)) return; // saying it again does not make it truer
      this.said.add(key);
    }
    for (const b of this.bots) {
      if (b === speaker || this.isPossessed(b)) continue;
      const w = this.trust(b, speaker);
      const sus = this.sus[b]!;
      if (line.kind === 'claim') this.apply(b, line.s, CLAIM_WEIGHT * w);
      else if (line.kind === 'accuse') {
        if (line.target === b) sus[speaker]! += 1.6; // you accuse me? I suspect you
        else sus[line.target]! += 1.1 * w;
      } else if (line.kind === 'trust') sus[line.target]! -= 0.8 * w;
      else if (line.kind === 'defend') {
        sus[line.blame]! += 0.6 * w;
        sus[speaker]! -= 0.4 * w; // a calm defence earns a little trust
      }
    }
  }

  /** The ghost tells the whole table something true. */
  everyoneLearns(s: Statement): void {
    for (const b of this.bots) if (!this.isPossessed(b)) this.apply(b, s, 1);
  }

  /** The Curse: whoever cursed is one of the players who lost their clue, so humans suspect them a little. */
  cursed(seats: readonly number[], weight = 0.5): void {
    for (const b of this.bots) {
      if (this.isPossessed(b)) continue;
      for (const s of seats) if (s !== b) this.sus[b]![s]! += weight;
    }
  }

  /** A bot (not the accused, not the accuser) that already suspects the target, if any. */
  agreer(target: number, accuser: number, alive: ReadonlySet<number>): number | null {
    let best: number | null = null;
    let score = 1.8;
    for (const b of this.bots) {
      if (b === target || b === accuser || !alive.has(b)) continue;
      const s = this.isPossessed(b) && !this.isPossessed(target) ? 3 : this.sus[b]![target]!;
      if (s > score) {
        score = s;
        best = b;
      }
    }
    return best;
  }

  /** The human everyone (except the possessed) currently suspects most. */
  private scapegoat(alive: ReadonlySet<number>, not: number): number {
    const humans = [...alive].filter((i) => i !== not && !this.isPossessed(i));
    let best = humans[0]!;
    let score = -Infinity;
    for (const h of humans) {
      let s = this.rng() * 0.6;
      for (const b of this.bots) if (b !== h && !this.isPossessed(b)) s += this.sus[b]![h]!;
      if (s > score) {
        score = s;
        best = h;
      }
    }
    return best;
  }

  private top(bot: number, alive: ReadonlySet<number>): number {
    let best = -1;
    let score = -Infinity;
    for (const i of alive) {
      if (i === bot) continue;
      const s = this.sus[bot]![i]! + this.rng() * VOTE_NOISE;
      if (s > score) {
        score = s;
        best = i;
      }
    }
    return best;
  }

  /** How much the table suspects a seat right now (used for defending). */
  heat(seat: number): number {
    let s = 0;
    for (const b of this.bots) if (b !== seat && !this.isPossessed(b)) s += this.sus[b]![seat]!;
    return s;
  }

  speak(bot: number, alive: ReadonlySet<number>): Line {
    if (this.isPossessed(bot)) {
      const goat = this.scapegoat(alive, bot);
      if (this.heat(bot) > 3 && this.rng() < 0.7) return { kind: 'defend', blame: goat };
      if (this.rng() < 0.55) {
        const others = [...alive].filter((i) => i !== bot && i !== goat);
        const other = others[Math.floor(this.rng() * others.length)];
        const ids = other === undefined ? [goat] : [goat, other].sort((x, y) => x - y);
        return { kind: 'claim', s: ids.length === 2 ? { kind: 'one-of', ids } : { kind: 'next-to', a: goat } };
      }
      return { kind: 'accuse', target: goat };
    }
    const mine = this.clue.get(bot);
    if (mine && !this.shared.has(bot) && this.rng() < 0.8) {
      this.shared.add(bot);
      return { kind: 'claim', s: mine };
    }
    if (this.heat(bot) > 4 && this.rng() < 0.5) return { kind: 'defend', blame: this.top(bot, alive) };
    return { kind: 'accuse', target: this.top(bot, alive) };
  }

  /** A short answer from someone who was just accused. */
  reply(accused: number, by: number, alive: ReadonlySet<number>): Line {
    const blame = this.isPossessed(accused) ? this.scapegoat(alive, accused) : this.top(accused, alive);
    return { kind: 'defend', blame: blame === accused ? by : blame };
  }

  vote(bot: number, alive: ReadonlySet<number>): number {
    if (this.isPossessed(bot)) return this.scapegoat(alive, bot);
    return this.top(bot, alive);
  }
}
