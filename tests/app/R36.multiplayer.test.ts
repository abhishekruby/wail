/**
 * R36: Multiplayer with in-memory air simulation.
 * Tests full game with curse and no cross-talk property.
 */

import { describe, it, expect } from 'vitest';
import { GhostController, PlayerController } from '../../src/app/multiplayer.js';
import { seededRNG } from '../../src/game/rng.js';
import type { Role, HushClue } from '../../src/game/types.js';

/**
 * In-memory air simulation: shared audio buffer between phones.
 * Each phone has an air buffer that receives samples from all other phones.
 */
interface Air {
  /** Create audio I/O for a phone with given id. */
  createAudio(id: number): {
    listen: (onSamples: (samples: Float32Array) => void) => Promise<() => void>;
    play: (samples: Float32Array) => Promise<void>;
    wait: (ms: number) => Promise<void>;
    rng: () => number;
    sampleRate: number;
  };
  /** Mix samples from one phone into specific targets. */
  mixInto(fromId: number, toIds: number[], samples: Float32Array): void;
}

/**
 * Create an in-memory air simulation with instant audio delivery.
 */
function createAir(): Air {
  const buffers: Map<number, Float32Array[]> = new Map();
  const listeners: Map<number, (samples: Float32Array) => void> = new Map();

  return {
    createAudio(id: number) {
      buffers.set(id, []);

      return {
        listen: async (onSamples: (samples: Float32Array) => void) => {
          listeners.set(id, onSamples);

          // Process buffered samples immediately whenever listener is set
          const processBuffer = () => {
            const buffer = buffers.get(id);
            if (buffer && buffer.length > 0) {
              const listener = listeners.get(id);
              if (listener) {
                for (const chunk of buffer) {
                  listener(chunk);
                }
                buffer.length = 0; // Clear buffer
              }
            }
          };

          // Process any existing samples immediately
          processBuffer();

          return () => {
            listeners.delete(id);
          };
        },

        play: async (samples: Float32Array) => {
          // Mix into every other phone's air buffer (not into own buffer)
          for (const [otherId, buffer] of buffers.entries()) {
            if (otherId !== id) {
              const listener = listeners.get(otherId);
              if (listener) {
                // Deliver immediately to present listener
                listener(new Float32Array(samples));
              } else {
                // Buffer for later delivery
                buffer.push(new Float32Array(samples));
              }
            }
          }
        },

        wait: () => Promise.resolve(), // Instant wait

        rng: seededRNG(42 + id),

        sampleRate: 48000,
      };
    },

    mixInto(fromId: number, toIds: number[], samples: Float32Array) {
      for (const toId of toIds) {
        if (toId !== fromId) {
          const listener = listeners.get(toId);
          if (listener) {
            // Deliver immediately to present listener
            listener(new Float32Array(samples));
          } else {
            // Buffer for later delivery
            const buffer = buffers.get(toId);
            if (buffer) {
              buffer.push(new Float32Array(samples));
            }
          }
        }
      }
    },
  };
}

