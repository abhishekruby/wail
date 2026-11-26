// HUSH prototype v3 (spike, not product code). One device: you + 4 bots at a 3D candle-lit table.
// Real game roles (src/game/rules), real modem voice (ggwave), plus the v3 design ideas:
// clue challenges, tricky clue types, quick chat with bots, visible votes, random ghost events,
// and XP / levels / badges so people want one more game. Design reference for Kiro (spec 08, 10).
import '@fontsource/cinzel/400.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import * as THREE from 'three';
import { buildFrame } from '../src/protocol/index';
import { GgwaveModem } from '../src/modem/ggwave-modem';
import { getAudioContext, resumeAudio } from '../src/audio/audio-context';
import { assignRoles, banish, winner } from '../src/game/rules';
import type { GameState, Role } from '../src/game/types';
import { makeClue, clueWords, type Statement, type World } from './hush-clues';
import { Bots, type Line } from './hush-bots';
import { playChallenge, CHALLENGES, type ChallengeKind } from './hush-challenges';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const PACE = new URLSearchParams(location.search).has('fast') ? 0.15 : 1; // ?fast: for testing only
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms * PACE));
const rand = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(xs: readonly T[]): T => xs[rand(xs.length)]!;
const shuffle = <T>(xs: T[]): T[] => xs.sort(() => Math.random() - 0.5);

const PLAYERS = 5;
/** The candles burn out after this many votes: if the possessed survives, the Ghost wins. Tuned by simulation (about 37% Ghost wins). */
const LAST_ROUND = 2;
const YOU = 0;
const BOT_NAMES = ['Mia', 'Ravi', 'Sam', 'Lena', 'Arjun', 'Zoe', 'Kabir', 'Nora', 'Leo', 'Isha', 'Dev', 'Ana'];
let NAMES: string[] = ['You'];
/** In speech, the player is "you". */
const nameIn = (i: number) => (i === YOU ? 'you' : NAMES[i]!);
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const say3 = (s: Statement) => clueWords(s, nameIn);

let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const vibrate = (p: number | number[]) => {
  if (!calm && 'vibrate' in navigator) navigator.vibrate(p);
};

// =====================================================================
// Saved progress (XP, level, badges). Only on this device.
// =====================================================================
type Progress = { xp: number; games: number; wins: number; badges: string[] };
const KEY = 'hush.progress.v1';
function loadProgress(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '') as Progress;
    if (typeof p.xp === 'number') return p;
  } catch {
    /* first game, or storage blocked */
  }
  return { xp: 0, games: 0, wins: 0, badges: [] };
}
function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private window: progress is not kept */
  }
}
const LEVEL_XP = 300;
const levelOf = (xp: number) => Math.floor(xp / LEVEL_XP) + 1;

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

function canvasTexture(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 128, h = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const radial = (stops: [number, string][]) =>
  canvasTexture((g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (const [at, col] of stops) grad.addColorStop(at, col);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  });

const flameTex = canvasTexture(
  (g) => {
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
  },
  64,
  128,
);

const tableTex = canvasTexture(
  (g, S) => {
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
  },
  1024,
  1024,
);
tableTex.anisotropy = 4;

const wood = new THREE.MeshStandardMaterial({ color: 0x24160c, roughness: 0.8 });
const table = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.2, 96), [wood, new THREE.MeshStandardMaterial({ map: tableTex, roughness: 0.75 }), wood]);
table.position.y = -0.1;
scene.add(table);
const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: 0x0b0907, roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.4;
scene.add(floor);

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

const orbMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x7cff9e, emissiveIntensity: 0.5, roughness: 0.2, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending });
const orb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 48, 48), orbMat);
const glow = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: radial([[0, 'rgba(255,255,255,0.9)'], [0.25, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]),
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
const GOLD = new THREE.Color(0xffc266);
const orbColor = GREEN.clone();

type Puff = { s: THREE.Sprite; life: number; vx: number };
const puffs: Puff[] = [];
const smokeTex = radial([[0, 'rgba(200,200,200,0.55)'], [1, 'rgba(200,200,200,0)']]);
function smoke(at: THREE.Vector3): void {
  for (let k = 0; k < 7; k++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0.5 }));
    s.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 0.05, k * 0.05, 0));
    s.scale.setScalar(0.12);
    scene.add(s);
    puffs.push({ s, life: 0, vx: (Math.random() - 0.5) * 0.08 });
  }
}

const camTo = new THREE.Vector3();
const camFrom = new THREE.Vector3(0, 9, 12);
const look = new THREE.Vector3();
let dolly = 0;
function frame(): void {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  const portrait = camera.aspect < 0.9;
  camera.fov = portrait ? 50 : 40;
  camTo.set(0, portrait ? 7.6 : 5.0, portrait ? 7.4 : 6.8);
  look.set(0, 0.3, portrait ? 1.6 : 0.6);
  camera.updateProjectionMatrix();
}
addEventListener('resize', frame);
frame();

// Name tags and vote arrows
const tags: HTMLButtonElement[] = [];
const counts: HTMLElement[] = [];
for (let i = 0; i < PLAYERS; i++) {
  const t = document.createElement('button');
  t.className = 'tag' + (i === YOU ? ' you' : '');
  t.tabIndex = -1;
  t.style.opacity = '0';
  $('labels').append(t);
  tags.push(t);
}
function setTagNames(): void {
  tags.forEach((t, i) => {
    t.innerHTML = i === YOU ? 'You' : `${NAMES[i]!} <small>bot</small>`;
    const c = document.createElement('span');
    c.className = 'count';
    t.append(c);
    counts[i] = c;
  });
}
const svg = $('votes') as unknown as SVGSVGElement;
type Arrow = { from: number; to: number; line: SVGLineElement };
let arrows: Arrow[] = [];
function addArrow(from: number, to: number): void {
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('stroke', from === YOU ? '#ffb347' : '#ff5c5c');
  line.setAttribute('stroke-width', '3');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('marker-end', 'url(#arrow)');
  line.style.opacity = '0.9';
  svg.append(line);
  arrows.push({ from, to, line });
}
function clearArrows(): void {
  for (const a of arrows) a.line.remove();
  arrows = [];
  for (const c of counts) c.classList.remove('on');
}
const tagPos = (i: number) => {
  const t = tags[i]!;
  return { x: parseFloat(t.style.left), y: parseFloat(t.style.top) - t.offsetHeight / 2 };
};

let started = false;
let speaking = false;
let level = 0;
let timeBuf: Float32Array<ArrayBuffer> = new Float32Array(2048);
const clock = new THREE.Clock();
const tmp = new THREE.Vector3();

