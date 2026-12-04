import type { Clue, HushClue, GameState, RNG, Role } from './types.js';

/**
 * Weight for "human" clues (they clear someone outright, so rarer than puzzle-like shapes).
 */
export const HUMAN_WEIGHT = 0.35;

/**
 * Helper to create a 'one-of' clue with IDs in ascending order.
 *
 * @param a - first candle index
 * @param b - second candle index
 * @returns Clue with a < b
 *
 * @example
 * oneOf(3, 1) // { kind: 'one-of', ids: [1, 3] }
 */
export function oneOf(a: number, b: number): HushClue {
  return a < b
    ? { kind: 'one-of', ids: [a, b] }
    : { kind: 'one-of', ids: [b, a] };
}

/**
 * Check if a clue is factually true about the current game state.
 *
 * @param clue - the clue to check
 * @param state - current game state
 * @returns true if the clue is factually correct, false otherwise
 *
 * @example
 * const state = { roles: ['Living', 'Possessed'], banished: new Set(), playerCount: 2 };
 * isTrue({ kind: 'human', a: 0 }, state) // true
 * isTrue({ kind: 'human', a: 1 }, state) // false
 */
export function isTrue(clue: Clue, state: GameState): boolean {
  const n = state.playerCount;
  const possessedAlive = (i: number) =>
    !state.banished.has(i) && state.roles[i] === 'Possessed';

  switch (clue.kind) {
    // Old Séance kinds
    case 'not-possessed':
      return state.roles[clue.candle] === 'Living';
    case 'one-of-possessed':
      return possessedAlive(clue.a) || possessedAlive(clue.b);
    // HUSH kinds
    case 'human':
      return state.roles[clue.a] === 'Living';
    case 'one-of':
      return clue.ids.some((i) => possessedAlive(i));
    case 'next-to':
      return (
        possessedAlive((clue.a + 1) % n) ||
        possessedAlive((clue.a + n - 1) % n)
      );
    case 'same-side':
      return state.roles[clue.a] === state.roles[clue.b];
  }
}

/**
 * Generate all possible clues for a receiver, never naming the receiver or banished players.
 *
 * @param receiver - candle index of the receiving player
 * @param state - current game state
 * @param foggy - if true, only foggy shapes (one-of-3, same-side); if false, only clear shapes (human, one-of-2, next-to)
 * @returns array of candidate clues
 *
 * @internal
 */
function candidates(
  receiver: number,
  state: GameState,
  foggy: boolean
): HushClue[] {
  // Collect all living players except the receiver, in ascending order.
  const others: number[] = [];
  for (let i = 0; i < state.playerCount; i += 1) {
    if (i !== receiver && !state.banished.has(i)) {
      others.push(i);
    }
  }
  others.sort((x, y) => x - y);

  const out: HushClue[] = [];

  for (let x = 0; x < others.length; x += 1) {
    const a = others[x]!; // eslint-disable-line @typescript-eslint/no-non-null-assertion

    if (!foggy) {
      // Clear shapes.
      out.push({ kind: 'human', a });
      out.push({ kind: 'next-to', a });
    }

    for (let y = x + 1; y < others.length; y += 1) {
      const b = others[y]!; // eslint-disable-line @typescript-eslint/no-non-null-assertion

      if (foggy) {
        // Foggy shape: same-side.
        out.push({ kind: 'same-side', a, b });
      } else {
        // Clear shape: one-of-2.
        out.push({ kind: 'one-of', ids: [a, b] });
      }

      if (foggy) {
        // Foggy shape: one-of-3.
        for (let z = y + 1; z < others.length; z += 1) {
          const c = others[z]!; // eslint-disable-line @typescript-eslint/no-non-null-assertion
          out.push({ kind: 'one-of', ids: [a, b, c] });
        }
      }
    }
  }

  return out;
}

/**
 * Pick a clue from a list using weighted random selection.
 *
 * "human" clues have weight HUMAN_WEIGHT (0.35); all other shapes have weight 1.0.
 *
 * @param list - array of clues to choose from
 * @param rng - injected RNG function
 * @returns a randomly chosen clue, or null if list is empty
 *
 * @internal
 */
