// Feel prototype (spike, not product code): one device plays a whole séance against 4 spirits,
// using the real game rules (src/game) and the real modem voice (ggwave). It exists so we can
// judge the experience before Kiro builds the real screens (spec 08). Design reference only.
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
const NAMES = ['You', 'The Widow', 'The Lamplighter', 'The Drowned Boy', 'The Gravedigger'];
const nm = (c: number) => `Candle ${c + 1}`;

let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const vibrate = (p: number | number[]) => {
  if (!calm && 'vibrate' in navigator) navigator.vibrate(p);
};

// ---------- audio ----------
let ctx: AudioContext;
let master: GainNode;
let analyser: AnalyserNode;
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
  analyser.smoothingTimeConstant = 0.15;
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
  lfo.frequency.value = 0.11; // slow breathing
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

function droneTo(level: number, secs: number): void {
  if (!droneGain) return;
  const t = ctx.currentTime;
  droneGain.gain.cancelScheduledValues(t);
  droneGain.gain.setValueAtTime(droneGain.gain.value, t);
  droneGain.gain.linearRampToValueAtTime(level, t + secs);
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

/** Repeats heartbeats until the returned stop function is called; bpm() is read before each beat. */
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
  g.gain.value = 0.06;
  s.connect(bp).connect(g).connect(master);
  s.start();
}

/** A short far-away modem chirp for spirits answering (the real join chirp is 1.8 s; this keeps the pace). */
function spiritChirp(): void {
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

function blowOut(): void {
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
  src.connect(analyser);
  return new Promise((resolve) => {
    src.onended = () => resolve();
    src.start();
  });
}

/** The ghost's voice: real Wail frames through the real ggwave modem. */
async function ghostSpeak(frames: number, bodyBytes: number, caption = 'The ghost speaks'): Promise<void> {
  setCaption(`${caption}…`);
  $('orb').classList.add('speaking');
  $('waterfall').classList.add('on');
  waterfallOn = true;
  const messageId = rand(0x10000);
  for (let i = 0; i < frames; i++) {
    const body = crypto.getRandomValues(new Uint8Array(bodyBytes));
    const built = buildFrame({ type: 1, messageId, seq: i + 1, body });
    if (!built.ok) continue;
    const enc = modem.encode(built.frame);
    if (!enc.ok) continue;
    await playThrough(enc.samples);
    await sleep(260);
  }
  waterfallOn = false;
  $('waterfall').classList.remove('on');
  $('orb').classList.remove('speaking');
  setCaption('');
}

// ---------- waterfall ----------
const canvas = $<HTMLCanvasElement>('waterfall');
const c2 = canvas.getContext('2d')!;
let waterfallOn = false;
let bins: Uint8Array<ArrayBuffer> = new Uint8Array(1024);

function sizeCanvas(): void {
  canvas.width = Math.ceil(innerWidth / 2);
  canvas.height = Math.ceil(innerHeight / 2);
}
addEventListener('resize', sizeCanvas);
sizeCanvas();

function drawWaterfall(): void {
  requestAnimationFrame(drawWaterfall);
  const w = canvas.width;
  const h = canvas.height;
  if (!analyser || calm) return;
  if (!waterfallOn) {
    c2.fillStyle = 'rgba(5,6,5,0.06)';
    c2.fillRect(0, 0, w, h);
    return;
  }
  if (bins.length !== analyser.frequencyBinCount) bins = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(bins);
  c2.drawImage(canvas, 0, 0, w, h - 3, 0, 3, w, h - 3);
  const hz = ctx.sampleRate / analyser.fftSize;
  const lo = Math.floor(1500 / hz);
  const hi = Math.ceil(7000 / hz);
  const row = c2.createImageData(w, 3);
  for (let x = 0; x < w; x++) {
    const v = (bins[lo + Math.floor((x / w) * (hi - lo))] ?? 0) / 255;
    const a = Math.pow(v, 2.2);
    for (let y = 0; y < 3; y++) {
      const p = (y * w + x) * 4;
      row.data[p] = 124 + 131 * Math.pow(v, 6);
      row.data[p + 1] = 255;
      row.data[p + 2] = 158 + 97 * Math.pow(v, 6);
      row.data[p + 3] = 255 * a;
    }
  }
  c2.putImageData(row, 0, 0);
}

// ---------- UI helpers ----------
function show(id: string): void {
  for (const s of document.querySelectorAll('.scene')) s.classList.toggle('on', s.id === id);
}
function setCaption(t: string): void {
  $('caption').textContent = t;
}
async function type(el: HTMLElement, text: string, speed = 48): Promise<void> {
  el.textContent = '';
  if (calm) {
    el.textContent = text;
    await sleep(600);
    return;
  }
  for (let i = 0; i < text.length; i++) {
    el.textContent += text[i]!;
    if (i % 2 === 0 && text[i] !== ' ') tick();
    await sleep(text[i] === '.' || text[i] === ',' ? speed * 6 : speed);
  }
}
const ghost = (t: string) => type($('ghost'), t);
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
  return c.kind === 'not-possessed' ? `${nm(c.candle)} is not possessed.` : `One of ${nm(c.a)} or ${nm(c.b)} is possessed.`;
}