describe('R36: Multiplayer with in-memory air', () => {
  it('emits join-progress events (3 passes, in order)', async () => {
    const air = createAir();
    const playerAudio = air.createAudio(1);
    const player = new PlayerController(playerAudio);

    const progressEvents: Array<{ pass: number; total: number }> = [];
    
    player.on('join-progress', (e) => {
      progressEvents.push({ pass: e.pass, total: e.total });
    });

    await player.start();

    // Assert: 3 events, passes 1, 2, 3
    expect(progressEvents.length).toBe(3);
    expect(progressEvents[0]).toEqual({ pass: 1, total: 3 });
    expect(progressEvents[1]).toEqual({ pass: 2, total: 3 });
    expect(progressEvents[2]).toEqual({ pass: 3, total: 3 });

    player.dispose();
  });

  it('dispose() during broadcast stops further play() calls', async () => {
    const air = createAir();

    // Create Ghost
    const ghostAudio = air.createAudio(0);
    const ghost = new GhostController(ghostAudio);

    // Create 4 players
    const players: PlayerController[] = [];
    for (let i = 1; i <= 4; i++) {
      const playerAudio = air.createAudio(i);
      const player = new PlayerController(playerAudio);
      players.push(player);
    }

    // Track play() calls after dispose
    let playCallsAfterDispose = 0;
    let disposeTime = 0;
    const originalPlay = ghostAudio.play;
    ghostAudio.play = async (samples: Float32Array) => {
      if (disposeTime > 0 && Date.now() > disposeTime + 10) {
        playCallsAfterDispose++;
      }
      return originalPlay(samples);
    };

    // Ghost events
    let playerCount = 0;
    ghost.on('join', () => {
      playerCount++;
    });

    // Start Ghost
    await ghost.start();

    // Start each player
    for (const player of players) {
      await player.start();
    }

    // Wait for all 4 joins
    await new Promise<void>((resolve) => {
      const checkJoins = () => {
        if (playerCount === 4) {
          resolve();
        } else {
          setTimeout(checkJoins, 10);
        }
      };
      checkJoins();
    });

    // Begin game
    void ghost.begin();

    // Wait 50ms then dispose
    await new Promise((resolve) => setTimeout(resolve, 50));
    disposeTime = Date.now();
    ghost.dispose();

    // Dispose all players
    for (const player of players) {
      player.dispose();
    }

    // Wait 200ms and check that no play() calls happened after dispose
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Assert: no play() calls after dispose + 10ms grace period
    expect(playCallsAfterDispose).toBe(0);
  });

  it('runs a full game: Ghost drives from awaiting-banish, players see own clear/foggy', async () => {
    const air = createAir();

    // Create Ghost
    const ghostAudio = air.createAudio(0);
    const ghost = new GhostController(ghostAudio);

    // Create 4 players
    const players: PlayerController[] = [];
    const playerRoles: (Role | null)[] = [null, null, null, null];
    const playerCandles: (number | null)[] = [null, null, null, null];
    const playerClues: Array<{ round: number; clear: HushClue[]; foggy: HushClue[] }[]> = [[], [], [], []];

    for (let i = 1; i <= 4; i++) {
      const playerAudio = air.createAudio(i);
      const player = new PlayerController(playerAudio);
      players.push(player);

      // Subscribe to events
      const idx = i - 1;
      player.on('role', (e) => {
        playerRoles[idx] = e.role;
        playerCandles[idx] = e.candle;
      });

      player.on('clue', (e) => {
        playerClues[idx]!.push({ round: e.round, clear: e.clear, foggy: e.foggy });
      });
    }

    // Ghost events
    let playerCount = 0;
    let awaitingBanish = false;
    let gameEnded = false;

    ghost.on('join', () => {
      playerCount++;
    });

    ghost.on('awaiting-banish', (e) => {
      awaitingBanish = true;
      // Find the first Living player and tap them
      const living = e.alive.filter((c) => playerRoles[c] !== 'Possessed');
      if (living.length > 0) {
        ghost.banish(living[0]!);
      }
    });

    ghost.on('end', () => {
      gameEnded = true;
    });

    // Start Ghost
    await ghost.start();

    // Start each player
    for (const player of players) {
      await player.start();
    }

    // Wait for all 4 joins
    await new Promise<void>((resolve) => {
      const checkJoins = () => {
        if (playerCount === 4) {
          resolve();
        } else {
          setTimeout(checkJoins, 10);
        }
      };
      checkJoins();
    });

    // Assert: Ghost received 4 joins
    expect(playerCount).toBe(4);

    // Begin game
    void ghost.begin();

    // Wait for all roles to arrive
    await new Promise<void>((resolve) => {
      const checkRoles = () => {
        if (playerRoles.every((r) => r !== null)) {
          resolve();
        } else {
          setTimeout(checkRoles, 10);
        }
      };
      checkRoles();
    });

    // Assert: each player received a role
    expect(playerRoles.every((r) => r !== null)).toBe(true);

    // Assert: 3 Living, 1 Possessed
    const livingCount = playerRoles.filter((r) => r === 'Living').length;
    const possessedCount = playerRoles.filter((r) => r === 'Possessed').length;
    expect(livingCount).toBe(3);
    expect(possessedCount).toBe(1);

    // Wait for at least one clue to arrive
    await new Promise<void>((resolve) => {
      const checkClues = () => {
        const totalClues = playerClues.reduce((sum, arr) => sum + arr.length, 0);
        if (totalClues > 0) {
          resolve();
        } else {
          setTimeout(checkClues, 10);
        }
      };
      setTimeout(checkClues, 100);
    });

    // Assert: each player's clear and foggy arrays come from that player's own box
    // (Never another player's: no two players should see identical {clear, foggy} pairs)
    const clueSignatures = new Set<string>();
    for (let i = 0; i < 4; i++) {
      const clues = playerClues[i]!;
      if (clues.length > 0) {
        const sig = JSON.stringify({ clear: clues[0]!.clear, foggy: clues[0]!.foggy });
        expect(clueSignatures.has(sig)).toBe(false); // No duplicate
        clueSignatures.add(sig);
      }
    }

    // Wait for awaiting-banish to trigger
    await new Promise<void>((resolve) => {
      const checkBanish = () => {
        if (awaitingBanish) {
          resolve();
        } else {
          setTimeout(checkBanish, 10);
        }
      };
      checkBanish();
    });

    // Assert: Ghost emitted awaiting-banish
    expect(awaitingBanish).toBe(true);

    // Wait for game to end
    await new Promise<void>((resolve) => {
      const checkEnd = () => {
        if (gameEnded) {
          resolve();
        } else {
          setTimeout(checkEnd, 10);
        }
      };
      checkEnd();
    });

    // Assert: game ended
    expect(gameEnded).toBe(true);
  }, 60000);

  // Property over all player counts (4-8) is covered by tests/game/M2.player-isolation.prop.test.ts (fast).
  // This end-to-end test runs the heaviest case (8 players) through the real GgwaveModem once.
  it('no cross-talk: each player sees only their own role and clue', async () => {
    const playerCount = 8;
    const air = createAir();

    // Create Ghost
    const ghostAudio = air.createAudio(0);
    const ghost = new GhostController(ghostAudio);

    // Create 8 players
    const players: PlayerController[] = [];
    const playerRoles: (Role | null)[] = Array(playerCount).fill(null);
    const playerCandles: (number | null)[] = Array(playerCount).fill(null);
    const playerClues: Array<{ clear: HushClue[]; foggy: HushClue[] }[]> = Array(playerCount)
      .fill(null)
      .map(() => []);

    for (let i = 1; i <= playerCount; i++) {
      const playerAudio = air.createAudio(i);
      const player = new PlayerController(playerAudio);
      players.push(player);

      const idx = i - 1;
      player.on('role', (e) => {
        playerRoles[idx] = e.role;
        playerCandles[idx] = e.candle;
      });

      player.on('clue', (e) => {
        playerClues[idx]!.push({ clear: e.clear, foggy: e.foggy });
      });
    }

    let joinsReceived = 0;

    ghost.on('join', () => {
      joinsReceived++;
    });

    // Start Ghost
    await ghost.start();

    // Start each player
    for (const player of players) {
      await player.start();
    }

    // Wait for all joins
    await new Promise<void>((resolve) => {
      const checkJoins = () => {
        if (joinsReceived === playerCount) {
          resolve();
        } else {
          setTimeout(checkJoins, 10);
        }
      };
      checkJoins();
    });

    // Begin game
    void ghost.begin();

    // Wait for all roles to arrive
    await new Promise<void>((resolve) => {
      const checkRoles = () => {
        if (playerRoles.every((r) => r !== null)) {
          resolve();
        } else {
          setTimeout(checkRoles, 10);
        }
      };
      checkRoles();
    });

    // Assert: all players received a role
    expect(playerRoles.every((r) => r !== null)).toBe(true);

    // Assert: each player's candle is unique
    const uniqueCandles = new Set(playerCandles.filter((c) => c !== null));
    expect(uniqueCandles.size).toBe(playerCount);

    // Assert: each player's candle matches their index in the join order
    for (let i = 0; i < playerCount; i++) {
      expect(playerCandles[i]).toBe(i);
    }

    // Wait for at least one clue to arrive (stop after first clue round)
    await new Promise<void>((resolve) => {
      const checkClues = () => {
        const totalClues = playerClues.reduce((sum, arr) => sum + arr.length, 0);
        if (totalClues > 0) {
          resolve();
        } else {
          setTimeout(checkClues, 10);
        }
      };
      setTimeout(checkClues, 100);
    });

    // Assert: each player's clues are different (no two players see identical {clear, foggy} pairs)
    const clueSignatures = new Set<string>();
    for (let i = 0; i < playerCount; i++) {
      const clues = playerClues[i]!;
      if (clues.length > 0) {
        const sig = JSON.stringify({ clear: clues[0]!.clear, foggy: clues[0]!.foggy });
        // No duplicate signatures across players
        if (clueSignatures.has(sig)) {
          throw new Error(`Players ${i} saw duplicate clue signature`);
        }
        clueSignatures.add(sig);
      }
    }

    // Dispose controllers to stop the run after first clue round
    ghost.dispose();
    for (const player of players) {
      player.dispose();
    }
  }, 180000);
});