function pick(list: HushClue[], rng: RNG): HushClue | null {
  if (list.length === 0) {
    return null;
  }

  const weight = (x: HushClue) => (x.kind === 'human' ? HUMAN_WEIGHT : 1);
  const total = list.reduce((t, x) => t + weight(x), 0);
  let r = rng() * total;

  for (const x of list) {
    r -= weight(x);
    if (r < 0) {
      return x;
    }
  }

  // Fallback to last element (handles floating-point edge cases).
  return list[list.length - 1]!; // eslint-disable-line @typescript-eslint/no-non-null-assertion
}

/**
 * Generate a clear clue and a foggy clue for a player (R29, R44.4).
 *
 * Clear clues (R44.4 sharper): For Living receivers, with probability 0.7 a 2-seat 'one-of'
 * containing the Possessed and one other Living seat (not the receiver); otherwise a 'human' clue.
 * For Possessed receivers, the existing lie rate (55%) applies.
 *
 * Foggy clues: 'one-of' (3 IDs), 'same-side', 'next-to', 'far-from', 'apart'.
 *
 * Rules:
 * - Living players always receive true clues (both clear and foggy).
 * - Possessed players receive false clues 55% of the time (independently for each clue).
 * - Clues never name the receiver or any banished player.
 * - If no suitable clue exists, returns a true clue from the other category.
 *
 * @param state - current game state
 * @param receiver - candle index of the receiving player
 * @param rng - injected RNG function returning [0, 1)
 * @returns `{ clear: Clue, foggy: Clue }`
 *
 * @example
 * const state = { roles: ['Living', 'Possessed', 'Living', 'Living', 'Living'], banished: new Set(), playerCount: 5 };
 * const clues = makeClues(state, 0, Math.random);
 * // clues.clear might be { kind: 'one-of', ids: [1, 2] } where 1 is Possessed, 2 is Living
 * // or { kind: 'human', a: 2 }
 * // clues.foggy might be { kind: 'same-side', a: 2, b: 3 }
 * // Both are factually true (receiver 0 is Living).
 */
export function makeClues(
  state: GameState,
  receiver: number,
  rng: RNG
): { clear: HushClue; foggy: HushClue } {
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  const receiverRole = state.roles[receiver]!;

  // Generate candidate clues for foggy shapes (unchanged).
  const foggyCandidates = candidates(receiver, state, true);
  const foggyTruths = foggyCandidates.filter((c) => isTrue(c, state));
  const foggyLies = foggyCandidates.filter((c) => !isTrue(c, state));

  let clear: HushClue | null = null;
  let foggy: HushClue | null = null;

  if (receiverRole === 'Living') {
    // Living players always get true clues.
    // Clear clue (R44.4): 70% chance of a sharp 2-seat one-of, 30% chance of human.
    // Late-game fallback: when no 2-seat pointer exists (all other Living banished, or two Possessed alive),
    // try any 2-seat one-of containing a Possessed, then human, then any true clue.
    if (rng() < 0.7) {
      // Build a sharp 2-seat one-of: Possessed + one other Living seat (not receiver).
      clear = makeTwoSeatPointer(receiver, state, rng);
      
      // Fallback 1: If 2-seat pointer failed, try any 2-seat one-of containing at least one Possessed.
      if (clear === null) {
        const twoSeatCandidates = candidates(receiver, state, false).filter(
          (c) => c.kind === 'one-of' && c.ids.length === 2
        );
        const twoSeatWithPossessed = twoSeatCandidates.filter((c) => isTrue(c, state));
        clear = pick(twoSeatWithPossessed, rng);
      }
    }
    
    // If 2-seat pointer failed or we're in the 30%, use human.
    if (clear === null) {
      const humanCandidates = candidates(receiver, state, false).filter(
        (c) => c.kind === 'human'
      );
      const humanTruths = humanCandidates.filter((c) => isTrue(c, state));
      clear = pick(humanTruths, rng);
    }
    
    // Fallback 2: Late game edge case - if no human clue, use any true clue from foggy pool.
    if (clear === null) {
      clear = pick(foggyTruths, rng);
    }

    foggy = pick(foggyTruths, rng);
  } else {
    // Possessed players get false clues 55% of the time (independently for each clue).
    // Clear clue: use the old logic (pick from all candidates).
    const clearCandidates = candidates(receiver, state, false);
    const clearTruths = clearCandidates.filter((c) => isTrue(c, state));
    const clearLies = clearCandidates.filter((c) => !isTrue(c, state));

    if (clearLies.length > 0 && rng() < 0.55) {
      clear = pick(clearLies, rng);
    } else {
      clear = pick(clearTruths, rng);
    }

    if (foggyLies.length > 0 && rng() < 0.55) {
      foggy = pick(foggyLies, rng);
    } else {
      foggy = pick(foggyTruths, rng);
    }
  }

  // Fallback: if a clue could not be generated, use a true clue from the other category.
  if (clear === null) {
    const clearCandidates = candidates(receiver, state, false);
    const clearTruths = clearCandidates.filter((c) => isTrue(c, state));
    clear =
      pick(clearTruths, rng) ??
      pick(foggyTruths, rng) ??
      ({ kind: 'human', a: (receiver + 1) % state.playerCount } as HushClue);
  }
  if (foggy === null) {
    const clearCandidates = candidates(receiver, state, false);
    const clearTruths = clearCandidates.filter((c) => isTrue(c, state));
    foggy =
      pick(foggyTruths, rng) ??
      pick(clearTruths, rng) ??
      ({ kind: 'human', a: (receiver + 1) % state.playerCount } as HushClue);
  }

  return { clear, foggy };
}

