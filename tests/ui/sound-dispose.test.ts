/**
 * Part G critical bug test: ghostVoice and other GgwaveModem.create call sites dispose modems.
 * Prevents "RuntimeError: Aborted()" from WASM memory exhaustion.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { GgwaveModem } from '../../src/modem/index.js';

// Mock the modem module to track dispose calls
const mockDispose = vi.fn();
const mockEncode = vi.fn().mockReturnValue({ ok: true, samples: new Float32Array(100) });

vi.mock('../../src/modem/ggwave-modem.js', () => ({
  GgwaveModem: {
    create: vi.fn().mockResolvedValue({
      encode: mockEncode,
      dispose: mockDispose,
    }),
  },
}));

/**
 * Minimal AudioContext stub interface for type safety.
 * Includes only the methods and properties that sound.ts touches on the playSamples path.
 */
interface AudioContextStub {
  sampleRate: number;
  currentTime: number;
  destination: Record<string, unknown>;
  createGain: () => AudioNodeStub;
  createAnalyser: () => AnalyserNodeStub;
  createBuffer: (channels: number, length: number, sampleRate: number) => AudioBufferStub;
  createBufferSource: () => AudioBufferSourceNodeStub;
}

interface AudioNodeStub {
  gain?: { value: number; linearRampToValueAtTime: (value: number, time: number) => void };
  fftSize?: number;
  connect: (dest: unknown) => void;
}

interface AnalyserNodeStub extends AudioNodeStub {
  fftSize: number;
}

interface AudioBufferStub {
  getChannelData: (channel: number) => Float32Array;
  copyToChannel: (source: Float32Array, channel: number) => void;
}

interface AudioBufferSourceNodeStub {
  buffer: AudioBufferStub | null;
  onended: (() => void) | null;
  connect: (dest: unknown) => void;
  start: () => void;
  stop: () => void;
  disconnect: () => void;
}

// Create the stub with all required methods
function createAudioContextStub(): AudioContextStub {
  return {
    sampleRate: 48000,
    currentTime: 0,
    destination: {},
    createGain: () => ({
      gain: { value: 0.9, linearRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    }),
    createAnalyser: () => ({
      fftSize: 256,
      connect: vi.fn(),
    }),
    createBuffer: (channels: number, length: number, sampleRate: number) => {
      const channelData = new Float32Array(length);
      return {
        getChannelData: () => channelData,
        copyToChannel: (source: Float32Array, channel: number) => {
          channelData.set(source);
        },
      };
    },
    createBufferSource: () => {
      const node: AudioBufferSourceNodeStub = {
        buffer: null,
        onended: null,
        connect: vi.fn(),
        start: vi.fn(() => {
          // Schedule onended callback via setTimeout 0 to simulate async completion
          if (node.onended) {
            setTimeout(node.onended, 0);
          }
        }),
        stop: vi.fn(),
        disconnect: vi.fn(),
      };
      return node;
    },
  };
}

// Mock the audio module
vi.mock('../../src/audio/audio-context.js', () => ({
  getAudioContext: () => createAudioContextStub() as unknown as AudioContext, // Single documented cast for the stub
  resumeAudio: vi.fn().mockResolvedValue(undefined),
}));

// Mock the protocol module
vi.mock('../../src/protocol/index.js', () => ({
  buildFrame: vi.fn().mockReturnValue({
    ok: true,
    frame: new Uint8Array(32),
  }),
}));

describe('Part G: Sound modem disposal', () => {
  beforeEach(() => {
    mockDispose.mockClear();
    mockEncode.mockClear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('ghostVoice disposes modem after use', async () => {
    // Import dynamically after mocks are set up
    const { ghostVoice, initAudio } = await import('../../src/ui/sound.js');
    
    // Initialize audio context first
    await initAudio();
    
    // Call ghostVoice once
    await ghostVoice(16);
    
    // Assert: dispose was called exactly once
    expect(mockDispose).toHaveBeenCalledTimes(1);
  });

  it('ghostVoice disposes modem even if playSamples throws', async () => {
    // Mock playSamples to throw
    vi.doMock('../../src/ui/sound.js', async (importOriginal) => {
      const original = await importOriginal<typeof import('../../src/ui/sound.js')>();
      return {
        ...original,
        playSamples: vi.fn().mockRejectedValue(new Error('Audio playback failed')),
      };
    });

    const { ghostVoice, initAudio } = await import('../../src/ui/sound.js');
    await initAudio();

    // Call ghostVoice (it should swallow the error from the try/finally)
    await ghostVoice(16);

    // Assert: dispose was still called (finally block)
    expect(mockDispose).toHaveBeenCalledTimes(1);
  });

  it('ghostVoice can be called multiple times without crashing', async () => {
    const { ghostVoice, initAudio } = await import('../../src/ui/sound.js');
    await initAudio();

    // Call ghostVoice 10 times
    for (let i = 0; i < 10; i++) {
      await ghostVoice(16);
    }

    // Assert: dispose was called 10 times (one per call)
    expect(mockDispose).toHaveBeenCalledTimes(10);
  });
});
