// Feel prototype v2 (spike, not product code): "Possessed", one device, you + 4 bots.
// 3D candle-lit table (three.js, built in code: no downloaded models, works offline), the real
// game rules (src/game) and the real modem voice (ggwave). Design reference for Kiro spec 08.
import * as THREE from 'three';
import { buildFrame } from '../src/protocol/index';
import { GgwaveModem } from '../src/modem/ggwave-modem';
import { getAudioContext, resumeAudio } from '../src/audio/audio-context';
import { assignRoles, makeOmen, banish, winner } from '../src/game/rules';
import type { Clue, GameState, Role } from '../src/game/types';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const PACE = new URLSearchParams(location.search).has('fast') ? 0.15 : 1; // ?fast: for testing only
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms * PACE));
const rand = (n: number) => Math.floor(Math.random() * n);

const PLAYERS = 5;
const YOU = 0;
const NAMES = ['You', 'Mia', 'Ravi', 'Sam', 'Lena'];
/** How a player is named in text: "you" for the player, a first name for bots. */
const who = (c: number, capital = true) => (c === YOU ? (capital ? 'You' : 'you') : NAMES[c]!);
const isAre = (c: number) => (c === YOU ? 'are' : 'is');

let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const vibrate = (p: number | number[]) => {
  if (!calm && 'vibrate' in navigator) navigator.vibrate(p);
};

// =====================================================================
// 3D scene
// =====================================================================
const canvas = $<HTMLCanvasElement>('three');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050605);
scene.fog = new THREE.FogExp2(0x050605, 0.075);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
scene.add(new THREE.HemisphereLight(0x1d3325, 0x000000, 0.35));

