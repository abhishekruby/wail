/**
 * Part G critical bug test: ghostVoice and other GgwaveModem.create call sites dispose modems.
 * Part G24 update: ghostVoice no longer creates modems (pre-encoded at init time).
 * Tests verify: (1) initAudio encodes once and disposes, (2) ghostVoice plays cached clip.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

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

describe('Part G24: Sound modem disposal', () => {
  beforeEach(() => {
    mockDispose.mockClear();
    mockEncode.mockClear();
    // Reset the module state
    vi.resetModules();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('initAudio encodes Ghost voice once and disposes modem', async () => {
    // Import dynamically after mocks are set up
    const { initAudio } = await import('../../src/ui/sound.js');
    
    // Initialize audio context (should encode and cache)
    await initAudio();
    
    // Assert: encode was called once, dispose was called once
    expect(mockEncode).toHaveBeenCalledTimes(1);
    expect(mockDispose).toHaveBeenCalledTimes(1);
  });

  it('ghostVoice plays cached clip without creating new modems', async () => {
    const { ghostVoice, initAudio } = await import('../../src/ui/sound.js');
    
    // Initialize audio context first (encodes and caches)
    await initAudio();
    
    // Clear counters after init
    mockDispose.mockClear();
    mockEncode.mockClear();
    
    // Call ghostVoice 10 times
    for (let i = 0; i < 10; i++) {
      await ghostVoice(16);
    }
    
    // Assert: no new modems created (encode and dispose should both be 0)
    expect(mockEncode).toHaveBeenCalledTimes(0);
    expect(mockDispose).toHaveBeenCalledTimes(0);
  });

  it('ghostVoice uses fallback clip when encode fails', async () => {
    // Mock encode to fail
    mockEncode.mockReturnValue({ ok: false });
    
    const { ghostVoice, initAudio } = await import('../../src/ui/sound.js');
    await initAudio();
    
    // Assert: encode was attempted once, dispose was called once
    expect(mockEncode).toHaveBeenCalledTimes(1);
    expect(mockDispose).toHaveBeenCalledTimes(1);
    
    // Clear counters
    mockEncode.mockClear();
    mockDispose.mockClear();
    
    // Call ghostVoice (should play fallback, no new modem)
    await ghostVoice(16);
    
    // Assert: no new modem created
    expect(mockEncode).toHaveBeenCalledTimes(0);
    expect(mockDispose).toHaveBeenCalledTimes(0);
  });
});
