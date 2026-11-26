// HUSH prototype sound (spike): ambient drone, heartbeat, knocks, stings, a jump-scare scream, and the
// Ghost's real voice (Wail frames through the real ggwave modem).
import { buildFrame } from '../src/protocol/index';
import { GgwaveModem } from '../src/modem/ggwave-modem';
import { getAudioContext, resumeAudio } from '../src/audio/audio-context';

let ctx: AudioContext;
let master: GainNode;
let analyser: AnalyserNode | null = null;
let modem: GgwaveModem;
let droneGain: GainNode | null = null;
let speaking = false;
let calm = false;
let vibrateOk = true;
const buf = new Float32Array(2048);
const rnd = (n: number) => Math.floor(Math.random() * n);

export function setCalm(on: boolean): void {
  calm = on;
  if (master) master.gain.value = on ? 0.55 : 0.9;
}
export function vibrate(p: number | number[]): void {
  if (!calm && vibrateOk && 'vibrate' in navigator) navigator.vibrate(p);
}
export function setVibrate(on: boolean): void {
  vibrateOk = on;
}

export async function initAudio(): Promise<void> {
  await resumeAudio();
  ctx = getAudioContext();
  master = ctx.createGain();
  master.gain.value = calm ? 0.55 : 0.9;
  master.connect(ctx.destination);
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.connect(master);
  modem = await GgwaveModem.create({ sampleRate: ctx.sampleRate, speed: 'fast', volume: 25 });
}

/** Loudness of the Ghost's voice right now, 0..1 (drives the orb). */
export function voiceLevel(): number {
  if (!speaking || !analyser) return 0;
  analyser.getFloatTimeDomainData(buf);
  let sum = 0;
  for (const v of buf) sum += v * v;
  return Math.min(1, Math.sqrt(sum / buf.length) * 9);
}

function noise(secs: number): AudioBuffer {
  const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * secs), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

export function startDrone(): void {
  const g = ctx.createGain();
  g.gain.value = 0;
  g.connect(master);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 170;
  lp.Q.value = 5;
  lp.connect(g);
  for (const [f, v] of [[55, 0.5], [55.35, 0.5], [82.7, 0.22]] as const) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    const og = ctx.createGain();
    og.gain.value = v;
    o.connect(og).connect(lp);
    o.start();
  }
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.11;
  const lg = ctx.createGain();
  lg.gain.value = 90;
  lfo.connect(lg).connect(lp.frequency);
  lfo.start();
  const ns = ctx.createBufferSource();
  ns.buffer = noise(2);
  ns.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 420;
  bp.Q.value = 0.6;
  const ng = ctx.createGain();
  ng.gain.value = 0.06;
  ns.connect(bp).connect(ng).connect(g);
  ns.start();
  droneGain = g;
  droneTo(0.2, 3);
}
export function droneTo(lvl: number, secs: number): void {
  if (!droneGain) return;
  const t = ctx.currentTime;
  droneGain.gain.cancelScheduledValues(t);
  droneGain.gain.setValueAtTime(droneGain.gain.value, t);
  droneGain.gain.linearRampToValueAtTime(lvl, t + secs);
}