function render(): void {
  requestAnimationFrame(render);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  dolly = Math.min(1, dolly + dt * 0.18 * (started ? 1 : 0));
  camera.position.lerpVectors(camFrom, camTo, 1 - Math.pow(1 - dolly, 3));
  if (!calm) camera.position.x += Math.sin(t * 0.13) * 0.35;
  camera.lookAt(look);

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

  for (const c of candles) {
    const on = c.lit ? 1 : 0;
    const n = calm ? 0.9 : 0.78 + 0.12 * Math.sin(t * 13 + c.seed) + 0.1 * Math.sin(t * 7.3 + c.seed * 2);
    c.flame.material.opacity += (on - c.flame.material.opacity) * Math.min(1, dt * 8);
    c.flame.scale.set(0.15 * (0.95 + 0.05 * n), 0.3 * n, 1);
    c.light.intensity = c.flame.material.opacity * 3.2 * n;
  }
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
  for (let i = 0; i < PLAYERS; i++) {
    const c = candles[i]!;
    tmp.copy(c.top).applyMatrix4(c.group.matrixWorld).project(camera);
    tags[i]!.style.left = `${(tmp.x * 0.5 + 0.5) * innerWidth}px`;
    tags[i]!.style.top = `${(-tmp.y * 0.5 + 0.5) * innerHeight}px`;
  }
  for (const a of arrows) {
    const p = tagPos(a.from);
    const q = tagPos(a.to);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    a.line.setAttribute('x1', String(p.x + (dx / len) * 26));
    a.line.setAttribute('y1', String(p.y + (dy / len) * 26));
    a.line.setAttribute('x2', String(q.x - (dx / len) * 30));
    a.line.setAttribute('y2', String(q.y - (dy / len) * 30));
  }
  renderer.render(scene, camera);
}
const showTag = (i: number) => (tags[i]!.style.opacity = '1');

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
function tone(freq: number, secs: number): void {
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
function knock(): void {
  const t = ctx.currentTime;
  thump(t, 1, 140, 60);
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(0.06);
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
    await sleep(700 + text.length * 22);
    return;
  }
  for (let i = 0; i < text.length; i++) {
    el.textContent += text[i]!;
    if (i % 2 === 0 && text[i] !== ' ') tick();
    await sleep(text[i] === '.' || text[i] === ',' ? 240 : 42);
  }
  await sleep(450);
}
function chat(kind: 'bot' | 'me' | 'ghost', who: string, text: string): void {
  const box = $('chat');
  const m = document.createElement('div');
  m.className = `msg ${kind === 'bot' ? '' : kind}`;
  if (who) {
    const b = document.createElement('b');
    b.textContent = `${who}: `;
    m.append(b);
  }
  m.append(text);
  box.append(m);
  while (box.children.length > 4) box.firstElementChild!.remove();
  tick();
}
function clearChat(): void {
  $('chat').replaceChildren();
  for (const t of tags) t.classList.remove('talk');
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

/** Let the player tap one living player's tag. soft = green (trust), else red. */
function pickPlayer(alive: ReadonlySet<number>, opts: { soft?: boolean; notYou?: boolean } = {}): { done: Promise<number>; cancel: () => void } {
  let cancel = () => {};
  const done = new Promise<number>((resolve) => {
    const finish = (i: number) => {
      for (const t of tags) {
        t.classList.remove('pick', 'soft');
        t.tabIndex = -1;
        t.onclick = null;
      }
      resolve(i);
    };
    cancel = () => finish(-1);
    tags.forEach((t, i) => {
      if (!alive.has(i) || (opts.notYou && i === YOU)) return;
      t.classList.add('pick');
      if (opts.soft) t.classList.add('soft');
      t.tabIndex = 0;
      t.onclick = () => finish(i);
    });
  });
  return { done, cancel };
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
  } else vibrate(120);
}

// =====================================================================
// Game text (varied so no two games sound the same)
// =====================================================================
const OPENERS = ['Lights off. Phones up. Nobody laughs.', 'Turn off the lights. Get close to the table.', 'Sit in a circle. Keep your phone close.'];
const GHOST_HELLO = ['Who dares to sit at my table?', 'I can hear your hearts. Who is here?', 'Who answers the call?'];
const GHOST_CHOSEN = ['One of you is not alone tonight.', 'Someone at this table already belongs to me.', 'I have chosen one of you. Can you find them?'];
const lineText = (l: Line): string => {
  switch (l.kind) {
    case 'claim':
      return `My clue: ${say3(l.s)}`;
    case 'accuse':
      return l.target === YOU ? pick(['I think it’s you.', 'You’re too quiet. It’s you.', 'Why are you smiling? It’s you.']) : pick([`I don’t trust ${NAMES[l.target]!}.`, `${NAMES[l.target]!} is acting strange.`, `It’s ${NAMES[l.target]!}. I’m sure.`]);
    case 'trust':
      return l.target === YOU ? 'I believe you.' : `${NAMES[l.target]!} is fine, I think.`;
    case 'defend':
      return l.blame === YOU ? pick(['Not me! Maybe it’s you.', 'Me? Look at yourself first.']) : pick([`Not me! Look at ${NAMES[l.blame]!}.`, `I’m human, I swear. Check ${NAMES[l.blame]!}.`, `Why me? ${NAMES[l.blame]!} hasn’t said a word.`]);
  }
};

