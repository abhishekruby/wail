/**
 * Near-miss detection for Play alone end screen.
 * Returns a string describing a "close call" vote outcome.
 */

import type { Role } from './types.js';

/**
 * i18n strings interface (subset for near-miss).
 * The full Strings interface is in src/ui/i18n/en.ts.
 */
interface NearMissStrings {
  nearMissTied: (name: string) => string;
  nearMissOneVote: (name: string) => string;
  nearMissSawThrough: (name: string) => string;
  nearMissFooled: (name: string) => string;
}

/**
 * Check for near-miss scenarios after a vote.
 * Returns a string if a near-miss applies, null otherwise.
 */
export function nearMiss(
  votes: Map<number, number>, // seat → vote count
  roles: Role[],
  myVote: number | null, // seat I voted for (-1 = abstain, null = was banished)
  myRole: 'Living' | 'Possessed',
  names: string[],
  t: NearMissStrings
): string | null {
  const possessedSeat = roles.findIndex((r) => r === 'Possessed');
  if (possessedSeat === -1) return null;

  const possessedVotes = votes.get(possessedSeat) ?? 0;
  const maxVotes = Math.max(...Array.from(votes.values()));
  const tied = Array.from(votes.entries()).filter(([_, count]) => count === maxVotes);

  // If Possessed was tied for most votes but not chosen
  if (tied.length > 1 && tied.some(([seat]) => seat === possessedSeat)) {
    return t.nearMissTied(names[possessedSeat]!);
  }

  // If Possessed had one vote less than the banished player
  if (possessedVotes === maxVotes - 1 && possessedVotes > 0) {
    return t.nearMissOneVote(names[possessedSeat]!);
  }

  // If I voted correctly but others didn't
  if (myRole === 'Living' && myVote === possessedSeat && possessedVotes < maxVotes) {
    return t.nearMissSawThrough(names[possessedSeat]!);
  }

  // If I was fooled (voted for a Living or abstained)
  if (myRole === 'Living' && myVote !== null && myVote !== -1 && myVote !== possessedSeat) {
    // Check if I voted for a Living (fooled) or voted for another Possessed
    // In either case, if I didn't vote for the primary possessedSeat, I was fooled
    return t.nearMissFooled(names[possessedSeat]!);
  }

  return null;
}