/**
 * Build a sharp 2-seat one-of clue for a Living receiver (R44.4).
 * Returns a clue with exactly 2 seats: one is the Possessed, the other is a random Living seat (not the receiver).
 * Returns null if no such clue can be built (e.g., not enough players).
 *
 * @param receiver - candle index of the receiving player
 * @param state - current game state
 * @param rng - injected RNG function
 * @returns a 2-seat one-of clue, or null if impossible
 *
 * @internal
 */
function makeTwoSeatPointer(
  receiver: number,
  state: GameState,
  rng: RNG
): HushClue | null {
  // Find all alive Possessed seats.
  const possessedSeats: number[] = [];
  for (let i = 0; i < state.playerCount; i += 1) {
    if (
      i !== receiver &&
      !state.banished.has(i) &&
      state.roles[i] === 'Possessed'
    ) {
      possessedSeats.push(i);
    }
  }

  // Find all alive Living seats (not the receiver).
  const livingSeats: number[] = [];
  for (let i = 0; i < state.playerCount; i += 1) {
    if (
      i !== receiver &&
      !state.banished.has(i) &&
      state.roles[i] === 'Living'
    ) {
      livingSeats.push(i);
    }
  }

  // If we don't have at least 1 Possessed and 1 Living, we can't build a 2-seat pointer.
  if (possessedSeats.length === 0 || livingSeats.length === 0) {
    return null;
  }

  // Pick a random Possessed seat.
  const possessedIdx = Math.floor(rng() * possessedSeats.length);
  const possessed = possessedSeats[possessedIdx]!; // eslint-disable-line @typescript-eslint/no-non-null-assertion

  // Pick a random Living seat (not the receiver).
  const livingIdx = Math.floor(rng() * livingSeats.length);
  const living = livingSeats[livingIdx]!; // eslint-disable-line @typescript-eslint/no-non-null-assertion

  // Return a 2-seat one-of with IDs in ascending order.
  return possessed < living
    ? { kind: 'one-of', ids: [possessed, living] }
    : { kind: 'one-of', ids: [living, possessed] };
}

/**
 * Check if a HushClue is factually true about the final roles.
 * Used by the end screen to mark lies.
 *
 * @param clue - the clue to check
 * @param roles - array of final roles (readonly, never mutated)
 * @returns true if the clue is factually correct, false otherwise
 *
 * @example
 * const roles: Role[] = ['Living', 'Possessed', 'Living', 'Living', 'Living'];
 * isClueTrue({ kind: 'human', a: 0 }, roles) // true
 * isClueTrue({ kind: 'human', a: 1 }, roles) // false (seat 1 is Possessed)
 * isClueTrue({ kind: 'one-of', ids: [0, 1] }, roles) // true (at least one of them is Possessed)
 * isClueTrue({ kind: 'one-of', ids: [0, 2] }, roles) // false (neither is Possessed)
 */
export function isClueTrue(clue: HushClue, roles: readonly Role[]): boolean {
  switch (clue.kind) {
    case 'human':
      return roles[clue.a] === 'Living';

    case 'one-of':
      return clue.ids.some((i) => roles[i] === 'Possessed');

    case 'next-to': {
      const n = roles.length;
      const left = (clue.a + n - 1) % n;
      const right = (clue.a + 1) % n;
      return roles[left] === 'Possessed' || roles[right] === 'Possessed';
    }

    case 'same-side':
      return roles[clue.a] === roles[clue.b];
  }
}
