/**
 * Sound module for HUSH (FR4.4)
 * All audio effects and Web Audio initialization.
 */

import { getAudioContext, resumeAudio } from '../audio/audio-context.js';
import { GgwaveModem } from '../modem/ggwave-modem.js';
import { buildFrame } from '../protocol/index.js';

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let analyser: AnalyserNode | null = null;
let playbackAnalyser: AnalyserNode | null = null;
let droneOsc: OscillatorNode | null = null;
let droneGain: GainNode | null = null;
let droneFilter: BiquadFilterNode | null = null;
let calmMode = false;
let vibrateEnabled = true;

/**
 * Pre-encoded Ghost voice samples (cached after first init).
 * Part G24: Encode once at init time, play many times, to avoid WASM memory leaks.
 */
let cachedGhostVoice: Float32Array | null = null;

/**
 * Initialize Web Audio context and nodes.
 * Part G24: Pre-encode the Ghost's voice (or build a fallback clip) after audio is unlocked.
 */
export async function initAudio(): Promise<void> {
  ctx = getAudioContext();
  await resumeAudio();

  masterGain = ctx.createGain();
  masterGain.gain.value = 0.9;
  masterGain.connect(ctx.destination);

  analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.connect(masterGain);

  // Part G24: Pre-encode the Ghost's voice once, cache it
  if (cachedGhostVoice === null) {
    cachedGhostVoice = await encodeGhostVoice();
  }
}

/**
 * Get the audio context (or null if initAudio hasn't been called yet).
 */
export function getAudioCtx(): AudioContext | null {
  return ctx;
}

/**
 * Set calm mode on/off.
 * Calm mode reduces volume to 0.55.
 */
export function setCalm(on: boolean): void {
  calmMode = on;
  if (masterGain) {
    masterGain.gain.value = on ? 0.55 : 0.9;
  }
}

/**
 * Vibrate device (skipped if calm mode is on).
 */
export function vibrate(pattern: number | number[]): void {
  if (!calmMode && vibrateEnabled && navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

/**
 * Enable/disable vibration.
 */
export function setVibrate(on: boolean): void {
  vibrateEnabled = on;
}

/**
 * Start the drone: a 55 Hz sawtooth oscillator with lowpass filter.
 */
export function startDrone(): void {
  if (!ctx || !masterGain) return;

  if (droneOsc) {
    droneOsc.stop();
    droneOsc.disconnect();
  }

  droneOsc = ctx.createOscillator();
  droneOsc.type = 'sawtooth';
  droneOsc.frequency.value = 55;

  droneFilter = ctx.createBiquadFilter();
  droneFilter.type = 'lowpass';
  droneFilter.frequency.value = 400;
  droneFilter.Q.value = 1;

  droneGain = ctx.createGain();
  droneGain.gain.value = 0;

  droneOsc.connect(droneFilter);
  droneFilter.connect(droneGain);
  droneGain.connect(masterGain);

  droneOsc.start();
}

/**
 * Ramp drone gain to a level over time.
 */
export function droneTo(level: number, seconds: number): void {
  if (!ctx || !droneGain) return;
  droneGain.gain.linearRampToValueAtTime(level, ctx.currentTime + seconds);
}

/**
 * Play two kick drum thumps (heartbeat).
 */
export function heartbeat(vol = 0.9): void {
  if (!ctx || !masterGain) return;

  const kick = (delay: number) => {
    // ctx and masterGain checked above, non-null in this scope
    const osc = ctx!.createOscillator();
    osc.frequency.setValueAtTime(150, ctx!.currentTime + delay);
    osc.frequency.exponentialRampToValueAtTime(
      0.01,
      ctx!.currentTime + delay + 0.5
    );

    const gain = ctx!.createGain();
    gain.gain.setValueAtTime(vol, ctx!.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(
      0.01,
      ctx!.currentTime + delay + 0.5
    );

    osc.connect(gain);
    gain.connect(masterGain!);

    osc.start(ctx!.currentTime + delay);
    osc.stop(ctx!.currentTime + delay + 0.5);
  };

  kick(0);
  kick(0.15);
}

/**
 * Looping heartbeat at a given BPM.
 * Returns a stop function.
 */
export function heartLoop(bpm: () => number, vol = 0.7): () => void {
  let running = true;
  let timeoutId: number | undefined;

  const loop = () => {
    if (!running) return;
    heartbeat(vol);
    const ms = (60_000 / bpm()) * 2; // 2 beats per heartbeat
    timeoutId = window.setTimeout(loop, ms);
  };

  loop();

  return () => {
    running = false;
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  };
}

/**
 * Play a tone (triangle oscillator).
 */
export function tone(freq: number, duration: number): void {
  if (!ctx || !masterGain) return;

  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = freq;

  const gain = ctx.createGain();
  gain.gain.value = 0.3;

  osc.connect(gain);
  gain.connect(masterGain);

  osc.start();
  osc.stop(ctx.currentTime + duration / 1000);
}

/**
 * Play a knock sound (kick drum + filtered noise).
 */
export function knock(): void {
  if (!ctx || !masterGain) return;

  // Kick drum component
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(80, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.6, ctx.currentTime);
  oscGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);

  osc.connect(oscGain);
  oscGain.connect(masterGain);

  osc.start();
  osc.stop(ctx.currentTime + 0.08);

  // Filtered noise component
  const bufferSize = ctx.sampleRate * 0.08;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'lowpass';
  noiseFilter.frequency.value = 180;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.15, ctx.currentTime);
  noiseGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);

  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(masterGain);

  noise.start();
}

