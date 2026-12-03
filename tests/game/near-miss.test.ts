import { describe, it, expect } from 'vitest';
import { nearMiss } from '../../src/game/near-miss.js';
import type { Role } from '../../src/game/types.js';

describe('near-miss', () => {
  const names = ['You', 'Alice', 'Bob', 'Charlie', 'Dana'];
  
  const mockT = {
    nearMissTied: (name: string) => `${name} was tied for most votes.`,
    nearMissOneVote: (name: string) => `One vote from catching ${name}.`,
    nearMissSawThrough: (name: string) => `You saw through ${name}. The others didn't listen.`,
    nearMissFooled: (name: string) => `You were fooled by ${name}.`,
  };

  it('returns null if no Possessed in roles', () => {
    const roles: Role[] = ['Living', 'Living', 'Living', 'Living', 'Living'];
    const votes = new Map([[0, 2], [1, 1]]);
    const result = nearMiss(votes, roles, 0, 'Living', names, mockT);
    expect(result).toBeNull();
  });

  it('detects Possessed tied for most votes', () => {
    const roles: Role[] = ['Living', 'Living', 'Possessed', 'Living', 'Living'];
    const votes = new Map([[0, 2], [2, 2], [1, 1]]);
    const result = nearMiss(votes, roles, 0, 'Living', names, mockT);
    expect(result).toBe('Bob was tied for most votes.');
  });

  it('detects Possessed one vote away', () => {
    const roles: Role[] = ['Living', 'Living', 'Possessed', 'Living', 'Living'];
    const votes = new Map([[0, 3], [2, 2], [1, 1]]);
    const result = nearMiss(votes, roles, 2, 'Living', names, mockT);
    expect(result).toBe('One vote from catching Bob.');
  });

  it('detects human saw through but others didn\'t', () => {
    const roles: Role[] = ['Living', 'Living', 'Possessed', 'Living', 'Living'];
    const votes = new Map([[1, 3], [2, 1]]);
    const result = nearMiss(votes, roles, 2, 'Living', names, mockT);
    expect(result).toBe('You saw through Bob. The others didn\'t listen.');
  });

  it('detects human was fooled (voted for Living)', () => {
    const roles: Role[] = ['Living', 'Living', 'Possessed', 'Living', 'Living'];
    const votes = new Map([[1, 3], [2, 1]]);
    const result = nearMiss(votes, roles, 1, 'Living', names, mockT);
    expect(result).toBe('You were fooled by Bob.');
  });

  it('returns null if no near-miss applies', () => {
    const roles: Role[] = ['Living', 'Living', 'Possessed', 'Living', 'Living'];
    const votes = new Map([[2, 4], [1, 1]]); // Possessed got most votes, was banished
    const result = nearMiss(votes, roles, 2, 'Living', names, mockT);
    expect(result).toBeNull();
  });

  it('returns null if human abstained (vote -1)', () => {
    const roles: Role[] = ['Living', 'Living', 'Possessed', 'Living', 'Living'];
    const votes = new Map([[1, 3], [2, 1]]);
    const result = nearMiss(votes, roles, -1, 'Living', names, mockT);
    expect(result).toBeNull();
  });

  it('returns null if human was banished (vote null)', () => {
    const roles: Role[] = ['Living', 'Living', 'Possessed', 'Living', 'Living'];
    const votes = new Map([[1, 3], [2, 1]]);
    const result = nearMiss(votes, roles, null, 'Living', names, mockT);
    expect(result).toBeNull();
  });

  it('prioritizes tied over one vote away', () => {
    const roles: Role[] = ['Living', 'Living', 'Possessed', 'Living', 'Living'];
    const votes = new Map([[0, 2], [2, 2]]); // Both tied at 2
    const result = nearMiss(votes, roles, 2, 'Living', names, mockT);
    expect(result).toBe('Bob was tied for most votes.');
  });

  it('prioritizes one vote away over saw through', () => {
    const roles: Role[] = ['Living', 'Living', 'Possessed', 'Living', 'Living'];
    const votes = new Map([[0, 3], [2, 2]]); // Possessed one away
    const result = nearMiss(votes, roles, 2, 'Living', names, mockT);
    expect(result).toBe('One vote from catching Bob.');
  });

  it('handles Possessed at seat 0', () => {
    const roles: Role[] = ['Possessed', 'Living', 'Living', 'Living', 'Living'];
    const votes = new Map([[1, 3], [0, 1]]);
    const result = nearMiss(votes, roles, 0, 'Possessed', names, mockT);
    expect(result).toBeNull(); // Human was Possessed, no near-miss for them
  });

  it('detects fooled even if human voted for Possessed but not the right one (edge case with 2 Possessed)', () => {
    // Edge case: if there were 2 Possessed (not in HUSH rules, but test logic)
    // This test just confirms the logic handles roles array correctly
    const roles: Role[] = ['Living', 'Possessed', 'Possessed', 'Living', 'Living'];
    const votes = new Map([[1, 3], [2, 1]]);
    // Human voted for seat 2 (a Possessed), but the function finds the first Possessed at seat 1
    const result = nearMiss(votes, roles, 2, 'Living', names, mockT);
    // The function only checks possessedSeat (first Possessed found)
    // Human voted for 2, possessedSeat is 1, so human voted incorrectly from function's view
    expect(result).toBe('You were fooled by Alice.');
  });
});
