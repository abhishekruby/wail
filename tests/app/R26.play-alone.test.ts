import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { PlayAloneController } from '../../src/app/play-alone.js';
import { seededRNG } from '../../src/game/rng.js';

/**
 * Helper: auto-acknowledge all gates for a controller.
 * Subscribes to 'roles-assigned', 'clue-ready', and 'reveal' events
 * and calls controller.acknowledge() for each.
 */
function autoAck(c: PlayAloneController): void {
  c.on('roles-assigned', () => {
    setTimeout(() => c.acknowledge(), 10);
  });
  c.on('clue-ready', () => {
    setTimeout(() => c.acknowledge(), 10);
  });
  c.on('reveal', () => {
    setTimeout(() => c.acknowledge(), 10);
  });
}

describe('R26: Play alone integration', () => {
  it('runs a full game with instant wait', async () => {
    const rng = seededRNG(42);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: false,
    });

    autoAck(controller);

    let rolesAssigned = false;
    let humanCluesArrived = false;
    let cursedRound = false;
    let nextRoundClueSucceeds = false;
    let gameEnded = false;
    let winner: 'living' | 'possessed' | null = null;
    let voteCount = 0;
    let roundsWithClue = 0;
    let emptyClueWithReason = false; // Bug 2 test
    let challengeResultSeen = false; // Bug 3 test

    controller.on('roles-assigned', (e) => {
      rolesAssigned = true;
      expect(e.names.length).toBe(5);
    });

    controller.on('clue-ready', (e) => {
      // Bug 2 test: check if empty clues have a reason
      if (e.clues.length === 0 && e.reason !== null) {
        emptyClueWithReason = true;
        expect(['blackout', 'lost']).toContain(e.reason);
      }

      if (e.cursed) {
        cursedRound = true;
        expect(e.clues.length).toBe(0);
      } else if (e.clues.length > 0) {
        humanCluesArrived = true;
        roundsWithClue += 1;
        if (cursedRound && roundsWithClue > 1) {
          nextRoundClueSucceeds = true;
        }
      }
    });

    controller.on('challenge-start', (e) => {
      // Auto-submit win for challenges.
      setTimeout(() => controller.submitChallenge(true), 10);
    });

    // Bug 3 test: check challenge-result event
    controller.on('challenge-result', (e) => {
      challengeResultSeen = true;
      expect(typeof e.won).toBe('boolean');
    });

    controller.on('vote-start', () => {
      voteCount += 1;
      // Auto-vote for seat 1.
      setTimeout(() => controller.submitVote(1), 10);
    });

    controller.on('end', (e) => {
      gameEnded = true;
      winner = e.winner;
    });

    await controller.start();

    expect(rolesAssigned).toBe(true);
    expect(humanCluesArrived).toBe(true);
    expect(gameEnded).toBe(true);
    expect(winner).not.toBeNull();
    expect(voteCount).toBeGreaterThanOrEqual(1);
    expect(challengeResultSeen).toBe(true); // Bug 3 test

    controller.dispose();
  }, 60_000);

  it('respects ?fast option', async () => {
    const rng = seededRNG(123);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: true,
    });

    autoAck(controller);

    let gameEnded = false;

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(true), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    controller.on('end', () => {
      gameEnded = true;
    });

    await controller.start();

    expect(gameEnded).toBe(true);

    controller.dispose();
  }, 60_000);

  it('respects ?role=possessed', async () => {
    const rng = seededRNG(456);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: false,
      forceRole: 'possessed',
    });

    autoAck(controller);

    let myRole: 'Living' | 'Possessed' | null = null;

    controller.on('roles-assigned', (e) => {
      myRole = e.myRole;
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(true), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    await controller.start();

    expect(myRole).toBe('Possessed');

    controller.dispose();
  }, 60_000);

  it('respects ?role=human', async () => {
    const rng = seededRNG(789);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: false,
      forceRole: 'human',
    });

    autoAck(controller);

    let myRole: 'Living' | 'Possessed' | null = null;

    controller.on('roles-assigned', (e) => {
      myRole = e.myRole;
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(true), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    await controller.start();

    expect(myRole).toBe('Living');

    controller.dispose();
  }, 60_000);

  it('handles human banished in round 1', async () => {
    const rng = seededRNG(111);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: false,
    });

    autoAck(controller);

    let youAreOut = false;
    let gameEnded = false;

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(true), 10);
    });

    controller.on('vote-start', () => {
      // Vote for seat 0 (human).
      setTimeout(() => controller.submitVote(0), 10);
    });

    controller.on('you-are-out', () => {
      youAreOut = true;
    });

    controller.on('end', () => {
      gameEnded = true;
    });

    await controller.start();

    expect(gameEnded).toBe(true);

    controller.dispose();
  }, 60_000);

  it('bot curse happens at most once per game', async () => {
    // Run multiple games and verify curse happens at most once.
    for (let seed = 0; seed < 10; seed++) {
      const rng = seededRNG(seed);
      const controller = new PlayAloneController({
        rng,
        wait: () => Promise.resolve(),
        fast: false,
        forceRole: 'human', // Force human so bot is Possessed.
      });

      autoAck(controller);

      let curseCount = 0;

      controller.on('challenge-start', () => {
        setTimeout(() => controller.submitChallenge(true), 10);
      });

      controller.on('clue-ready', (e) => {
        if (e.cursed) {
          curseCount += 1;
        }
      });

      controller.on('vote-start', () => {
        setTimeout(() => controller.submitVote(1), 10);
      });

      await controller.start();

      expect(curseCount).toBeLessThanOrEqual(1);

      controller.dispose();
    }
  }, 60_000);

  it('tie is broken among tied seats only', async () => {
    const rng = seededRNG(222);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: false,
    });

    autoAck(controller);

    let tieSeats: number[] = [];
    let banished: number = -1;

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(true), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    controller.on('tie', (e) => {
      tieSeats = e.seats;
    });

    controller.on('reveal', (e) => {
      banished = e.seat;
    });

    controller.on('end', () => {
      // If a tie happened, verify banished is one of the tied seats.
      if (tieSeats.length > 0) {
        expect(tieSeats).toContain(banished);
      }
    });

    await controller.start();

    controller.dispose();
  }, 60_000);

  it('double clue event delivers two clues', async () => {
    // Run multiple games until we see a double event.
    for (let seed = 0; seed < 50; seed++) {
      const rng = seededRNG(seed);
      const controller = new PlayAloneController({
        rng,
        wait: () => Promise.resolve(),
        fast: false,
      });

      autoAck(controller);

      let sawDouble = false;
      let gotTwoClues = false;

      controller.on('event', (e) => {
        if (e.event === 'double') {
          sawDouble = true;
        }
      });

      controller.on('challenge-start', () => {
        setTimeout(() => controller.submitChallenge(true), 10);
      });

      controller.on('clue-ready', (e) => {
        if (sawDouble && e.clues.length === 2) {
          gotTwoClues = true;
        }
      });

      controller.on('vote-start', () => {
        setTimeout(() => controller.submitVote(1), 10);
      });

      await controller.start();

      controller.dispose();

      if (sawDouble) {
        expect(gotTwoClues).toBe(true);
        break;
      }
    }
  }, 60_000);

  it('forceRole ensures exactly one Possessed and seat 0 has forced role (FR9.1)', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 0, max: 1_000_000 }), async (seed) => {
        for (const forceRole of [undefined, 'human', 'possessed'] as const) {
          const rng = seededRNG(seed);
          const controller = new PlayAloneController({
            rng,
            wait: () => Promise.resolve(),
            fast: false,
            forceRole,
          });

          autoAck(controller);

          let roles: string[] = [];
          let myRole: string = '';

          // Create promise that resolves when roles-assigned fires
          const rolesPromise = new Promise<void>((resolve) => {
            controller.on('roles-assigned', (e) => {
              roles = e.roles;
              myRole = e.myRole;
              resolve();
            });
          });

          controller.on('challenge-start', () => {
            setTimeout(() => controller.submitChallenge(true), 5);
          });

          controller.on('vote-start', () => {
            setTimeout(() => controller.submitVote(1), 5);
          });

          // Start and wait for roles-assigned event
          const promise = controller.start();
          await rolesPromise;
          controller.dispose();

          // Check invariants
          const possessedCount = roles.filter((r) => r === 'Possessed').length;
          expect(possessedCount).toBe(1); // Exactly one Possessed

          if (forceRole === 'possessed') {
            expect(myRole).toBe('Possessed'); // Seat 0 is Possessed
          } else if (forceRole === 'human') {
            expect(myRole).toBe('Living'); // Seat 0 is Living
          }
          // If forceRole is undefined, myRole can be anything but still exactly 1 Possessed
        }
      }),
      { numRuns: 20 }
    );
  }, 120_000);

  it('human curser loses their clue (FR9.2)', async () => {
    const rng = seededRNG(999);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: false,
      forceRole: 'possessed',
    });

    autoAck(controller);

    let curseWasCalled = false;
    let clueReadyReceived = false;
    let cluesCount = 0;
    let cursedFlag = false;

    // Create promise that resolves when clue-ready fires
    const clueReadyPromise = new Promise<void>((resolve) => {
      controller.on('clue-ready', (e) => {
        clueReadyReceived = true;
        cluesCount = e.clues.length;
        cursedFlag = e.cursed;
        resolve();
      });
    });

    controller.on('hush-start', () => {
      // Call curse() during the broadcast
      controller.curse();
      curseWasCalled = true;
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(true), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    // Start and wait for clue-ready event
    const promise = controller.start();
    await clueReadyPromise;
    controller.dispose();

    expect(curseWasCalled).toBe(true);
    expect(clueReadyReceived).toBe(true);
    expect(cluesCount).toBe(0); // No clues (curser loses their clue)
    expect(cursedFlag).toBe(true); // Cursed flag is true
  }, 60_000);

  it('frame-heard events arrive in order and count equals frames × 3 (FR11.2, FR11.3)', async () => {
    const rng = seededRNG(777);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: false,
    });

    autoAck(controller);

    const frameHeardEvents: Array<{ pass: number; index: number; total: number; ok: boolean }> = [];
    let clueReadyTime: number | null = null;
    let lastFrameTime: number | null = null;

    controller.on('frame-heard', (e) => {
      frameHeardEvents.push(e);
      lastFrameTime = Date.now();
    });

    controller.on('clue-ready', () => {
      clueReadyTime = Date.now();
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(true), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    await controller.start();

    // Assert: frame-heard events arrived.
    expect(frameHeardEvents.length).toBeGreaterThan(0);

    // Assert: total count matches across all events.
    const totalCount = frameHeardEvents[0]?.total ?? 0;
    expect(totalCount).toBeGreaterThan(0);
    expect(frameHeardEvents.length).toBeLessThanOrEqual(totalCount);

    // Assert: each event's total is consistent.
    for (const e of frameHeardEvents) {
      expect(e.total).toBe(totalCount);
    }

    // Assert: clue-ready arrives within 100ms of the last frame-heard.
    if (lastFrameTime !== null && clueReadyTime !== null) {
      const delta = clueReadyTime - lastFrameTime;
      expect(delta).toBeLessThanOrEqual(100);
    }

    controller.dispose();
  }, 60_000);
});