// ---------- candles ----------
const slots: HTMLButtonElement[] = [];
function buildCircle(): void {
  const circle = $('circle');
  for (let i = 0; i < PLAYERS; i++) {
    const angle = ((90 + (i * 360) / PLAYERS) * Math.PI) / 180;
    const b = document.createElement('button');
    b.className = 'candle-slot' + (i === YOU ? ' you' : '');
    b.style.left = `${50 + 40 * Math.cos(angle)}%`;
    b.style.top = `${50 + 40 * Math.sin(angle)}%`;
    b.tabIndex = -1;
    b.setAttribute('aria-label', `${nm(i)}, ${NAMES[i]!}`);
    b.innerHTML = `<div class="wax-body"><div class="flame"></div><div class="smoke"></div></div><div class="candle-label">${i + 1} · ${NAMES[i]!}</div>`;
    circle.append(b);
    slots.push(b);
  }
}
const light = (i: number) => slots[i]!.classList.add('lit');

async function whisper(from: number, text: string): Promise<void> {
  const line = $('whisper');
  line.classList.remove('on');
  await sleep(450);
  for (const s of slots) s.classList.remove('talk');
  slots[from]!.classList.add('talk');
  line.innerHTML = '';
  const who = document.createElement('b');
  who.textContent = `${nm(from)} whispers: `;
  line.append(who, `“${text}”`);
  line.classList.add('on');
  tick();
}

function pickCandle(state: GameState): Promise<number> {
  return new Promise((resolve) => {
    const done = (i: number) => {
      for (const s of slots) {
        s.classList.remove('pickable');
        s.tabIndex = -1;
        s.onclick = null;
      }
      resolve(i);
    };
    slots.forEach((s, i) => {
      if (state.banished.has(i)) return;
      s.classList.add('pickable');
      s.tabIndex = 0;
      s.onclick = () => done(i);
    });
  });
}

