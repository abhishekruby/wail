/**
 * Test: play-alone ritual data shapes (Part G critical bug fix).
 * 
 * This test ensures that for every ChallengeType, the 'challenge-start' event
 * emitted by the Play alone controller has the same shape generateRitual produces.
 * 
 * Before Part G: runChallenge had its own if/else chain that was never updated for
 * 'riddle' and 'sequence', causing crashes when SequencePlay/RiddlePlay tried to
 * read data.items or data.choices on WispsData.
 * 
 * Fix: runChallenge now calls generateRitual(kind, night, rng), which handles all 9
 * ritual types. This test verifies that the data shapes match, so a new ritual type
 * can never be missed again.
 */

import { describe, it, expect } from 'vitest';
import { PlayAloneController } from '../../src/app/play-alone.js';
import { seededRNG } from '../../src/game/rng.js';
import { generateRitual } from '../../src/game/challenges.js';
import type { ChallengeType } from '../../src/game/types.js';

/**
 * Helper: auto-acknowledge all gates for a controller (copied from R26.play-alone.test.ts).
 */
function autoAck(c: PlayAloneController): void {
  c.on('roles-assigned', () => {
    setTimeout(() => c.acknowledge(), 10);
  });
  c.on('challenge-result', () => {
    setTimeout(() => c.acknowledge(), 10);
  });
  c.on('clue-ready', () => {
    setTimeout(() => c.acknowledge(), 10);
  });
  c.on('votes-tally', () => {
    setTimeout(() => c.acknowledge(), 10);
  });
  c.on('reveal', () => {
    setTimeout(() => c.acknowledge(), 10);
  });
}

describe('Play alone ritual data shapes (Part G critical bug fix)', () => {
  it('every ritual kind appears in rotation, data shape matches generateRitual', async () => {
    // Collect challenge-start events across multiple games
    const seenKinds = new Set<ChallengeType>();
    const dataShapesByKind = new Map<ChallengeType, Array<{ kind: ChallengeType; data: any }>>();

    // Run games with well-spread seeds until we see all ritual kinds in pickRitual's rotation
    // Rotation: riddle, sequence, spell, flame, lying, knocks (6 kinds)
    const expectedKinds: ChallengeType[] = ['riddle', 'sequence', 'spell', 'flame', 'lying', 'knocks'];
    
    // Use well-spread seeds: seed = 1 + i * 104729 for i in 0..N-1
    // This avoids the Lehmer RNG problem where small consecutive seeds produce nearly equal tiny outputs
    // and pickRitual keeps choosing the same few rituals (measured: seeds 1-20 → knocks never appeared)
    const maxGames = 60;
    let gamesPlayed = 0;
    
    for (let i = 0; i < maxGames; i++) {
      const seed = 1 + i * 104729;
      const rng = seededRNG(seed);
      const controller = new PlayAloneController({
        rng,
        wait: () => Promise.resolve(),
        fast: true,
      });

      autoAck(controller);

      let challengeEvents: Array<{ kind: ChallengeType; data: any }> = [];

      controller.on('challenge-start', (e) => {
        challengeEvents.push({ kind: e.kind, data: e.data });
        seenKinds.add(e.kind);
        // Auto-submit win
        setTimeout(() => controller.submitChallenge(true), 0);
      });

      controller.on('vote-start', () => {
        setTimeout(() => controller.submitVote(1), 0);
      });

      await controller.start();
      gamesPlayed++;

      // Store events from this game
      for (const event of challengeEvents) {
        if (!dataShapesByKind.has(event.kind)) {
          dataShapesByKind.set(event.kind, []);
        }
        dataShapesByKind.get(event.kind)!.push(event);
      }

      controller.dispose();

      // Stop early if we've seen all expected kinds
      if (expectedKinds.every(k => seenKinds.has(k))) {
        break;
      }
    }

    // Assert: every kind in rotation appeared at least once (within 60 games)
    for (const kind of expectedKinds) {
      expect(seenKinds.has(kind), `Expected to see ${kind} in rotation after ${gamesPlayed} games`).toBe(true);
    }

    // For each kind we saw, verify data shape matches generateRitual's output
    for (const [kind, events] of dataShapesByKind.entries()) {
      for (const event of events) {
        const { data } = event;
        
        // Generate reference data with the same kind, night=1, seed=1
        const referenceData = generateRitual(kind, 1, seededRNG(1));
        
        // Compare keys (shape check)
        const dataKeys = Object.keys(data).sort();
        const refKeys = Object.keys(referenceData).sort();
        
        expect(dataKeys, `${kind} data keys should match generateRitual output`).toEqual(refKeys);
        
        // Type checks for arrays and primitives
        if (kind === 'sequence') {
          expect(Array.isArray(data.items), `${kind}.items should be array`).toBe(true);
          expect(Array.isArray(data.choices), `${kind}.choices should be array`).toBe(true);
          expect(data.choices.length, `${kind}.choices should have 4 items`).toBe(4);
        } else if (kind === 'riddle') {
          expect(typeof data.question, `${kind}.question should be string`).toBe('string');
          expect(Array.isArray(data.choices), `${kind}.choices should be array`).toBe(true);
          expect(data.choices.length, `${kind}.choices should have 4 items`).toBe(4);
          expect(typeof data.answer, `${kind}.answer should be number`).toBe('number');
        } else if (kind === 'spell') {
          expect(typeof data.word, `${kind}.word should be string`).toBe('string');
          expect(Array.isArray(data.letters), `${kind}.letters should be array`).toBe(true);
        } else if (kind === 'flame') {
          expect(typeof data.gusts, `${kind}.gusts should be number`).toBe('number');
        } else if (kind === 'sigil') {
          expect(Array.isArray(data.path), `${kind}.path should be array`).toBe(true);
          expect(typeof data.tolerance, `${kind}.tolerance should be number`).toBe('number');
        } else if (kind === 'lying') {
          expect(typeof data.count, `${kind}.count should be number`).toBe('number');
          expect(typeof data.liar, `${kind}.liar should be number`).toBe('number');
        } else if (kind === 'wisps') {
          expect(typeof data.pale, `${kind}.pale should be number`).toBe('number');
          expect(typeof data.red, `${kind}.red should be number`).toBe('number');
        } else if (kind === 'knocks') {
          expect(typeof data.count, `${kind}.count should be number`).toBe('number');
        } else if (kind === 'song') {
          expect(Array.isArray(data.sequence), `${kind}.sequence should be array`).toBe(true);
        }
      }
    }
  });
});