type GhostEvent = 'none' | 'blackout' | 'truth' | 'double' | 'silence';
const EVENTS: Record<Exclude<GhostEvent, 'none'>, { title: string; line: string }> = {
  blackout: { title: 'Blackout', line: 'One candle goes dark. That player gets no clue.' },
  truth: { title: 'A gift of truth', line: 'Tonight I tell everyone one truth.' },
  double: { title: 'Double clue', line: 'Win my challenge and I give you two clues.' },
  silence: { title: 'Silence', line: 'Nobody speaks for 10 seconds. Watch their faces.' },
};

// =====================================================================
// The game
// =====================================================================
async function howTo(): Promise<void> {
  const slides = [
    ['👻', 'One phone is the Ghost', 'Put it in the middle. It talks to every phone in the room with sound. No internet.'],
    ['🤫', 'One of you is Possessed', 'The Ghost secretly picks a player. Only they know. Everyone else is human.'],
    ['🧩', 'Win the Ghost’s challenge', 'Beat a quick challenge to get a clear clue. Fail, and your clue is foggy.'],
    ['🗳️', 'Talk. Accuse. Vote.', 'Share clues, call out liars, vote someone out. You only get 2 votes before dawn.'],
  ] as const;
  showLayer('l-howto');
  const dots = [...$('h-dots').children];
  let skipped = false;
  void clicked($('h-skip')).then(() => (skipped = true));
  for (let i = 0; i < slides.length && !skipped; i++) {
    const [icon, title, text] = slides[i]!;
    $('h-icon').textContent = icon;
    $('h-title').textContent = title;
    $('h-text').textContent = text;
    const slide = $('slide');
    slide.style.animation = 'none';
    void slide.offsetWidth;
    slide.style.animation = '';
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    $('h-next').textContent = i === slides.length - 1 ? 'Start' : 'Next';
    await Promise.race([clicked($('h-next')), clicked($('h-skip'))]);
    tick();
  }
}

type Score = { challengesWon: number; challengesPlayed: number; rightVotes: number; firstRoundCatch: boolean };