function thump(at: number, vol: number, from = 72, to = 36): void {
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + 0.2);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
  o.connect(g).connect(master);
  o.start(at);
  o.stop(at + 0.3);
}
export function heartbeat(vol = 0.9): void {
  const t = ctx.currentTime + 0.01;
  thump(t, vol);
  thump(t + 0.21, vol * 0.65);
  vibrate([45, 150, 35]);
}
/** Heartbeats until the returned function is called; bpm() is read before every beat. */
export function heartLoop(bpm: () => number, vol = 0.7): () => void {
  let on = true;
  const beat = () => {
    if (!on) return;
    heartbeat(vol);
    setTimeout(beat, 60000 / bpm());
  };
  beat();
  return () => {
    on = false;
  };
}
export function tick(): void {
  const s = ctx.createBufferSource();
  s.buffer = noise(0.02);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2400 + rnd(1600);
  bp.Q.value = 3;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  s.connect(bp).connect(g).connect(master);
  s.start();
}
export function tone(freq: number, secs: number): void {
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + secs);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + secs + 0.05);
}
export function knock(): void {
  const t = ctx.currentTime;
  thump(t, 1, 140, 60);
  const s = ctx.createBufferSource();
  s.buffer = noise(0.06);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  s.connect(lp).connect(g).connect(master);
  s.start(t);
  vibrate(30);
}
export function botChirp(): void {
  const t = ctx.currentTime;
  for (let k = 0; k < 9; k++) {
    const o = ctx.createOscillator();
    o.frequency.value = 1875 + rnd(14) * 187.5;
    const g = ctx.createGain();
    const s = t + k * 0.05;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(0.07, s + 0.006);
    g.gain.setValueAtTime(0.07, s + 0.044);
    g.gain.linearRampToValueAtTime(0, s + 0.05);
    o.connect(g).connect(master);
    o.start(s);
    o.stop(s + 0.06);
  }
}
export function blow(): void {
  const s = ctx.createBufferSource();
  s.buffer = noise(0.8);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1600, ctx.currentTime);
  lp.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.7);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.35, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.75);
  s.connect(lp).connect(g).connect(master);
  s.start();
}
export function sting(dark: boolean): void {
  const t = ctx.currentTime;
  const boom = ctx.createOscillator();
  boom.frequency.setValueAtTime(dark ? 52 : 98, t);
  boom.frequency.exponentialRampToValueAtTime(dark ? 28 : 65, t + 1.6);
  const bg = ctx.createGain();
  bg.gain.setValueAtTime(0.9, t);
  bg.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
  boom.connect(bg).connect(master);
  boom.start(t);
  boom.stop(t + 1.9);
  const chord = dark ? [233.1, 246.9, 261.6, 311.1] : [261.6, 329.6, 392.0, 523.3];
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = dark ? 1400 : 2600;
  const cg = ctx.createGain();
  cg.gain.setValueAtTime(0.0001, t);
  cg.gain.exponentialRampToValueAtTime(0.12, t + 0.08);
  cg.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
  lp.connect(cg).connect(master);
  for (const f of chord) {
    const o = ctx.createOscillator();
    o.type = dark ? 'sawtooth' : 'triangle';
    o.frequency.value = f;
    o.connect(lp);
    o.start(t);
    o.stop(t + 3);
  }
}
/** Jump scare: a torn, falling shriek. Quieter in calm mode. */
export function scream(): void {
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(calm ? 0.12 : 0.45, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  g.connect(master);
  for (const d of [0, 7, -11]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(1300 + d * 10, t);
    o.frequency.exponentialRampToValueAtTime(140 + d, t + 0.85);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.95);
  }
  const s = ctx.createBufferSource();
  s.buffer = noise(0.9);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(3200, t);
  bp.frequency.exponentialRampToValueAtTime(600, t + 0.8);
  s.connect(bp).connect(g);
  s.start(t);
}

function play(samples: Float32Array): Promise<void> {
  const b = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  b.getChannelData(0).set(samples);
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.connect(analyser!);
  return new Promise((resolve) => {
    src.onended = () => resolve();
    src.start();
  });
}
/** The Ghost speaks: one real Wail frame (12 + bytes) through ggwave. About 1.5 to 2.5 s. */
export async function ghostVoice(bodyBytes: number): Promise<void> {
  speaking = true;
  const built = buildFrame({ type: 1, messageId: rnd(0x10000), seq: 1, body: crypto.getRandomValues(new Uint8Array(bodyBytes)) });
  if (built.ok) {
    const enc = modem.encode(built.frame);
    if (enc.ok) await play(enc.samples);
  }
  speaking = false;
}
