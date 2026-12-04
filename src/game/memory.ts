/**
 * Memory module for Play alone replay hooks.
 * Tracks game history across sessions to personalize greetings and show progress.
 */

export interface Memory {
  nights: number;
  lastWinner: 'living' | 'possessed' | null;
  lastRole: 'Living' | 'Possessed' | null;
  lastVotedFor: number | null; // seat voted for (-1 = abstain, null = was banished)
  lastPossessed: number | null; // seat of the Possessed
  lastFooled: boolean; // true if voted for Living or did not vote for Possessed
  streak: number; // win streak for the same side
  humanWins: number;
  ghostWins: number;
  lastGreeting: string; // last greeting shown (avoid repeats)
}

/**
 * Returns the default memory state.
 */
export function defaultMemory(): Memory {
  return {
    nights: 0,
    lastWinner: null,
    lastRole: null,
    lastVotedFor: null,
    lastPossessed: null,
    lastFooled: false,
    streak: 0,
    humanWins: 0,
    ghostWins: 0,
    lastGreeting: '',
  };
}

/**
 * Load memory from storage.
 * Returns default memory if key is missing, corrupt, or invalid.
 * Never throws.
 */
export function loadMemory(get: (k: string) => string | null): Memory {
  try {
    const raw = get('hush.memory.v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      // Validate required fields
      if (
        typeof parsed.nights === 'number' &&
        typeof parsed.humanWins === 'number' &&
        typeof parsed.ghostWins === 'number' &&
        typeof parsed.streak === 'number'
      ) {
        return { ...defaultMemory(), ...parsed };
      }
    }
  } catch {
    // Parse failed, return default
  }
  return defaultMemory();
}

/**
 * Save memory to storage.
 * Catches and ignores errors (e.g., localStorage full or private mode).
 */
export function saveMemory(memory: Memory, set: (k: string, v: string) => void): void {
  try {
    set('hush.memory.v1', JSON.stringify(memory));
  } catch {
    // localStorage full or private mode, ignore
  }
}

/**
 * Update memory after a game.
 * Increments nights, updates lastWinner, lastRole, lastVotedFor, lastPossessed, lastFooled,
 * streak (increments if same side won, else resets to 0), humanWins/ghostWins, and lastGreeting.
 */
export function updateMemory(
  memory: Memory,
  winner: 'living' | 'possessed',
  myRole: 'Living' | 'Possessed',
  myVote: number | null,
  possessedSeat: number,
  greeting: string
): Memory {
  const myVotedFor = myVote ?? -1; // -1 = abstain or was banished
  const fooled = myRole === 'Living' && (myVotedFor === -1 || myVote !== possessedSeat);
  const sameSideWon =
    (winner === 'living' && myRole === 'Living') ||
    (winner === 'possessed' && myRole === 'Possessed');

  return {
    nights: memory.nights + 1,
    lastWinner: winner,
    lastRole: myRole,
    lastVotedFor: myVotedFor,
    lastPossessed: possessedSeat,
    lastFooled: fooled,
    streak: sameSideWon ? memory.streak + 1 : 0,
    humanWins: memory.humanWins + (winner === 'living' ? 1 : 0),
    ghostWins: memory.ghostWins + (winner === 'possessed' ? 1 : 0),
    lastGreeting: greeting,
  };
}

/**
 * Calculate end-of-night memory update (G17 test extraction).
 * Pure function used by EndScreen.tsx in a useMemo to prevent double-counting.
 * Returns updated memory without side effects.
 */
export function endOfNightMemory(
  loadedMemory: Memory,
  winner: 'living' | 'possessed',
  myRole: 'Living' | 'Possessed',
  myVote: number | null,
  possessedSeat: number,
  greeting: string
): Memory {
  return updateMemory(loadedMemory, winner, myRole, myVote, possessedSeat, greeting);
}