// ---------- hold to reveal ----------
function holdToReveal(label: string, fill: () => void, minMs = 1100): Promise<void> {
  return new Promise((resolve) => {
    const seal = button('W', 'seal');
    seal.setAttribute('aria-label', label);
    const hint = document.createElement('div');
    hint.className = 'caption';
    hint.textContent = label;
    actions(seal, hint);
    const fate = $('fate');
    let since = 0;
    let stopHeart: (() => void) | null = null;
    let seen = false;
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
      if (performance.now() - since >= minMs) seen = true;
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

function fillFate(role: string, cls: 'possessed' | 'living' | 'omen', detail: string): void {
  const r = $('fate-role');
  r.textContent = role;
  r.className = `role ${cls === 'omen' ? 'living' : cls}`;
  r.style.fontSize = cls === 'omen' ? 'clamp(24px, 6.5vw, 40px)' : '';
  r.style.letterSpacing = cls === 'omen' ? '0.02em' : '';
  $('fate-detail').textContent = detail;
}

function dread(possessed: boolean): void {
  sting(possessed);
  if (calm) return;
  if (possessed) {
    vibrate([380, 90, 380]);
    const f = $('flash');
    f.classList.remove('go');
    void f.offsetWidth;
    f.classList.add('go');
    const sc = $('s-circle');
    sc.classList.remove('shake');
    void sc.offsetWidth;
    sc.classList.add('shake');
  } else {
    vibrate(120);
  }
}

// ---------- the séance ----------
async function discussion(state: GameState, omens: ReadonlyMap<number, Clue>): Promise<void> {
  setCaption('Discuss');
  await ghost('Speak. One of you is lying.');
  const bots = [...omens.keys()].filter((c) => c !== YOU);
  const shuffled = bots.sort(() => Math.random() - 0.5).slice(0, 3);
  const timer = document.createElement('div');
  timer.className = 'timer';
  const skip = button('The circle has chosen');
  actions(timer, skip);
  let left = 30;
  timer.textContent = `0:${String(left).padStart(2, '0')}`;
  const stopHeart = heartLoop(() => 58 + (30 - left) * 2.2, 0.55);
  let skipped = false;
  void clicked(skip).then(() => (skipped = true));
  for (let s = 0; s < 30 && !skipped; s++) {
    if (s % 6 === 1 && shuffled.length) {
      const b = shuffled.shift()!;
      const clue = omens.get(b);
      const others = [...omens.keys()].filter((c) => c !== b);
      const suspect = others[rand(others.length)]!;
      const say =
        clue && Math.random() < 0.7
          ? `The ghost told me ${clueText(clue).replace(/^./, (m) => m.toLowerCase())}`
          : `${nm(suspect)} hasn't said a word.`;
      void whisper(b, say);
    }
    await sleep(1000);
    left--;
    timer.textContent = `0:${String(left).padStart(2, '0')}`;
  }
  stopHeart();
  $('whisper').classList.remove('on');
  for (const s of slots) s.classList.remove('talk');
  void state;
}

async function seance(): Promise<void> {
  const dealt = assignRoles(PLAYERS, Math.random);
  if (!dealt.ok) throw new Error(dealt.error);
  let state: GameState = dealt.state;
  const myRole: Role = state.roles[YOU]!;

  // Ritual
  show('s-ritual');
  startDrone();
  for (const id of ['r1', 'r2', 'r3', 'r4']) {
    $(id).classList.add('on');
    await sleep(2300);
  }
  for (const id of ['r1', 'r2', 'r3', 'r4']) $(id).classList.remove('on');
  await sleep(900);

  // Summoning
  show('s-circle');
  buildCircle();
  await sleep(700);
  await ghost('Who answers my call?');
  const answer = button('Answer the summons');
  actions(answer);
  await clicked(answer);
  actions();
  await ghostSpeak(1, 6, 'Your phone answers');
  light(YOU);
  vibrate(60);
  for (let i = 1; i < PLAYERS; i++) {
    await sleep(700 + rand(1100));
    spiritChirp();
    light(i);
    setCaption(`${NAMES[i]!} has answered`);
  }
  await sleep(1200);
  setCaption('');
  await ghost('Five have answered. One of you is no longer alone.');
  await sleep(900);

  // Possession: silence, then the voice
  droneTo(0.03, 1.2);
  $('ghost').textContent = '';
  setCaption('Silence');
  await sleep(2800);
  await ghostSpeak(2, 30);
  droneTo(0.2, 2);
  vibrate([180, 90, 180, 90, 520]);
  setCaption('Every phone in the room just heard its fate');
  await ghost('Your fate has arrived. Only you may read it.');
  const possessed = myRole === 'Possessed';
  await holdToReveal('Hold the seal to read your fate', () =>
    possessed
      ? fillFate('POSSESSED', 'possessed', 'You are the only one. Lie. Make them banish the living.')
      : fillFate('LIVING', 'living', 'One among you is not what they seem. Find them.'),
  );
  setCaption('');

  // Rounds
  for (let round = 1; ; round++) {
    await sleep(800);
    await ghost(round === 1 ? 'Now I will whisper to each of you.' : 'Again I whisper.');
    await ghostSpeak(1, 26, 'The ghost whispers');
    vibrate([70, 60, 70]);
    const omens = makeOmen(state, Math.random);
    const mine = omens.get(YOU);
    if (mine) {
      await holdToReveal('Hold the seal to hear your omen', () =>
        fillFate(clueText(mine), 'omen', possessed ? 'The ghost lies to its own. Use it.' : 'The ghost never lies to the living.'),
      );
    } else {
      await ghost('The dead hear no omens. Watch.');
    }
    await discussion(state, omens);

    setCaption('Banish');
    await ghost('Point. Then touch the candle the circle chose.');
    const chosen = await pickCandle(state);
    const out = banish(state, chosen);
    if (!out.ok) continue;
    state = out.state;
    slots[chosen]!.classList.remove('lit');
    slots[chosen]!.classList.add('out', 'banished');
    blowOut();
    droneTo(0.02, 0.8);
    $('ghost').textContent = '';
    setCaption('');
    await sleep(2200);
    await ghostSpeak(1, 8, 'The ghost judges');
    droneTo(0.2, 2);
    await type($('ghost'), `${nm(chosen)} was…`, 90);
    await sleep(1300);
    const wasPossessed = out.role === 'Possessed';
    dread(wasPossessed);
    $('ghost').innerHTML = `<span class="verdict ${wasPossessed ? 'possessed' : 'living'}">${wasPossessed ? 'POSSESSED' : 'LIVING'}</span>`;
    await sleep(2600);

    const w = winner(state);
    if (w) {
      await ending(state, w, myRole);
      return;
    }
    await ghost(wasPossessed ? 'Not all of the dark has left.' : 'You banished the living. I am still here.');
    await sleep(1200);
  }
}

async function ending(state: GameState, w: 'living' | 'possessed', myRole: Role): Promise<void> {
  droneTo(w === 'living' ? 0.08 : 0.25, 3);
  const t = $('end-title');
  t.textContent = w === 'living' ? 'THE LIVING PREVAIL' : 'THE POSSESSED TAKE THE HOUSE';
  t.className = `verdict ${w === 'living' ? 'living' : 'possessed'}`;
  const youWon = (w === 'living') === (myRole === 'Living');
  $('end-line').textContent = youWon
    ? myRole === 'Possessed'
      ? 'You fooled every one of them.'
      : 'You found the dark one in time.'
    : myRole === 'Possessed'
      ? 'They saw through you.'
      : 'The ghost fooled you. It always does, once.';
  $('roles-list').replaceChildren(
    ...state.roles.map((r, i) => {
      const d = document.createElement('div');
      d.className = r === 'Possessed' ? 'p' : 'l';
      d.textContent = `${i + 1} · ${NAMES[i]!}: ${r}`;
      return d;
    }),
  );
  show('s-end');
  sting(w === 'possessed');
}

// ---------- start ----------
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
$('again').onclick = () => location.reload();
$('begin').onclick = async () => {
  ($('begin') as HTMLButtonElement).disabled = true;
  await initAudio();
  drawWaterfall();
  await seance();
};