function radialTexture(stops: [number, string][], size = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function flameTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 92, 2, 32, 80, 60);
  grad.addColorStop(0, 'rgba(255,255,235,1)');
  grad.addColorStop(0.18, 'rgba(255,214,120,1)');
  grad.addColorStop(0.45, 'rgba(255,150,40,0.75)');
  grad.addColorStop(1, 'rgba(255,90,0,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(32, 4);
  g.bezierCurveTo(58, 52, 60, 112, 32, 124);
  g.bezierCurveTo(4, 112, 6, 52, 32, 4);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function tableTexture(): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#21140c';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    g.strokeStyle = `rgba(${60 + rand(40)},${36 + rand(20)},${20 + rand(10)},${0.08 + Math.random() * 0.12})`;
    g.lineWidth = 1 + Math.random() * 3;
    g.beginPath();
    const y = Math.random() * S;
    g.moveTo(0, y);
    g.bezierCurveTo(S * 0.3, y + rand(40) - 20, S * 0.7, y + rand(40) - 20, S, y + rand(30) - 15);
    g.stroke();
  }
  const cx = S / 2;
  g.strokeStyle = 'rgba(214,190,140,0.55)';
  g.lineWidth = 3;
  for (const r of [0.34, 0.4, 0.12]) {
    g.beginPath();
    g.arc(cx, cx, S * r, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = 'rgba(224,200,150,0.7)';
  g.font = `600 ${S * 0.032}px Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < letters.length; i++) {
    const a = (i / letters.length) * Math.PI * 2;
    g.save();
    g.translate(cx + Math.sin(a) * S * 0.37, cx - Math.cos(a) * S * 0.37);
    g.rotate(a);
    g.fillText(letters[i]!, 0, 0);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Table
const TABLE_R = 2.7;
const wood = new THREE.MeshStandardMaterial({ color: 0x24160c, roughness: 0.8 });
const table = new THREE.Mesh(new THREE.CylinderGeometry(TABLE_R, TABLE_R, 0.2, 96), [
  wood,
  new THREE.MeshStandardMaterial({ map: tableTexture(), roughness: 0.75 }),
  wood,
]);
table.position.y = -0.1;
scene.add(table);
const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: 0x0b0907, roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.4;
scene.add(floor);

// Candles
const flameTex = flameTexture();
type Candle = { group: THREE.Group; flame: THREE.Sprite; light: THREE.PointLight; lit: boolean; seed: number; top: THREE.Vector3 };
const candles: Candle[] = [];
for (let i = 0; i < PLAYERS; i++) {
  const th = (i / PLAYERS) * Math.PI * 2;
  const group = new THREE.Group();
  group.position.set(Math.sin(th) * 2.05, 0, Math.cos(th) * 2.05);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.05, 32), new THREE.MeshStandardMaterial({ color: 0x3a3026, metalness: 0.6, roughness: 0.45 }));
  dish.position.y = 0.025;
  const h = 0.5 + (i % 3) * 0.08;
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, h, 24), new THREE.MeshStandardMaterial({ color: 0xeadfc4, roughness: 0.55, emissive: 0x2a1a08, emissiveIntensity: 0.4 }));
  wax.position.y = 0.05 + h / 2;
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  flame.scale.set(0.15, 0.3, 1);
  flame.position.y = 0.05 + h + 0.13;
  const light = new THREE.PointLight(0xffa64d, 0, 6, 2);
  light.position.y = flame.position.y + 0.05;
  group.add(dish, wax, flame, light);
  scene.add(group);
  candles.push({ group, flame, light, lit: false, seed: Math.random() * 100, top: new THREE.Vector3(0, flame.position.y + 0.32, 0) });
}

// Ghost orb
const orbMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x7cff9e, emissiveIntensity: 0.5, roughness: 0.2, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending });
const orb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 48, 48), orbMat);
const glow = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: radialTexture([[0, 'rgba(255,255,255,0.9)'], [0.25, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]),
    color: 0x7cff9e,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0.8,
  }),
);
glow.scale.set(2.2, 2.2, 1);
const orbLight = new THREE.PointLight(0x7cff9e, 2, 9, 2);
const orbGroup = new THREE.Group();
orbGroup.add(orb, glow, orbLight);
orbGroup.position.set(0, 1.25, 0);
scene.add(orbGroup);
const GREEN = new THREE.Color(0x7cff9e);
const RED = new THREE.Color(0xff4d4d);
const orbColor = GREEN.clone();

// Smoke puffs
type Puff = { s: THREE.Sprite; life: number; vx: number };
const puffs: Puff[] = [];
const smokeTex = radialTexture([[0, 'rgba(200,200,200,0.55)'], [1, 'rgba(200,200,200,0)']], 64);
function smoke(at: THREE.Vector3): void {
  for (let k = 0; k < 7; k++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0.5 }));
    s.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 0.05, k * 0.05, 0));
    s.scale.setScalar(0.12);
    scene.add(s);
    puffs.push({ s, life: 0, vx: (Math.random() - 0.5) * 0.08 });
  }
}

// Camera framing
const camTo = new THREE.Vector3();
const camFrom = new THREE.Vector3(0, 9, 12);
const look = new THREE.Vector3();
let dolly = 0; // 0 = far intro view, 1 = at the table
function frame(): void {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const portrait = w / h < 0.9;
  camera.fov = portrait ? 50 : 40;
  camTo.set(0, portrait ? 7.4 : 5.0, portrait ? 7.6 : 6.8);
  look.set(0, 0.3, portrait ? 1.1 : 0.4);
  camera.updateProjectionMatrix();
}
addEventListener('resize', frame);
frame();

// Labels over candles
const tags: HTMLButtonElement[] = [];
for (let i = 0; i < PLAYERS; i++) {
  const t = document.createElement('button');
  t.className = 'tag' + (i === YOU ? ' you' : '');
  t.tabIndex = -1;
  t.innerHTML = i === YOU ? 'You' : `${NAMES[i]!} <small>bot</small>`;
  t.style.opacity = '0';
  $('labels').append(t);
  tags.push(t);
}

let speaking = false;
let level = 0;
let timeBuf: Float32Array<ArrayBuffer> = new Float32Array(2048);
const clock = new THREE.Clock();
const tmp = new THREE.Vector3();

function render(): void {
  requestAnimationFrame(render);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // Camera: slow dolly in, then a gentle sway
  dolly = Math.min(1, dolly + dt * 0.18 * (started ? 1 : 0));
  const ease = 1 - Math.pow(1 - dolly, 3);
  camera.position.lerpVectors(camFrom, camTo, ease);
  if (!calm) camera.position.x += Math.sin(t * 0.13) * 0.35;
  camera.lookAt(look);

  // Ghost voice level from the analyser
  let target = 0;
  if (speaking && analyser) {
    if (timeBuf.length !== analyser.fftSize) timeBuf = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(timeBuf);
    let sum = 0;
    for (const v of timeBuf) sum += v * v;
    target = Math.min(1, Math.sqrt(sum / timeBuf.length) * 9);
  }
  level += (target - level) * Math.min(1, dt * 14);
  const breathe = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.1);
  orbGroup.position.y = 1.25 + (calm ? 0 : Math.sin(t * 0.8) * 0.06);
  orb.scale.setScalar(1 + level * 0.6 + breathe * 0.04);
  glow.scale.setScalar(2 + level * 2.6 + breathe * 0.25);
  glow.material.color.copy(orbColor);
  orbMat.emissive.copy(orbColor);
  orbMat.emissiveIntensity = 0.45 + level * 1.4 + breathe * 0.15;
  orbLight.color.copy(orbColor);
  orbLight.intensity = 1.6 + level * 14 + breathe * 0.6;

  // Candles flicker
  for (const c of candles) {
    const on = c.lit ? 1 : 0;
    const n = calm ? 0.9 : 0.78 + 0.12 * Math.sin(t * 13 + c.seed) + 0.1 * Math.sin(t * 7.3 + c.seed * 2);
    c.flame.material.opacity += (on - c.flame.material.opacity) * Math.min(1, dt * 8);
    c.flame.scale.set(0.15 * (0.95 + 0.05 * n), 0.3 * n, 1);
    c.light.intensity = c.flame.material.opacity * 3.2 * n;
  }

  // Smoke
  for (let k = puffs.length - 1; k >= 0; k--) {
    const p = puffs[k]!;
    p.life += dt;
    p.s.position.y += dt * 0.35;
    p.s.position.x += p.vx * dt;
    p.s.scale.setScalar(0.12 + p.life * 0.35);
    p.s.material.opacity = Math.max(0, 0.5 - p.life * 0.22);
    if (p.life > 2.3) {
      scene.remove(p.s);
      p.s.material.dispose();
      puffs.splice(k, 1);
    }
  }

  // Tags follow candles
  for (let i = 0; i < PLAYERS; i++) {
    const c = candles[i]!;
    tmp.copy(c.top).applyMatrix4(c.group.matrixWorld).project(camera);
    const tag = tags[i]!;
    tag.style.left = `${(tmp.x * 0.5 + 0.5) * innerWidth}px`;
    tag.style.top = `${(-tmp.y * 0.5 + 0.5) * innerHeight}px`;
  }
  renderer.render(scene, camera);
}

function lightCandle(i: number): void {
  candles[i]!.lit = true;
  tags[i]!.style.opacity = '1';
}
function snuffCandle(i: number): void {
  const c = candles[i]!;
  c.lit = false;
  smoke(c.group.position.clone().add(new THREE.Vector3(0, c.flame.position.y, 0)));
  tags[i]!.classList.add('out');
}

// =====================================================================
// Audio
// =====================================================================
let ctx: AudioContext;
let master: GainNode;
let analyser: AnalyserNode | null = null;
let modem: GgwaveModem;
let droneGain: GainNode | null = null;

async function initAudio(): Promise<void> {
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

function noiseBuffer(secs: number): AudioBuffer {
  const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * secs), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function startDrone(): void {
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
  ns.buffer = noiseBuffer(2);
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

function droneTo(lvl: number, secs: number): void {
  if (!droneGain) return;
  const t = ctx.currentTime;
  droneGain.gain.cancelScheduledValues(t);
  droneGain.gain.setValueAtTime(droneGain.gain.value, t);
  droneGain.gain.linearRampToValueAtTime(lvl, t + secs);
}

function thump(at: number, vol: number): void {
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(72, at);
  o.frequency.exponentialRampToValueAtTime(36, at + 0.2);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
  o.connect(g).connect(master);
  o.start(at);
  o.stop(at + 0.3);
}

function heartbeat(vol = 0.9): void {
  const t = ctx.currentTime + 0.01;
  thump(t, vol);
  thump(t + 0.21, vol * 0.65);
  vibrate([45, 150, 35]);
}

function heartLoop(bpm: () => number, vol = 0.7): () => void {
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

function tick(): void {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(0.02);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2400 + rand(1600);
  bp.Q.value = 3;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  s.connect(bp).connect(g).connect(master);
  s.start();
}

/** A quick modem chirp for bots joining (the real join chirp is about 1.8 s). */
function botChirp(): void {
  const t = ctx.currentTime;
  for (let k = 0; k < 9; k++) {
    const o = ctx.createOscillator();
    o.frequency.value = 1875 + rand(14) * 187.5;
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

function blowSound(): void {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(0.8);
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

function sting(dark: boolean): void {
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
  const chord = dark ? [233.1, 246.9, 261.6, 311.1] : [261.6, 329.6, 392.0];
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = dark ? 1400 : 2400;
  const cg = ctx.createGain();
  cg.gain.setValueAtTime(0.0001, t);
  cg.gain.exponentialRampToValueAtTime(0.12, t + 0.08);
  cg.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
  lp.connect(cg).connect(master);
  for (const f of chord) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.connect(lp);
    o.start(t);
    o.stop(t + 3);
  }
}

function playThrough(samples: Float32Array): Promise<void> {
  const buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buf.getChannelData(0).set(samples);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(analyser!);
  return new Promise((resolve) => {
    src.onended = () => resolve();
    src.start();
  });
}

/** The Ghost's voice: real Wail frames through the real ggwave modem. */
async function ghostSpeak(frames: number, bodyBytes: number, statusText: string): Promise<void> {
  status(statusText);
  speaking = true;
  const messageId = rand(0x10000);
  for (let i = 0; i < frames; i++) {
    const built = buildFrame({ type: 1, messageId, seq: i + 1, body: crypto.getRandomValues(new Uint8Array(bodyBytes)) });
    if (!built.ok) continue;
    const enc = modem.encode(built.frame);
    if (!enc.ok) continue;
    await playThrough(enc.samples);
    await sleep(260);
  }
  speaking = false;
  status('');
}

// =====================================================================
// UI helpers
// =====================================================================
function showLayer(id: string): void {
  for (const l of document.querySelectorAll('.layer')) l.classList.toggle('on', l.id === id);
  $('labels').style.opacity = id === 'hud' ? '1' : '0';
}
function status(text: string): void {
  const s = $('status');
  s.textContent = text;
  s.classList.toggle('on', text !== '');
}
async function say(text: string, ghostVoice = false): Promise<void> {
  const el = $('say');
  el.classList.toggle('ghost', ghostVoice);
  el.textContent = '';
  if (calm || !ghostVoice) {
    el.textContent = text;
    await sleep(900 + text.length * 25);
    return;
  }
  for (let i = 0; i < text.length; i++) {
    el.textContent += text[i]!;
    if (i % 2 === 0 && text[i] !== ' ') tick();
    await sleep(text[i] === '.' || text[i] === ',' ? 260 : 45);
  }
  await sleep(500);
}
function actions(...els: HTMLElement[]): void {
  $('actions').replaceChildren(...els);
}
function button(label: string, cls = 'btn'): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = cls;
  b.textContent = label;
  return b;
}
const clicked = (el: HTMLElement) => new Promise<void>((r) => el.addEventListener('click', () => r(), { once: true }));

function clueText(c: Clue): string {
  return c.kind === 'not-possessed'
    ? `${who(c.candle)} ${isAre(c.candle)} human.`
    : `${who(c.a)} or ${who(c.b, false)} is possessed.`;
}
/** The same clue said by a bot, where "you" means the player. */
function botClue(c: Clue): string {
  return c.kind === 'not-possessed'
    ? `${who(c.candle, false)} ${isAre(c.candle)} human`
    : `${who(c.a, false)} or ${who(c.b, false)} is possessed`;
}

async function bubble(from: number, text: string): Promise<void> {
  const b = $('bubble');
  b.classList.remove('on');
  await sleep(300);
  for (const t of tags) t.classList.remove('talk');
  tags[from]!.classList.add('talk');
  b.innerHTML = '';
  const name = document.createElement('b');
  name.textContent = `${NAMES[from]!}: `;
  b.append(name, text);
  b.classList.add('on');
  tick();
}

function holdToSee(label: string, fill: () => void, minMs = 1100): Promise<void> {
  return new Promise((resolve) => {
    const seal = button(label, 'seal');
    actions(seal);
    const fate = $('fate');
    let since = 0;
    let stopHeart: (() => void) | null = null;
    const down = (e?: Event) => {
      e?.preventDefault();
      if (since) return;
      fill();
      since = performance.now();
      seal.classList.add('holding');
      fate.classList.add('open');
      stopHeart = heartLoop(() => 66);
    };
    const up = () => {
      if (!since) return;
      const seen = performance.now() - since >= minMs;
      since = 0;
      seal.classList.remove('holding');
      fate.classList.remove('open');
      stopHeart?.();
      if (seen) {
        actions();
        resolve();
      }
    };
    seal.addEventListener('pointerdown', (e) => {
      seal.setPointerCapture(e.pointerId);
      down(e);
    });
    seal.addEventListener('pointerup', up);
    seal.addEventListener('pointercancel', up);
    seal.addEventListener('contextmenu', (e) => e.preventDefault());
    seal.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') down(e);
    });
    seal.addEventListener('keyup', (e) => {
      if (e.key === ' ' || e.key === 'Enter') up();
    });
    seal.focus();
  });
}

function fillFate(big: string, cls: 'red' | 'green' | 'clue', why: string): void {
  const b = $('fate-big');
  b.textContent = big;
  b.className = `big ${cls === 'clue' ? 'green clue' : cls}`;
  $('fate-why').textContent = why;
}

function pickPlayer(state: GameState): Promise<number> {
  return new Promise((resolve) => {
    const done = (i: number) => {
      for (const t of tags) {
        t.classList.remove('pick');
        t.tabIndex = -1;
        t.onclick = null;
      }
      resolve(i);
    };
    tags.forEach((t, i) => {
      if (state.banished.has(i)) return;
      t.classList.add('pick');
      t.tabIndex = 0;
      t.onclick = () => done(i);
    });
  });
}

function shock(possessed: boolean): void {
  sting(possessed);
  if (possessed) {
    orbColor.copy(RED);
    setTimeout(() => orbColor.copy(GREEN), 3500);
  }
  if (calm) return;
  if (possessed) {
    vibrate([380, 90, 380]);
    const f = $('flash');
    f.classList.remove('go');
    void f.offsetWidth;
    f.classList.add('go');
    const hud = $('hud');
    hud.classList.remove('shake');
    void hud.offsetWidth;
    hud.classList.add('shake');
  } else {
    vibrate(120);
  }
}

// =====================================================================
// The game
// =====================================================================
let started = false;

async function howTo(): Promise<void> {
  const cards = [
    ['👻', 'One phone is the Ghost', 'It talks to every phone in the room with sound. No internet. No Wi-Fi.'],
    ['🤫', 'One player is Possessed', 'The Ghost picks someone in secret. Only that player knows.'],
    ['🗳️', 'Find them. Vote them out.', 'Read your clue, talk, and vote. If the Possessed player survives, the Ghost wins.'],
  ] as const;
  showLayer('l-howto');
  const dots = [...$('h-dots').children];
  for (let i = 0; i < cards.length; i++) {
    const [icon, title, text] = cards[i]!;
    $('h-icon').textContent = icon;
    $('h-title').textContent = title;
    $('h-text').textContent = text;
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    $('h-next').textContent = i === cards.length - 1 ? 'Start' : 'Next';
    await clicked($('h-next'));
    tick();
  }
}

async function game(): Promise<void> {
  const dealt = assignRoles(PLAYERS, Math.random);
  if (!dealt.ok) throw new Error(dealt.error);
  let state: GameState = dealt.state;
  const myRole: Role = state.roles[YOU]!;
  const possessed = myRole === 'Possessed';

  showLayer('hud');
  started = true;
  startDrone();
  await say('Turn off the lights. Get close.');
  await sleep(1200);
  await say('The Ghost is calling…', true);
  const join = button('Join');
  actions(join);
  await clicked(join);
  actions();
  await ghostSpeak(1, 6, 'Your phone answers the Ghost');
  lightCandle(YOU);
  vibrate(60);
  await say('');
  for (let i = 1; i < PLAYERS; i++) {
    await sleep(600 + rand(900));
    botChirp();
    lightCandle(i);
    status(`${NAMES[i]!} joined`);
  }
  await sleep(1000);
  status('');
  await say('Everyone is here.', true);

  // The possession: silence, then the voice
  droneTo(0.03, 1.2);
  await say('');
  status('Shh…');
  await sleep(2800);
  await ghostSpeak(2, 30, 'The Ghost is talking to every phone');
  droneTo(0.2, 2);
  vibrate([180, 90, 180, 90, 520]);
  await say('Your secret role is here.', true);
  await holdToSee('Hold to see your role', () =>
    possessed
      ? fillFate('POSSESSED', 'red', 'Keep it secret. Lie. Get the humans voted out.')
      : fillFate('HUMAN', 'green', 'One player is possessed. Find them.'),
  );

  for (let round = 1; ; round++) {
    await say(round === 1 ? 'Now, a clue for each of you.' : 'Another clue.', true);
    await ghostSpeak(1, 26, 'The Ghost is sending clues');
    vibrate([70, 60, 70]);
    const omens = makeOmen(state, Math.random);
    const mine = omens.get(YOU);
    if (mine) {
      await holdToSee('Hold to see your clue', () =>
        fillFate(clueText(mine), 'clue', possessed ? 'Your clue might be a lie. Use it.' : 'Clues for humans are always true.'),
      );
    } else {
      await say('You are out. Watch the others.');
    }

    // Talk
    await say('Talk! Who is possessed?');
    const timer = document.createElement('div');
    timer.className = 'timer';
    const voteNow = button('Vote now', 'btn ghosty');
    actions(timer, voteNow);
    let left = 30;
    let ended = false;
    void clicked(voteNow).then(() => (ended = true));
    const stopHeart = heartLoop(() => 58 + (30 - left) * 2.2, 0.55);
    const talkers = [...omens.keys()].filter((c) => c !== YOU).sort(() => Math.random() - 0.5).slice(0, 3);
    for (let s = 0; s <= 30 && !ended; s++) {
      timer.textContent = `0:${String(left).padStart(2, '0')}`;
      if (s % 6 === 1 && talkers.length) {
        const b = talkers.shift()!;
        const clue = omens.get(b);
        const alive = [...omens.keys()].filter((c) => c !== b);
        const suspect = alive[rand(alive.length)]!;
        void bubble(b, clue && Math.random() < 0.7 ? `My clue says ${botClue(clue)}.` : `I don't trust ${who(suspect, false)}.`);
      }
      await sleep(1000);
      left--;
    }
    stopHeart();
    $('bubble').classList.remove('on');
    for (const t of tags) t.classList.remove('talk');

    // Vote
    actions();
    await say('Tap the player to vote out.');
    const out = await pickPlayer(state);
    const res = banish(state, out);
    if (!res.ok) continue;
    state = res.state;
    snuffCandle(out);
    blowSound();
    droneTo(0.02, 0.8);
    await say('');
    await sleep(1800);
    await ghostSpeak(1, 8, 'The Ghost reveals the truth');
    droneTo(0.2, 2);
    await say(`${who(out)} ${out === YOU ? 'were' : 'was'}…`, true);
    await sleep(1100);
    const caught = res.role === 'Possessed';
    shock(caught);
    $('say').innerHTML = `<span class="verdict ${caught ? 'red' : 'green'}">${caught ? 'POSSESSED' : 'HUMAN'}</span>`;
    await sleep(2600);

    const w = winner(state);
    if (w) {
      await ending(state, w, myRole);
      return;
    }
    await say(caught ? 'Caught one. But the Ghost is not done.' : 'Wrong! The possessed player is still here.', true);
    await sleep(900);
  }
}

