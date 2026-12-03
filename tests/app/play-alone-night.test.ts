import { describe, it, expect } from 'vitest';
import { PlayAloneController } from '../../src/app/play-alone.js';
import type { Event } from '../../src/game/types.js';

describe('play-alone night-based events', () => {
  const wait = (ms: number) => Promise.resolve();
  let seededValue = 0.5;
  const rng = () => seededValue;

  /**
   * Helper: wait for first 'event' emission, then dispose controller and resolve.
   * Rejects after 20s if no event is emitted.
   */
  function waitForEvent(controller: PlayAloneController): Promise<Event | null> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('No event emitted within 20s'));
      }, 20000);

      const handler = (data: { event: Event | null }) => {
        clearTimeout(timeout);
        controller.dispose();
        resolve(data.event);
      };

      controller.on('event', handler);
    });
  }

  it('night 1 has no event', async () => {
    seededValue = 0.5;
    const controller = new PlayAloneController({
      rng,
      wait,
      fast: true,
      night: 1,
      lang: 'en',
    });

    controller.on('roles-assigned', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('clue-ready', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('reveal', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(false), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    const startPromise = controller.start();
    const eventReceived = await waitForEvent(controller);
    await startPromise.catch(() => {});

    expect(eventReceived).toBe(null);
  });

  it('night 2 has blackout', async () => {
    seededValue = 0.5;
    const controller = new PlayAloneController({
      rng,
      wait,
      fast: true,
      night: 2,
      lang: 'en',
    });

    controller.on('roles-assigned', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('clue-ready', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('reveal', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(false), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    const startPromise = controller.start();
    const eventReceived = await waitForEvent(controller);
    await startPromise.catch(() => {});

    expect(eventReceived).toBe('blackout');
  });

  it('night 3 has double', async () => {
    seededValue = 0.5;
    const controller = new PlayAloneController({
      rng,
      wait,
      fast: true,
      night: 3,
      lang: 'en',
    });

    controller.on('roles-assigned', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('clue-ready', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('reveal', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(false), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    const startPromise = controller.start();
    const eventReceived = await waitForEvent(controller);
    await startPromise.catch(() => {});

    expect(eventReceived).toBe('double');
  });

  it('night 4 has silence', async () => {
    seededValue = 0.5;
    const controller = new PlayAloneController({
      rng,
      wait,
      fast: true,
      night: 4,
      lang: 'en',
    });

    controller.on('roles-assigned', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('clue-ready', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('reveal', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(false), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    const startPromise = controller.start();
    const eventReceived = await waitForEvent(controller);
    await startPromise.catch(() => {});

    expect(eventReceived).toBe('silence');
  });

  it('night 5+ uses pickEvent', async () => {
    seededValue = 0.5;
    const controller = new PlayAloneController({
      rng,
      wait,
      fast: true,
      night: 5,
      lang: 'en',
    });

    controller.on('roles-assigned', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('clue-ready', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('reveal', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(false), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    const startPromise = controller.start();
    const eventReceived = await waitForEvent(controller);
    await startPromise.catch(() => {});

    // For night 5+, pickEvent is called, which may return any event or null
    expect(['blackout', 'truth', 'double', 'silence', null]).toContain(eventReceived);
  });

  it('forcedEvent overrides night for round 1', async () => {
    seededValue = 0.5;
    const controller = new PlayAloneController({
      rng,
      wait,
      fast: true,
      night: 1,
      forcedEvent: 'blackout',
      lang: 'en',
    });

    controller.on('roles-assigned', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('clue-ready', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('reveal', () => {
      setTimeout(() => controller.acknowledge(), 10);
    });

    controller.on('challenge-start', () => {
      setTimeout(() => controller.submitChallenge(false), 10);
    });

    controller.on('vote-start', () => {
      setTimeout(() => controller.submitVote(1), 10);
    });

    const startPromise = controller.start();
    const eventReceived = await waitForEvent(controller);
    await startPromise.catch(() => {});

    expect(eventReceived).toBe('blackout');
  });
});