async function game(): Promise<void> {
  NAMES = ['You', ...shuffle([...BOT_NAMES]).slice(0, PLAYERS - 1)];
  setTagNames();
  const dealt = assignRoles(PLAYERS, Math.random);
  if (!dealt.ok) throw new Error(dealt.error);
  let state: GameState = dealt.state;
  const myRole: Role = state.roles[YOU]!;
  const possessed = myRole === 'Possessed';
  const botSeats = [1, 2, 3, 4];
  const bots = new Bots(state.roles, botSeats, Math.random);
  const score: Score = { challengesWon: 0, challengesPlayed: 0, rightVotes: 0, firstRoundCatch: false };
  const aliveSet = () => new Set([...Array(PLAYERS).keys()].filter((i) => !state.banished.has(i)));

  showLayer('hud');
  started = true;
  startDrone();
  await say(pick(OPENERS));
  await sleep(900);
  await say(pick(GHOST_HELLO), true);
  const join = button('Join');
  actions(join);
  await clicked(join);
  actions();
  await say('');
  await ghostSpeak(1, 6, 'Your phone answers the Ghost');
  candles[YOU]!.lit = true;
  showTag(YOU);
  vibrate(60);
  for (const i of botSeats) {
    await sleep(500 + rand(800));
    botChirp();
    candles[i]!.lit = true;
    showTag(i);
    status(`${NAMES[i]!} joined`);
  }
  await sleep(900);
  status('');
  await say(pick(GHOST_CHOSEN), true);

  droneTo(0.03, 1.2);
  await say('');
  status('Shh…');
  await sleep(2600);
  await ghostSpeak(2, 30, 'The Ghost is talking to every phone');
  droneTo(0.2, 2);
  vibrate([180, 90, 180, 90, 520]);
  await say('Your secret role is here.', true);
  await holdToSee('Hold to see your role', () =>
    possessed ? fillFate('POSSESSED', 'red', 'Keep it secret. Lie. Get the humans voted out.') : fillFate('HUMAN', 'green', 'One player is possessed. Find them.'),
  );

  const challengeOrder = shuffle([...CHALLENGES]);
  let lastEvent: GhostEvent = 'none';
  for (let round = 1; ; round++) {
    let alive = aliveSet();
    const world: World = { roles: state.roles, alive };
    // Ghost event
    let event: GhostEvent = 'none';
    if (round > 1) {
      const options: GhostEvent[] = (['blackout', 'truth', 'double', 'silence', 'none'] as GhostEvent[]).filter((e) => e !== lastEvent);
      event = pick(options);
    }
    lastEvent = event;
    $('event').textContent = `${round === LAST_ROUND ? 'Last vote before dawn' : `Round ${round}`}${event === 'none' ? '' : ` · ${EVENTS[event].title}`}`;
    if (round === LAST_ROUND) await say('The candles are burning low. One last vote before dawn.', true);
    let dark = -1;
    if (event !== 'none') {
      await say(EVENTS[event].line, true);
      if (event === 'blackout') {
        dark = pick([...alive]);
        candles[dark]!.lit = false;
        blowSound();
        await say(dark === YOU ? 'Your candle is dark. No clue for you.' : `${NAMES[dark]!}’s candle is dark.`);
      } else if (event === 'truth') {
        const humans = [...alive].filter((i) => state.roles[i] === 'Living' && i !== YOU);
        const h = humans.length ? pick(humans) : -1;
        if (h >= 0) {
          orbColor.copy(GOLD);
          setTimeout(() => orbColor.copy(GREEN), 3000);
          const s: Statement = { kind: 'human', a: h };
          bots.everyoneLearns(s);
          chat('ghost', '', `Ghost: ${NAMES[h]!} is human.`);
          await sleep(1400);
        }
      }
    } else await say(round === 1 ? 'Now, a clue for each of you.' : 'Another clue.', true);

    // Challenge + clue for you
    let myClues: Statement[] = [];
    if (dark !== YOU) {
      const kind: ChallengeKind = challengeOrder[(round - 1) % challengeOrder.length]!;
      const won = await runChallenge(kind);
      score.challengesPlayed++;
      if (won) score.challengesWon++;
      await ghostSpeak(1, 26, 'The Ghost is sending clues');
      vibrate([70, 60, 70]);
      const n = event === 'double' && won ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const c = makeClue(YOU, world, Math.random, !won);
        if (c && !myClues.some((m) => JSON.stringify(m) === JSON.stringify(c))) myClues.push(c);
      }
      const words = myClues.map((c) => clueWords(c, (i) => (i === YOU ? 'you' : NAMES[i]!))).join('\n');
      await holdToSee(n === 2 ? 'Hold to see your 2 clues' : 'Hold to see your clue', () =>
        fillFate(words || 'The Ghost said nothing.', 'clue', possessed ? 'Your clue might be a lie. Use it.' : won ? 'Clues for humans are always true.' : 'A foggy clue. Still true, but vague.'),
      );
    } else await ghostSpeak(1, 26, 'The Ghost is sending clues');
    for (const b of botSeats) {
      if (!alive.has(b) || b === dark) continue;
      if (Math.random() < 0.5) bots.readClue(b, makeClue(b, world, Math.random, Math.random() < 0.3)); // bots win their challenge half the time
    }

    // Silence
    if (event === 'silence') {
      const t = document.createElement('div');
      t.className = 'timer';
      actions(t);
      for (let s = 10; s > 0; s--) {
        t.textContent = String(s);
        heartbeat(0.4);
        await sleep(1000);
      }
      actions();
    }

    // Talk
    bots.newRound();
    await discussion(bots, alive, myClues, possessed);

    // Vote
    const out = await voting(bots, alive);
    const res = banish(state, out);
    if (!res.ok) continue;
    state = res.state;
    alive = aliveSet();
    for (const i of alive) candles[i]!.lit = true;
    candles[out]!.lit = false;
    smoke(candles[out]!.group.position.clone().add(new THREE.Vector3(0, candles[out]!.flame.position.y, 0)));
    tags[out]!.classList.add('out');
    blowSound();
    droneTo(0.02, 0.8);
    await say('');
    await sleep(1600);
    await ghostSpeak(1, 8, 'The Ghost reveals the truth');
    droneTo(0.2, 2);
    await say(`${out === YOU ? 'You were' : `${NAMES[out]!} was`}…`, true);
    await sleep(1000);
    const caught = res.role === 'Possessed';
    if (caught && round === 1) score.firstRoundCatch = true;
    shock(caught);
    clearArrows();
    $('say').innerHTML = `<span class="verdict ${caught ? 'red' : 'green'}">${caught ? 'POSSESSED' : 'HUMAN'}</span>`;
    await sleep(2400);

    const w = winner(state) ?? (round >= LAST_ROUND ? 'possessed' : null);
    if (w) {
      ending(state, w, myRole, score, winner(state) === null);
      return;
    }
    await say(caught ? 'You caught one. The Ghost is not done.' : 'Wrong! The possessed player is still here.', true);
    clearChat();
  }

  async function runChallenge(kind: ChallengeKind): Promise<boolean> {
    showLayer('l-challenge');
    $('ch-result').textContent = '';
    $('ch-result').className = 'ch-result';
    const won = await playChallenge(kind, {
      area: $('ch-area'),
      title: $('ch-title'),
      hint: $('ch-hint'),
      tone,
      knock,
      tick,
      wait: sleep,
      vibrate,
    });
    const r = $('ch-result');
    r.textContent = won ? 'You win a clear clue!' : 'Too bad. Your clue will be foggy.';
    r.className = `ch-result ${won ? 'ok' : 'bad'}`;
    if (won) tone(1046, 0.4);
    await sleep(1500);
    showLayer('hud');
    return won;
  }

  async function discussion(bots: Bots, alive: ReadonlySet<number>, myClues: Statement[], possessed: boolean): Promise<void> {
    clearChat();
    await say('Talk! Who is possessed?');
    const timer = document.createElement('div');
    timer.className = 'timer';
    const chips = document.createElement('div');
    chips.className = 'row';
    const accuse = button('🫵 Accuse…', 'chip');
    const trust = button('🤝 Trust…', 'chip');
    const share = button('📜 Share my clue', 'chip');
    const fake = button('🎭 Fake a clue…', 'chip');
    share.disabled = myClues.length === 0;
    chips.append(accuse, trust, share);
    if (possessed) chips.append(fake);
    const voteNow = button('Vote now', 'btn ghosty small-btn');
    actions(timer, chips, voteNow);
    let ended = false;
    void clicked(voteNow).then(() => (ended = true));
    let busy = false;
    let picking: { cancel: () => void } | null = null;

    const speakAs = async (from: number, line: Line) => {
      tags.forEach((t, i) => t.classList.toggle('talk', i === from));
      chat(from === YOU ? 'me' : 'bot', from === YOU ? 'You' : NAMES[from]!, lineText(line));
      bots.hear(from, line);
    };
    const withTarget = async (soft: boolean, after: (t: number) => Promise<void>, btn: HTMLButtonElement) => {
      if (busy) return;
      busy = true;
      btn.classList.add('on');
      status(soft ? 'Tap who you trust' : 'Tap a player');
      const p = pickPlayer(alive, { soft, notYou: true });
      picking = p;
      const t = await p.done;
      picking = null;
      status('');
      btn.classList.remove('on');
      if (t >= 0) await after(t);
      busy = false;
    };
    accuse.onclick = () =>
      void withTarget(false, async (t) => {
        await speakAs(YOU, { kind: 'accuse', target: t });
        await sleep(1300);
        if (!alive.has(t) || ended) return;
        await speakAs(t, bots.reply(t, YOU, alive));
        const ally = bots.agreer(t, YOU, alive);
        if (ally !== null) {
          await sleep(1200);
          if (!ended) await speakAs(ally, { kind: 'accuse', target: t });
        }
      }, accuse);
    trust.onclick = () => void withTarget(true, async (t) => speakAs(YOU, { kind: 'trust', target: t }), trust);
    share.onclick = () => {
      if (busy) return;
      share.disabled = true;
      for (const c of myClues) void speakAs(YOU, { kind: 'claim', s: c });
    };
    fake.onclick = () =>
      void withTarget(false, async (t) => {
        const others = [...alive].filter((i) => i !== t && i !== YOU);
        const o = pick(others);
        const ids = [t, o].sort((x, y) => x - y);
        await speakAs(YOU, { kind: 'claim', s: { kind: 'one-of', ids } });
      }, fake);

    const talkers = [...alive].filter((i) => i !== YOU);
    const spoke = new Map<number, number>(talkers.map((t) => [t, 0]));
    let lastBot = -1;
    const nextTalker = () => {
      const fresh = talkers.filter((t) => t !== lastBot && (spoke.get(t) ?? 0) < 2);
      const pool = fresh.length ? fresh : talkers.filter((t) => t !== lastBot);
      const least = Math.min(...pool.map((t) => spoke.get(t) ?? 0));
      const b = pick(pool.filter((t) => (spoke.get(t) ?? 0) === least));
      spoke.set(b, (spoke.get(b) ?? 0) + 1);
      lastBot = b;
      return b;
    };
    const total = 60;
    let left = total;
    const stopHeart = heartLoop(() => 56 + (total - left) * 1.1, 0.45);
    let nextBot = 2;
    while (left > 0 && !ended) {
      timer.textContent = `0:${String(left).padStart(2, '0')}`;
      if (left === total - nextBot && !busy) {
        const b = nextTalker();
        await speakAs(b, bots.speak(b, alive));
        nextBot += 5 + rand(4);
      } else if (left === total - nextBot) nextBot += 2;
      await sleep(1000);
      left--;
    }
    stopHeart();
    (picking as { cancel: () => void } | null)?.cancel();
    actions();
  }

  async function voting(bots: Bots, alive: ReadonlySet<number>): Promise<number> {
    await say(alive.has(YOU) ? 'Vote! Tap who you want out.' : 'You are out. Watch them vote.');
    const votes = new Map<number, number>();
    const tally = new Map<number, number>();
    const cast = (from: number, to: number) => {
      votes.set(from, to);
      tally.set(to, (tally.get(to) ?? 0) + 1);
      addArrow(from, to);
      const c = counts[to]!;
      c.textContent = `×${tally.get(to)}`;
      c.classList.add('on');
      tick();
    };
    if (alive.has(YOU)) {
      const mine = await pickPlayer(alive, { notYou: true }).done;
      cast(YOU, mine);
      if (state.roles[mine] === 'Possessed') score.rightVotes++;
    }
    for (const b of shuffle([...alive].filter((i) => i !== YOU))) {
      await sleep(900);
      const v = bots.vote(b, alive);
      status(`${NAMES[b]!} votes ${v === YOU ? 'you' : NAMES[v]!}`);
      cast(b, v);
    }
    await sleep(1200);
    status('');
    const top = Math.max(...tally.values());
    const tied = [...tally.keys()].filter((k) => tally.get(k) === top);
    if (tied.length > 1) {
      await say('A tie! The Ghost decides…', true);
      await sleep(900);
    }
    return pick(tied);
  }
}