async function ending(state: GameState, w: 'living' | 'possessed', myRole: Role): Promise<void> {
  droneTo(w === 'living' ? 0.08 : 0.25, 3);
  const t = $('end-title');
  t.textContent = w === 'living' ? 'HUMANS WIN' : 'THE GHOST WINS';
  t.className = `verdict ${w === 'living' ? 'green' : 'red'}`;
  $('end-line').textContent =
    myRole === 'Possessed'
      ? w === 'possessed'
        ? 'Nobody caught you. Well played.'
        : 'They caught you!'
      : w === 'living'
        ? 'You found the possessed player.'
        : 'The possessed player fooled everyone.';
  $('roles').replaceChildren(
    ...state.roles.map((r, i) => {
      const d = document.createElement('div');
      d.className = r === 'Possessed' ? 'r' : 'g';
      d.textContent = `${i === YOU ? 'You' : NAMES[i]!}: ${r === 'Possessed' ? 'Possessed' : 'Human'}`;
      return d;
    }),
  );
  showLayer('l-end');
  sting(w === 'possessed');
}

// =====================================================================
// Start
// =====================================================================
const calmBtn = $<HTMLButtonElement>('calm');
const syncCalm = () => {
  document.body.classList.toggle('calm', calm);
  calmBtn.textContent = `Calm mode: ${calm ? 'on' : 'off'}`;
  calmBtn.setAttribute('aria-pressed', String(calm));
  if (master) master.gain.value = calm ? 0.55 : 0.9;
};
calmBtn.onclick = () => {
  calm = !calm;
  syncCalm();
};
syncCalm();
render();
$('again').onclick = () => location.reload();
$('play').onclick = async () => {
  ($('play') as HTMLButtonElement).disabled = true;
  await initAudio();
  await howTo();
  await game();
};