/**
 * Play a tick sound (bandpass-filtered noise burst).
 */
export function tick(): void {
  if (!ctx || !masterGain) return;

  const bufferSize = ctx.sampleRate * 0.03;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2200;
  filter.Q.value = 2;

  const gain = ctx.createGain();
  gain.gain.value = 0.18;

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);

  noise.start();
}

/**
 * Pre-encode the Ghost's voice at init time.
 * Part G24: Encode once with a temporary modem, cache the samples.
 * If encoding fails, build a fallback clip with plain Web Audio.
 */
async function encodeGhostVoice(): Promise<Float32Array> {
  if (!ctx) return new Float32Array(0);

  // Try to encode random bytes through ggwave
  try {
    const bytes = new Uint8Array(16);
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }

    const frameResult = buildFrame({
      type: 1,
      messageId: Math.floor(Math.random() * 65536),
      seq: 1,
      body: bytes,
    });

    if (!frameResult.ok) {
      // Frame build failed, use fallback
      return buildFallbackGhostVoice();
    }

    const modem = await GgwaveModem.create({
      sampleRate: ctx.sampleRate,
      speed: 'normal',
      volume: 10,
    });

    try {
      const encoded = modem.encode(frameResult.frame);
      if (!encoded.ok) {
        // Encode failed, use fallback
        return buildFallbackGhostVoice();
      }
      // Success: cache the encoded samples
      return new Float32Array(encoded.samples);
    } finally {
      modem.dispose();
    }
  } catch (err) {
    // WASM error or any other failure: use fallback
    console.warn('Ghost voice encode failed, using Web Audio fallback:', err);
    return buildFallbackGhostVoice();
  }
}

/**
 * Build a fallback Ghost voice clip with plain Web Audio (no WASM).
 * Part G24: A short burst of rapidly changing sine tones in the 1.8-4.5 kHz band.
 */
function buildFallbackGhostVoice(): Float32Array {
  if (!ctx) return new Float32Array(0);

  const duration = 1.2; // seconds
  const toneLength = 0.06; // 60 ms per tone
  const minFreq = 1800;
  const maxFreq = 4500;
  const sampleRate = ctx.sampleRate;
  const totalSamples = Math.floor(duration * sampleRate);
  const samples = new Float32Array(totalSamples);

  let time = 0;
  while (time < duration) {
    // Random frequency in the modem band
    const freq = minFreq + Math.random() * (maxFreq - minFreq);
    const startSample = Math.floor(time * sampleRate);
    const endSample = Math.min(
      Math.floor((time + toneLength) * sampleRate),
      totalSamples
    );

    // Gentle envelope: fade in first 20%, fade out last 20%
    for (let i = startSample; i < endSample; i++) {
      const t = (i / sampleRate) - time;
      const phase = 2 * Math.PI * freq * t;
      let envelope = 1.0;
      const relT = t / toneLength;
      if (relT < 0.2) {
        envelope = relT / 0.2; // fade in
      } else if (relT > 0.8) {
        envelope = (1.0 - relT) / 0.2; // fade out
      }
      samples[i] = Math.sin(phase) * envelope * 0.3;
    }

    time += toneLength;
  }

  return samples;
}

/**
 * Play the Ghost's voice: pre-encoded samples cached at init time.
 * Part G24: No longer creates a modem; just plays the cached clip.
 * bodyBytes parameter is ignored (kept for backward compatibility).
 */
export async function ghostVoice(_bodyBytes: number): Promise<void> {
  if (!ctx || !cachedGhostVoice) return;
  await playSamples(cachedGhostVoice);
}

/**
 * Blow out a candle (lowpass-filtered noise fade).
 */
export function blow(): void {
  if (!ctx || !masterGain) return;

  const bufferSize = ctx.sampleRate * 0.6;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 300;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.2, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);

  noise.start();
}

/**
 * Play a chord sting.
 * Dark: minor chord with bass (red reveal).
 * Bright: major chord with high notes (green reveal).
 */
export function sting(dark: boolean): void {
  if (!ctx || !masterGain) return;

  const freqs = dark
    ? [110, 131, 165, 220] // A2, C3, E3, A3 (minor)
    : [220, 277, 330, 440]; // A3, C#4, E4, A4 (major)

  for (const freq of freqs) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.2);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start();
    osc.stop(ctx.currentTime + 1.2);
  }
}