function ending(state: GameState, w: 'living' | 'possessed', myRole: Role, score: Score, dawn = false): void {
  droneTo(w === 'living' ? 0.08 : 0.25, 3);
  const won = (w === 'living') === (myRole === 'Living');
  const t = $('end-title');
  t.textContent = w === 'living' ? 'HUMANS WIN' : 'THE GHOST WINS';
  t.className = `verdict ${w === 'living' ? 'green' : 'red'}`;
  $('end-line').textContent = dawn
    ? myRole === 'Possessed'
      ? 'Dawn broke and you were still at the table. Well played.'
      : 'Dawn broke. The possessed player survived the night.'
    : myRole === 'Possessed' ? (won ? 'Nobody caught you. Well played.' : 'They caught you!') : won ? 'You found the possessed player.' : 'The possessed player fooled everyone.';
  $('roles').replaceChildren(
    ...state.roles.map((r, i) => {
      const d = document.createElement('div');
      d.className = r === 'Possessed' ? 'r' : 'g';
      d.textContent = `${i === YOU ? 'You' : NAMES[i]!}: ${r === 'Possessed' ? 'Possessed' : 'Human'}`;
      return d;
    }),
  );

  // XP and badges
  const p = loadProgress();
  const before = p.xp;
  const gain = 50 + (won ? 120 : 0) + score.challengesWon * 40 + score.rightVotes * 60;
  p.xp += gain;
  p.games++;
  if (won) p.wins++;
  const earned: string[] = [];
  const earn = (name: string, ok: boolean) => {
    if (ok && !p.badges.includes(name)) {
      p.badges.push(name);
      earned.push(name);
    }
  };
  earn('🏆 First win', won);
  earn('👁️ Sharp eye: caught them in round 1', score.firstRoundCatch && myRole === 'Living');
  earn('🎭 Master liar: won as the Possessed', won && myRole === 'Possessed');
  earn('🧠 Perfect memory: won every challenge', score.challengesPlayed >= 2 && score.challengesWon === score.challengesPlayed);
  earn('🕯️ Ghost friend: reached level 3', levelOf(p.xp) >= 3);
  saveProgress(p);

  const lvl = levelOf(p.xp);
  $('xp-level').textContent = levelOf(before) < lvl ? `Level up! Level ${lvl}` : `Level ${lvl}`;
  $('xp-gain').textContent = `+${gain} XP`;
  const bar = $('xp-bar');
  bar.style.width = `${((before % LEVEL_XP) / LEVEL_XP) * 100}%`;
  setTimeout(() => (bar.style.width = levelOf(before) < lvl ? '100%' : `${((p.xp % LEVEL_XP) / LEVEL_XP) * 100}%`), 400);
  $('badges').replaceChildren(
    ...earned.map((b) => {
      const e = document.createElement('div');
      e.className = 'badge';
      e.textContent = b;
      return e;
    }),
  );
  $('tease').textContent = pick(['Next game: new players, new clues, new challenges.', 'Can you win as the Possessed?', 'The Ghost remembers you.']);
  showLayer('l-end');
  sting(w === 'possessed');
  if (won) vibrate([60, 60, 60, 60, 200]);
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
const rec = loadProgress();
if (rec.games > 0) $('record').textContent = `Level ${levelOf(rec.xp)} · ${rec.wins} wins in ${rec.games} games`;
else $('record').textContent = 'Try it now: you play with 4 bots on this phone. Sound up.';
render();
$('friends').onclick = () => showLayer('l-friends');
$('friends-back').onclick = () => showLayer('l-title');
$('again').onclick = () => location.reload();
$('play').onclick = async () => {
  ($('play') as HTMLButtonElement).disabled = true;
  await initAudio();
  await howTo();
  await game();
};
