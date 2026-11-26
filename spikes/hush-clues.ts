// HUSH prototype clue engine (spike). Richer than src/game/rules.ts on purpose: this is the design
// we will ask Kiro to build into spec 10. Seats form a ring, so "next to" means the seats on either side.
import type { Role } from '../src/game/types';

export type Statement =
  | { kind: 'human'; a: number } // "Mia is human."
  | { kind: 'one-of'; ids: number[] } // "Mia or Sam is possessed." (2 = strong, 3 = weak)
  | { kind: 'next-to'; a: number } // "The possessed sits next to Ravi."
  | { kind: 'same-side'; a: number; b: number }; // "Mia and Sam are on the same side."

export type World = { roles: readonly Role[]; alive: ReadonlySet<number> };

export const HUMAN_WEIGHT = 0.35;

const possessedAlive = (w: World, i: number) => w.alive.has(i) && w.roles[i] === 'Possessed';

export function isTrue(s: Statement, w: World): boolean {
  const n = w.roles.length;
  switch (s.kind) {
    case 'human':
      return w.roles[s.a] === 'Living';
    case 'one-of':
      return s.ids.some((i) => possessedAlive(w, i));
    case 'next-to':
      return possessedAlive(w, (s.a + 1) % n) || possessedAlive(w, (s.a + n - 1) % n);
    case 'same-side':
      return w.roles[s.a] === w.roles[s.b];
  }
}

/** Everything that could be said about the other living players. Never names the receiver. */
function candidates(receiver: number, w: World, weak: boolean): Statement[] {
  const others = [...w.alive].filter((i) => i !== receiver).sort((x, y) => x - y);
  const out: Statement[] = [];
  for (let x = 0; x < others.length; x++) {
    const a = others[x]!;
    if (!weak) {
      out.push({ kind: 'human', a });
      out.push({ kind: 'next-to', a });
    }
    for (let y = x + 1; y < others.length; y++) {
      const b = others[y]!;
      if (weak) out.push({ kind: 'same-side', a, b });
      else out.push({ kind: 'one-of', ids: [a, b] });
      if (weak) for (let z = y + 1; z < others.length; z++) out.push({ kind: 'one-of', ids: [a, b, others[z]!] });
    }
  }
  return out;
}

/**
 * A clue for one player. Humans always get a true one. The possessed get a lie about half the time.
 * weak = the player failed the ghost's challenge: vaguer clue shapes only.
 * A "next-to" clue that names the receiver's own neighbour can point at the receiver, so for the
 * possessed it is still allowed (it is their clue, and it may be a lie); for humans it is fine because
 * the possessed is never the receiver.
 */
export function makeClue(receiver: number, w: World, rng: () => number, weak: boolean): Statement | null {
  const all = candidates(receiver, w, weak);
  const truths = all.filter((s) => isTrue(s, w));
  const lies = all.filter((s) => !isTrue(s, w));
  // "X is human" clears someone outright, so it is rarer than the puzzle-like clue shapes.
  const weight = (x: Statement) => (x.kind === 'human' ? HUMAN_WEIGHT : 1);
  const pick = (list: Statement[]): Statement | null => {
    const total = list.reduce((t, x) => t + weight(x), 0);
    let r = rng() * total;
    for (const x of list) if ((r -= weight(x)) < 0) return x;
    return list[list.length - 1] ?? null;
  };
  if (w.roles[receiver] === 'Possessed' && lies.length && rng() < 0.55) return pick(lies);
  return pick(truths) ?? (weak ? makeClue(receiver, w, rng, false) : null);
}

/** Words for a clue. name(i) may return "you" for the player; the verb follows ("you are human"). */
export function clueWords(s: Statement, name: (i: number) => string): string {
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  switch (s.kind) {
    case 'human':
      return `${cap(name(s.a))} ${name(s.a).toLowerCase() === 'you' ? 'are' : 'is'} human.`;
    case 'one-of':
      return s.ids.length === 2
        ? `${cap(name(s.ids[0]!))} or ${name(s.ids[1]!)} is possessed.`
        : `One of ${name(s.ids[0]!)}, ${name(s.ids[1]!)} or ${name(s.ids[2]!)} is possessed.`;
    case 'next-to':
      return `The possessed sits next to ${name(s.a)}.`;
    case 'same-side':
      return `${cap(name(s.a))} and ${name(s.b)} are on the same side.`;
  }
}