/**
 * Play a falling scream (1300 Hz → 140 Hz sawtooth + noise).
 */
export function scream(): void {
  if (!ctx || !masterGain) return;

  const duration = 1.4;

  // Sawtooth component
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(1300, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(
    140,
    ctx.currentTime + duration
  );

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.25, ctx.currentTime);
  oscGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

  osc.connect(oscGain);
  oscGain.connect(masterGain);

  osc.start();
  osc.stop(ctx.currentTime + duration);

  // Noise component
  const bufferSize = ctx.sampleRate * duration;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.value = 800;
  noiseFilter.Q.value = 1;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.1, ctx.currentTime);
  noiseGain.gain.exponentialRampToValueAtTime(
    0.01,
    ctx.currentTime + duration
  );

  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(masterGain);

  noise.start();
}

/**
 * Get current voice level (0–1) from analyser.
 * Drives the orb pulse.
 */
export function voiceLevel(): number {
  if (!analyser) return 0;

  const buffer = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(buffer);

  let sum = 0;
  for (let i = 0; i < buffer.length; i++) {
    sum += buffer[i]!;
  }

  const avg = sum / buffer.length / 255;
  return Math.min(1, avg * 2.5);
}

/**
 * Get the playback analyser (or null if not active).
 * Used by HushOverlay to draw the live spectrogram.
 */
export function getPlaybackAnalyser(): AnalyserNode | null {
  return playbackAnalyser;
}

/**
 * Play audio samples through Web Audio.
 * Returns a promise that resolves when playback ends.
 * Connects through a playback analyser for visualization.
 */
export async function playSamples(samples: Float32Array): Promise<void> {
  if (!ctx || !masterGain) return;

  // Copy to ensure we have ArrayBuffer (not ArrayBufferLike like SharedArrayBuffer)
  const safeSamples = new Float32Array(samples);
  
  const buffer = ctx.createBuffer(1, safeSamples.length, ctx.sampleRate);
  buffer.copyToChannel(safeSamples, 0);

  // Create a playback analyser for this playback.
  playbackAnalyser = ctx.createAnalyser();
  playbackAnalyser.fftSize = 2048; // Task 32-33 fix 3: use 2048 for better frequency resolution

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(playbackAnalyser);
  playbackAnalyser.connect(masterGain);

  return new Promise<void>((resolve) => {
    source.onended = () => {
      playbackAnalyser = null;
      resolve();
    };
    source.start();
  });
}

/**
 * Low ambient drone for title screen (FR12).
 * Two sine oscillators at 55 Hz and 82.5 Hz.
 * Uses the shared AudioContext from getAudioCtx().
 * Returns start and stop functions.
 */
export function lowDrone(): { start: () => void; stop: () => void } {
  const audioCtx = getAudioCtx();
  if (!audioCtx || !masterGain) return { start: () => {}, stop: () => {} };

  const gain = audioCtx.createGain();
  gain.gain.value = 0;
  gain.connect(masterGain);

  const osc1 = audioCtx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.value = 55; // A1
  osc1.connect(gain);

  const osc2 = audioCtx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.value = 82.5; // E2
  osc2.connect(gain);

  return {
    start() {
      osc1.start();
      osc2.start();
      gain.gain.linearRampToValueAtTime(0.03, audioCtx.currentTime + 2);
    },
    stop() {
      gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 1);
      setTimeout(() => {
        try {
          osc1.stop();
          osc2.stop();
          osc1.disconnect();
          osc2.disconnect();
          gain.disconnect();
        } catch {
          // Already stopped or disconnected
        }
      }, 1100);
    },
  };
}

/**
 * Task 21: Speeding heartbeat for reveal cinematic.
 * Three low-pitched thumps with rising pitch over 2 seconds.
 * 1st beat at 60 Hz (0.9 Hz rate), 2nd at 70 Hz (1.2 Hz rate), 3rd at 80 Hz (1.5 Hz rate).
 */
export function speedingHeartbeat(): void {
  if (!ctx || !masterGain) return;

  const thump = (freq: number, delay: number) => {
    // ctx and masterGain checked above, non-null in this scope
    const osc = ctx!.createOscillator();
    osc.frequency.setValueAtTime(freq, ctx!.currentTime + delay);
    osc.frequency.exponentialRampToValueAtTime(
      0.01,
      ctx!.currentTime + delay + 0.4
    );

    const gain = ctx!.createGain();
    gain.gain.setValueAtTime(0.8, ctx!.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(
      0.01,
      ctx!.currentTime + delay + 0.4
    );

    osc.connect(gain);
    gain.connect(masterGain!);

    osc.start(ctx!.currentTime + delay);
    osc.stop(ctx!.currentTime + delay + 0.4);
  };

  // 3 beats over ~2 seconds with rising pitch
  thump(60, 0);     // 1st beat at 0s
  thump(70, 0.7);   // 2nd beat at 0.7s
  thump(80, 1.4);   // 3rd beat at 1.4s
}
