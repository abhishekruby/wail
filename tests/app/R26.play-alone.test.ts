import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { PlayAloneController } from '../../src/app/play-alone.js';
import { seededRNG } from '../../src/game/rng.js';
import type { HushClue } from '../../src/game/types.js';

/**
 * Helper: auto-acknowledge all gates for a controller.
 * Subscribes to 'roles-assigned', 'clue-ready', 'challenge-result', 'votes-tally', and 'reveal' events
 * and calls controller.acknowledge() for each. (R43.3)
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
    // Run multiple games until we see a double event while the human is alive.
    let foundValidDouble = false;
    
    for (let seed = 0; seed < 50; seed++) {
      const rng = seededRNG(seed);
      const controller = new PlayAloneController({
        rng,
        wait: () => Promise.resolve(),
        fast: false,
      });

      autoAck(controller);

      let sawDouble = false;
      let humanOut = false;
      let clueCount = 0;

      controller.on('event', (e) => {
        if (e.event === 'double' && !humanOut) {
          sawDouble = true;
        }
      });

      controller.on('you-are-out', () => {
        humanOut = true;
        sawDouble = false;
      });

      controller.on('challenge-start', () => {
        setTimeout(() => controller.submitChallenge(true), 10);
      });

      controller.on('clue-ready', (e) => {
        if (sawDouble) {
          clueCount = e.clues.length;
        }
      });

      controller.on('vote-start', () => {
        setTimeout(() => controller.submitVote(1), 10);
      });

      await controller.start();

      controller.dispose();

      if (sawDouble) {
        expect(clueCount).toBe(2);
        foundValidDouble = true;
        break;
      }
    }
    
    // Fail if no valid double round was found
    expect(foundValidDouble).toBe(true);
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

  it('frame-heard events arrive in order and passes played between 1-3, message-complete emitted (FR11.2, FR11.3, Part E)', async () => {
    const rng = seededRNG(777);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: false,
    });

    autoAck(controller);

    // Part G defect 3 fix: Track frames per broadcast.
    // The game may have multiple rounds, each with a hush-start and frame-heard events.
    // We need to verify the count for each broadcast separately, not accumulate across the whole game.
    const broadcastBuckets: Array<{ framesPerPass: number; events: Array<{ pass: number; index: number; total: number; ok: boolean }> }> = [];
    let clueReadyTime: number | null = null;
    let lastFrameTime: number | null = null;
    let messageCompleteEmitted = false;
    let messageCompleteTime: number | null = null;

    controller.on('hush-start', (e) => {
      // Push a new bucket for this broadcast
      broadcastBuckets.push({ framesPerPass: e.framesPerPass, events: [] });
    });

    controller.on('frame-heard', (e) => {
      // Push the frame-heard event to the current broadcast bucket
      if (broadcastBuckets.length > 0) {
        broadcastBuckets[broadcastBuckets.length - 1]!.events.push(e);
      }
      lastFrameTime = Date.now();
    });

    controller.on('message-complete', () => {
      messageCompleteEmitted = true;
      messageCompleteTime = Date.now();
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

    // Assert: at least one broadcast happened
    expect(broadcastBuckets.length).toBeGreaterThan(0);

    // For each broadcast, verify frame counts and ordering
    for (const bucket of broadcastBuckets) {
      const { framesPerPass, events } = bucket;

      // Assert: frame-heard events arrived for this broadcast
      expect(events.length).toBeGreaterThan(0);

      // Part E: Assert number of passes played is between 1 and 3
      const maxPass = Math.max(...events.map((e) => e.pass));
      const passesPlayed = maxPass + 1; // passes are 0-indexed
      expect(passesPlayed).toBeGreaterThanOrEqual(1);
      expect(passesPlayed).toBeLessThanOrEqual(3);

      // Part E + Part G defect 3 fix: Assert frame-heard count equals framesPerPass × passesPlayed for this broadcast
      expect(events.length).toBe(framesPerPass * passesPlayed);

      // Part E: Assert frames arrive in order (pass 0, then pass 1, then pass 2)
      for (let i = 1; i < events.length; i += 1) {
        const prev = events[i - 1]!;
        const curr = events[i]!;
        // Pass should not decrease (0, 0, 0, 1, 1, 1, 2, 2, 2 is valid)
        expect(curr.pass).toBeGreaterThanOrEqual(prev.pass);
      }
    }

    // Assert: message-complete was emitted
    expect(messageCompleteEmitted).toBe(true);

    // Assert: message-complete arrives before clue-ready
    if (messageCompleteTime !== null && clueReadyTime !== null) {
      expect(messageCompleteTime).toBeLessThanOrEqual(clueReadyTime);
    }

    // Assert: clue-ready arrives within 100ms of the last frame-heard.
    if (lastFrameTime !== null && clueReadyTime !== null) {
      const delta = clueReadyTime - lastFrameTime;
      expect(delta).toBeLessThanOrEqual(100);
    }

    controller.dispose();
  }, 60_000);

  it('one scream, five secrets: sealed boxes are readable (FR12)', async () => {
    const rng = seededRNG(888);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: false,
    });

    autoAck(controller);

    let firstRoundSealedBoxes: { boxes: Array<{ seat: number; name: string; hex: string }>; opened: boolean } | null = null;
    let clueReadyReceived = false;
    let humanClues: HushClue[] = [];
    let roundNumber = 0;

    controller.on('round-start', () => {
      roundNumber += 1;
    });

    controller.on('sealed-boxes', (e) => {
      // Keep only the FIRST round's sealed-boxes event
      if (roundNumber === 1 && firstRoundSealedBoxes === null) {
        firstRoundSealedBoxes = e;
      }
    });

    controller.on('clue-ready', (e) => {
      if (roundNumber === 1) {
        clueReadyReceived = true;
        humanClues = e.clues;
      }
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(true), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    await controller.start();

    // Assert: sealed-boxes event was emitted for first round
    expect(firstRoundSealedBoxes).not.toBeNull();
    
    // Assert: 5 boxes (one per seat, nobody banished in round 1)
    expect(firstRoundSealedBoxes!.boxes.length).toBe(5);
    
    // Assert: each box has seat, name, and hex
    for (const box of firstRoundSealedBoxes!.boxes) {
      expect(typeof box.seat).toBe('number');
      expect(box.seat).toBeGreaterThanOrEqual(0);
      expect(box.seat).toBeLessThan(5);
      expect(typeof box.name).toBe('string');
      expect(box.name.length).toBeGreaterThan(0);
      expect(typeof box.hex).toBe('string');
      // Hex should be 4 bytes in format "XX XX XX XX"
      expect(box.hex).toMatch(/^[0-9A-F]{2} [0-9A-F]{2} [0-9A-F]{2} [0-9A-F]{2}$/);
    }
    
    // Assert: clue-ready was received in first round
    expect(clueReadyReceived).toBe(true);
    
    controller.dispose();
  }, 60_000);

  it('bot curse does not affect human when seat 0 is not in cursedSeats', async () => {
    // Run over many seeds to find cases where:
    // - A bot curses (cursed: false for human in that round)
    // - Seat 0 is not in cursedSeats (not curser, not neighbor)
    // - Every 'clue-ready' with cursed:false has clues (no 'lost' reason from another's curse)

    let foundBotCurseNotAffectingHuman = false;

    for (let seed = 0; seed < 50; seed++) {
      const rng = seededRNG(seed);
      const controller = new PlayAloneController({
        rng,
        wait: () => Promise.resolve(),
        fast: false,
        forceRole: 'human', // Ensure seat 0 is human, so a bot is Possessed
      });

      autoAck(controller);

      const clueReadyEvents: Array<{
        clues: HushClue[];
        cursed: boolean;
        reason: 'blackout' | 'lost' | null;
      }> = [];

      controller.on('clue-ready', (e) => {
        clueReadyEvents.push({
          clues: e.clues,
          cursed: e.cursed,
          reason: e.reason,
        });
      });

      controller.on('challenge-start', () => {
        setTimeout(() => controller.submitChallenge(true), 10);
      });

      controller.on('vote-start', () => {
        setTimeout(() => controller.submitVote(1), 10);
      });

      await controller.start();

      // Check: for every clue-ready with cursed:false and no blackout, there should be clues (no 'lost' from bot curse)
      for (const event of clueReadyEvents) {
        if (!event.cursed && event.reason !== 'blackout') {
          // Expect clues, not 'lost' reason
          if (event.clues.length > 0 && event.reason === null) {
            foundBotCurseNotAffectingHuman = true;
          } else if (event.reason === 'lost') {
            // This is the bug: human got 'lost' even though cursed:false
            // With the fix, this should never happen
            throw new Error(
              `Bug: seed ${seed} has clue-ready with cursed:false but reason:'lost'. ` +
              `This means bot curse affected human even though seat 0 was not in cursedSeats.`
            );
          }
        }
      }

      controller.dispose();
    }

    // We expect to find at least one case where bot curse happened but didn't affect human
    expect(foundBotCurseNotAffectingHuman).toBe(true);
  }, 120_000);

  it('dispose() after hush-start ends start() without throwing', async () => {
    const rng = seededRNG(555);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: false,
    });

    autoAck(controller);

    let hushStartSeen = false;
    let errorThrown = false;
    const eventsAfterDispose: string[] = [];

    controller.on('hush-start', () => {
      hushStartSeen = true;
      // Dispose right after hush-start
      controller.dispose();
    });

    // Track events that happen after hush-start (should be none after dispose)
    controller.on('hush-end', () => {
      eventsAfterDispose.push('hush-end');
    });
    controller.on('clue-ready', () => {
      eventsAfterDispose.push('clue-ready');
    });
    controller.on('talk-start', () => {
      eventsAfterDispose.push('talk-start');
    });
    controller.on('vote-start', () => {
      eventsAfterDispose.push('vote-start');
    });
    controller.on('reveal', () => {
      eventsAfterDispose.push('reveal');
    });
    controller.on('end', () => {
      eventsAfterDispose.push('end');
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(true), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    try {
      await controller.start();
    } catch (error) {
      errorThrown = true;
    }

    expect(hushStartSeen).toBe(true);
    expect(errorThrown).toBe(false); // Should not throw
    expect(eventsAfterDispose.length).toBe(0); // No events after dispose

    controller.dispose(); // Safe to call again
  }, 60_000);

  it('abstain() lets the round finish when human does not vote (vote timeout)', async () => {
    const rng = seededRNG(333);
    const controller = new PlayAloneController({
      rng,
      wait: () => Promise.resolve(),
      fast: false,
    });

    autoAck(controller);

    let voteStarted = false;
    let humanAbstained = false;
    let roundFinished = false;

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(true), 10);
    });

    controller.on('vote-start', () => {
      voteStarted = true;
      // Call abstain instead of submitVote to simulate timeout
      setTimeout(() => {
        controller.abstain();
        humanAbstained = true;
      }, 10);
    });

    controller.on('reveal', () => {
      roundFinished = true;
    });

    await controller.start();

    expect(voteStarted).toBe(true);
    expect(humanAbstained).toBe(true);
    expect(roundFinished).toBe(true); // Round should still finish even if human abstained

    controller.dispose();
  }, 60_000);
});
