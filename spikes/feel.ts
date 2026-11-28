// HUSH prototype v5 (spike, not product code). v5: Hush ritual (R35) and the Curse (R36). One device: you + 4 bots at a candle-lit séance table.
// Scene: spikes/hush-scene.ts. Sound and the Ghost's real modem voice: spikes/hush-audio.ts.
// Rules: real roles and win check from src/game/rules, clue engine spikes/hush-clues.ts, bots spikes/hush-bots.ts.
// Design reference for Kiro (docs/planning/12-hush-game-design.md).
import '@fontsource/cinzel/400.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import { assignRoles, banish, winner } from '../src/game/rules';
import type { GameState, Role } from '../src/game/types';
import { makeClue, clueWords, type Statement, type World } from './hush-clues';
import { Bots, type Line } from './hush-bots';
import { playChallenge, CHALLENGES, type ChallengeKind } from './hush-challenges';
import { createScene } from './hush-scene';
import * as sfx from './hush-audio';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const TEST = new URLSearchParams(location.search);
const PACE = TEST.has('fast') ? 0.15 : 1; // ?fast: for testing only
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms * PACE));
const rand = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(xs: readonly T[]): T => xs[rand(xs.length)]!;
const shuffle = <T>(xs: T[]): T[] => xs.sort(() => Math.random() - 0.5);

const PLAYERS = 5;
const YOU = 0;
/** The candles burn out after this many votes; if the Possessed survives, the Ghost wins (simulated: ~37%). */
const LAST_ROUND = 2;
const TALK_SECONDS = 35;
const BOT_NAMES = ['Mia', 'Ravi', 'Sam', 'Lena', 'Arjun', 'Zoe', 'Kabir', 'Nora', 'Leo', 'Isha', 'Dev', 'Ana'];
let NAMES: string[] = ['You'];
const nameIn = (i: number) => (i === YOU ? 'you' : NAMES[i]!);
const words = (s: Statement) => clueWords(s, nameIn);

let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
sfx.setCalm(calm);

const scene = createScene({
  canvas: $<HTMLCanvasElement>('three'),
  labels: $('labels'),
  svg: $('votes') as unknown as SVGSVGElement,
  players: PLAYERS,
  you: YOU,
  level: sfx.voiceLevel,
  calm: () => calm,
});
const tags = scene.tags;

// ---------------------------------------------------------------------
// Saved progress (XP, level, badges): only on this device
// ---------------------------------------------------------------------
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

// ---------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------
function showLayer(id: string): void {
  for (const l of document.querySelectorAll('.layer')) l.classList.toggle('on', l.id === id);
  $('labels').style.opacity = id === 'hud' ? '1' : '0';
  $('calm').hidden = id === 'hud' || id === 'l-challenge'; // keeps the game screen clear on phones
}
function step(n: number): void {
  [...$('steps').children].forEach((s, i) => {
    s.classList.toggle('on', i === n);
    s.classList.toggle('done', i < n);
  });
}
function status(text: string): void {
  const s = $('status');
  s.textContent = text;
  s.classList.toggle('on', text !== '');
}
function pinClue(text: string): void {
  const c = $('myclue');
  c.innerHTML = text ? '<b>Your clue:</b> ' : '';
  if (text) c.append(text);
  c.classList.toggle('on', text !== '');
}
async function say(text: string, ghostVoice = false): Promise<void> {
  const el = $('say');
  el.classList.toggle('ghost', ghostVoice);
  el.textContent = '';
  if (calm || !ghostVoice) {
    el.textContent = text;
    await sleep(500 + text.length * 18);
    return;
  }
  for (let i = 0; i < text.length; i++) {
    el.textContent += text[i]!;
    if (i % 2 === 0 && text[i] !== ' ') sfx.tick();
    await sleep(text[i] === '.' || text[i] === ',' ? 170 : 30);
  }
  await sleep(350);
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
  const max = innerWidth / innerHeight < 0.9 ? 3 : 4;
  while (box.children.length > max) box.firstElementChild!.remove();
  sfx.tick();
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

function holdToSee(label: string, fill: () => void, minMs = 1000): Promise<void> {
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
      stopHeart = sfx.heartLoop(() => 70);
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
function fillFate(big: string, cls: 'red' | 'green' | 'clue' | 'curse', why: string): void {
  const b = $('fate-big');
  b.textContent = big;
  b.className = `big ${cls === 'clue' ? 'green clue' : cls === 'curse' ? 'red clue' : cls}`;
  $('fate-why').textContent = why;
}

/** Tap one living player's name tag. soft = green (trust), else red. */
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

function jolt(possessed: boolean): void {
  if (calm) return;
  const f = $('flash');
  if (possessed) {
    document.body.classList.remove('glitch');
    void document.body.offsetWidth;
    document.body.classList.add('glitch');
    setTimeout(() => document.body.classList.remove('glitch'), 500);
    f.classList.remove('go');
    void f.offsetWidth;
    f.classList.add('go');
    sfx.vibrate([380, 90, 380]);
  } else sfx.vibrate(120);
  const hud = $('hud');
  hud.classList.remove('shake');
  void hud.offsetWidth;
  if (possessed) hud.classList.add('shake');
}

/** Hush ritual (R35): every phone shows HUSH while the Ghost speaks; talking can drown out a clue. */
async function hush(voice: () => Promise<void>, sub = 'Stay silent while the Ghost speaks'): Promise<void> {
  $('hush-sub').textContent = sub;
  $('hush').classList.add('on');
  sfx.vibrate(40);
  try {
    await sleep(700);
    await voice();
  } finally {
    $('hush').classList.remove('on');
    $<HTMLButtonElement>('hush-curse').hidden = true;
  }
}

/** The Curse (R36): ghost-like tones from a player's phone, on top of the Ghost's voice. */
function curseNoise(): void {
  for (let k = 0; k < 3; k++) setTimeout(() => void sfx.ghostVoice(4), k * 260);
  if (calm) return;
  document.body.classList.remove('glitch');
  void document.body.offsetWidth;
  document.body.classList.add('glitch');
  setTimeout(() => document.body.classList.remove('glitch'), 500);
}

// ---------------------------------------------------------------------
// Varied text: no two nights sound the same
// ---------------------------------------------------------------------
const OPENERS = ['Lights off. Phones up. Nobody laughs.', 'Turn off the lights. Lean in.', 'Sit close. Keep your phone near you.'];
const GHOST_HELLO = ['Who dares to sit at my table?', 'I can hear your hearts. Who is here?', 'Who answers the call?'];
const GHOST_CHOSEN = ['One of you is not alone tonight.', 'Someone at this table already belongs to me.', 'I have chosen one of you. Find them before dawn.'];
const TAUNTS = [(n: string) => `${n}… I saw what you hid.`, (n: string) => `${n}, your candle trembles.`, () => 'Someone here is lying to you.', (n: string) => `Ask ${n} what they heard.`];
const PRESSURE = ['You haven’t said a word. Why?', 'What’s your clue? Tell us.', 'You’re very quiet tonight…', 'Your hands are shaking. It’s you.'];
const recent: string[] = [];
let youCursed = false; // nobody asks a cursed player for their clue
/** Pick a line nobody said in the last few messages. */
function fresh(options: string[]): string {
  const left = options.filter((o) => !recent.includes(o));
  const line = pick(left.length ? left : options);
  recent.push(line);
  if (recent.length > 6) recent.shift();
  return line;
}
const lineText = (l: Line): string => {
  switch (l.kind) {
    case 'claim':
      return `My clue: ${words(l.s)}`;
    case 'accuse':
      return l.target === YOU ? fresh(PRESSURE.filter((p) => !(youCursed && p.includes('clue')))) : fresh([`I don’t trust ${NAMES[l.target]!}.`, `${NAMES[l.target]!} is acting strange.`, `It’s ${NAMES[l.target]!}. I’m sure.`, `Watch ${NAMES[l.target]!}’s face.`, `${NAMES[l.target]!} changed the subject. Again.`, `My gut says ${NAMES[l.target]!}.`]);
    case 'trust':
      return l.target === YOU ? 'I believe you.' : `${NAMES[l.target]!} is fine, I think.`;
    case 'defend':
      return l.blame === YOU ? fresh(['Not me! Maybe it’s you.', 'Me? Look at yourself first.']) : fresh([`Not me! Look at ${NAMES[l.blame]!}.`, `I’m human, I swear. Check ${NAMES[l.blame]!}.`, `Why me? ${NAMES[l.blame]!} hasn’t said a word.`]);
  }
};
const myLineText = (l: Line): string => {
  switch (l.kind) {
    case 'accuse':
      return `I think it’s ${NAMES[l.target]!}.`;
    case 'defend':
      return `I’m human! Look at ${NAMES[l.blame]!}.`;
    case 'trust':
      return `I trust ${NAMES[l.target]!}.`;
    case 'claim':
      return `My clue: ${words(l.s)}`;
  }
};

type GhostEvent = 'none' | 'blackout' | 'truth' | 'double' | 'silence';
const EVENTS: Record<Exclude<GhostEvent, 'none'>, { title: string; line: string }> = {
  blackout: { title: 'Blackout', line: 'One candle goes dark. That player gets no clue.' },
  truth: { title: 'A gift of truth', line: 'Tonight I tell everyone one truth.' },
  double: { title: 'Double clue', line: 'Win my challenge and I give you two clues.' },
  silence: { title: 'Silence', line: 'Nobody speaks. Watch their faces.' },
};
const RULES: Record<ChallengeKind, [string, string]> = {
  song: ['Repeat the ghost’s song', 'The ghost plays 4 runes. Tap them back in the same order.'],
  knocks: ['Count the knocks', 'The ghost knocks on the door. Count every knock.'],
  catch: ['Catch the spirit', 'A spirit appears 4 times. Tap it at least 3 times.'],
};

// ---------------------------------------------------------------------
// The game
// ---------------------------------------------------------------------
async function howTo(): Promise<void> {
  const slides = [
    ['👻', 'One phone is the Ghost', 'Put it in the middle. It talks to every phone in the room with sound. No internet.'],
    ['🤫', 'One of you is Possessed', 'The Ghost secretly picks a player. Only they know. Everyone else is human.'],
    ['🧩', 'Win the Ghost’s challenge', 'Beat a quick challenge to get a clear clue. Fail, and your clue is foggy.'],
    ['🗳️', 'Talk. Accuse. Vote.', 'Share clues, call out liars, vote someone out. Only 2 votes before dawn.'],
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
    sfx.tick();
  }
}

type Score = { challengesWon: number; challengesPlayed: number; rightVotes: number; firstRoundCatch: boolean };

async function game(): Promise<void> {
  NAMES = ['You', ...shuffle([...BOT_NAMES]).slice(0, PLAYERS - 1)];
  scene.setNames(NAMES);
  const dealt = assignRoles(PLAYERS, Math.random);
  if (!dealt.ok) throw new Error(dealt.error);
  let state: GameState = dealt.state;
  // ?role=possessed|human and ?curse: for testing only
  const want = TEST.get('role');
  if (want) {
    const roles = [...state.roles];
    const p = roles.indexOf('Possessed');
    const target = want === 'possessed' ? YOU : p === YOU ? 1 : p;
    [roles[p], roles[target]] = [roles[target]!, roles[p]!];
    state = { ...state, roles };
  }
  const myRole: Role = state.roles[YOU]!;
  const possessed = myRole === 'Possessed';
  const botSeats = [1, 2, 3, 4];
  const bots = new Bots(state.roles, botSeats, Math.random);
  const score: Score = { challengesWon: 0, challengesPlayed: 0, rightVotes: 0, firstRoundCatch: false };
  const aliveSet = () => new Set([...Array(PLAYERS).keys()].filter((i) => !state.banished.has(i)));
  const talkTimers = new Map<number, number>();
  const talk = (b: number) => {
    scene.figure(b, 'talk');
    clearTimeout(talkTimers.get(b));
    talkTimers.set(b, window.setTimeout(() => !state.banished.has(b) && scene.figure(b, 'idle'), 1700));
  };

  showLayer('hud');
  step(-1);
  scene.start();
  sfx.startDrone();
  await say(pick(OPENERS));
  await say(pick(GHOST_HELLO), true);
  const join = button('Join');
  actions(join);
  status('Tap Join: your phone answers the Ghost');
  await clicked(join);
  actions();
  status('');
  await say('');
  await sfx.ghostVoice(4);
  scene.candle(YOU, true);
  sfx.vibrate(60);
  for (const i of botSeats) {
    await sleep(350 + rand(450));
    sfx.botChirp();
    scene.candle(i, true);
    scene.figure(i, 'idle');
    status(`${NAMES[i]!} joined`);
  }
  await sleep(600);
  status('');
  await say(pick(GHOST_CHOSEN), true);

  sfx.droneTo(0.03, 1);
  await say('When I speak, you hush.', true);
  await hush(() => sfx.ghostVoice(10), 'Stay silent. Talking can drown out the Ghost.');
  sfx.droneTo(0.2, 2);
  sfx.vibrate([180, 90, 180, 90, 520]);
  step(0);
  await say('Your secret role is here.', true);
  await holdToSee('Hold to see your role', () =>
    possessed ? fillFate('POSSESSED', 'red', 'Keep it secret. Lie. Survive until dawn.') : fillFate('HUMAN', 'green', 'One player is possessed. Catch them before dawn.'),
  );

  const challengeOrder = shuffle([...CHALLENGES]);
  let lastEvent: GhostEvent = 'none';
  let curseUsed = false;
  const possessedSeat = state.roles.indexOf('Possessed');
  for (let round = 1; ; round++) {
    let alive = aliveSet();
    const world: World = { roles: state.roles, alive };
    pinClue('');
    $('chat').replaceChildren();
    let event: GhostEvent = 'none';
    if (round > 1) event = pick((['blackout', 'truth', 'double', 'silence', 'none'] as GhostEvent[]).filter((e) => e !== lastEvent));
    lastEvent = event;
    $('event').textContent = `${round === LAST_ROUND ? 'Last vote before dawn' : `Round ${round} of ${LAST_ROUND}`}${event === 'none' ? '' : ` · ${EVENTS[event].title}`}`;
    if (round === LAST_ROUND) await say('The candles burn low. One last vote before dawn.', true);
    let dark = -1;
    if (event !== 'none') {
      await say(EVENTS[event].line, true);
      if (event === 'blackout') {
        dark = pick([...alive]);
        scene.candle(dark, false);
        sfx.blow();
        await say(dark === YOU ? 'Your candle is dark. No clue for you.' : `${NAMES[dark]!}’s candle is dark.`);
      } else if (event === 'truth') {
        const humans = [...alive].filter((i) => state.roles[i] === 'Living' && i !== YOU);
        if (humans.length) {
          const h = pick(humans);
          scene.orb('gold');
          setTimeout(() => scene.orb('green'), 2500);
          bots.everyoneLearns({ kind: 'human', a: h });
          chat('ghost', '', `👻 ${NAMES[h]!} is human.`);
          await sleep(1000);
        }
      }
    }

    // Clue
    step(1);
    let myClues: Statement[] = [];
    // The Curse: the cursing phone and its neighbours at the table lose this clue (sound is local)
    let cursed: number[] = [];
    if (dark !== YOU) {
      const won = await runChallenge(challengeOrder[(round - 1) % challengeOrder.length]!);
      score.challengesPlayed++;
      if (won) score.challengesWon++;
      let curser = !curseUsed && possessedSeat !== YOU && alive.has(possessedSeat) && (TEST.has('curse') || Math.random() < 0.45) ? possessedSeat : -1;
      await hush(async () => {
        const voice = sfx.ghostVoice(8);
        if (possessed && !curseUsed) {
          const btn = $<HTMLButtonElement>('hush-curse');
          btn.hidden = false;
          btn.focus();
          const r = await Promise.race([voice.then(() => 'done' as const), clicked(btn).then(() => 'curse' as const)]);
          btn.hidden = true;
          if (r === 'curse') {
            curser = YOU;
            curseNoise();
          }
        } else if (curser >= 0) setTimeout(curseNoise, 1500 * PACE);
        await voice;
      });
      if (curser >= 0) {
        curseUsed = true;
        cursed = [curser - 1, curser, curser + 1].map((s) => (s + PLAYERS) % PLAYERS).filter((s) => alive.has(s) && s !== dark);
      }
      sfx.vibrate([70, 60, 70]);
      if (cursed.includes(YOU)) {
        await holdToSee('Hold to see your clue', () =>
          fillFate(
            'The Ghost’s words were cursed.',
            'curse',
            curser === YOU ? 'Your curse drowned your own clue too. Say it happened to you.' : 'A phone near you drowned out the Ghost. Whoever did it sits close to you.',
          ),
        );
        pinClue('Cursed. No clue this round.');
      } else {
        const n = event === 'double' && won ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const c = makeClue(YOU, world, Math.random, !won);
          if (c && !myClues.some((m) => JSON.stringify(m) === JSON.stringify(c))) myClues.push(c);
        }
        const text = myClues.map(words).join('\n');
        await holdToSee(myClues.length === 2 ? 'Hold to see your 2 clues' : 'Hold to see your clue', () =>
          fillFate(text || 'The Ghost said nothing.', 'clue', possessed ? 'Your clue might be a lie. Use it.' : won ? 'Clues for humans are always true.' : 'A foggy clue. Still true, but vague.'),
        );
        pinClue(myClues.map(words).join(' '));
      }
    }
    for (const b of botSeats) {
      if (alive.has(b) && b !== dark && !cursed.includes(b) && Math.random() < 0.5) bots.readClue(b, makeClue(b, world, Math.random, Math.random() < 0.3));
    }
    if (cursed.length) bots.cursed(cursed);

    if (event === 'silence') {
      const t = document.createElement('div');
      t.className = 'timer';
      actions(t);
      for (let s = 6; s > 0; s--) {
        t.textContent = String(s);
        sfx.heartbeat(0.4);
        await sleep(1000);
      }
      actions();
    }

    // Talk
    step(2);
    bots.newRound();
    await discussion(alive, myClues, cursed);

    // Vote
    step(3);
    const out = await voting(alive);
    const res = banish(state, out);
    if (!res.ok) continue;
    state = res.state;
    alive = aliveSet();
    const caught = res.role === 'Possessed';
    if (caught && round === 1) score.firstRoundCatch = true;

    // The reveal: everything goes dark except the accused
    actions();
    $('chat').replaceChildren();
    pinClue('');
    scene.focus(out);
    sfx.droneTo(0.02, 0.6);
    await say(`${out === YOU ? 'You were' : `${NAMES[out]!} was`}…`, true);
    for (let k = 0; k < 3; k++) {
      sfx.heartbeat(0.6 + k * 0.2);
      await sleep(650 - k * 120);
    }
    await hush(() => sfx.ghostVoice(3));
    scene.clearArrows();
    if (caught) {
      sfx.scream();
      jolt(true);
      if (out !== YOU) scene.figure(out, 'possessed');
      scene.orb('red');
      setTimeout(() => scene.orb('green'), 3500);
      sfx.sting(true);
    } else {
      jolt(false);
      sfx.sting(false);
      if (out !== YOU) scene.figure(out, 'gone');
    }
    $('say').innerHTML = `<span class="verdict ${caught ? 'red' : 'green'}">${caught ? 'POSSESSED' : 'HUMAN'}</span>`;
    await sleep(1800);
    scene.candle(out, false);
    scene.smoke(out);
    sfx.blow();
    if (caught && out !== YOU) scene.figure(out, 'gone');
    scene.focus(-1);
    for (const i of alive) scene.candle(i, true);
    sfx.droneTo(0.2, 2);
    await sleep(900);

    const w = winner(state) ?? (round >= LAST_ROUND ? 'possessed' : null);
    if (w) {
      ending(state, w, myRole, score, winner(state) === null);
      return;
    }
    await say(caught ? 'You caught one. The Ghost is not done.' : 'Wrong! The possessed player is still here.', true);
  }

  async function runChallenge(kind: ChallengeKind): Promise<boolean> {
    showLayer('l-challenge');
    const [title, rule] = RULES[kind];
    $('ch-title').textContent = title;
    $('ch-hint').textContent = '';
    $('ch-result').textContent = '';
    $('ch-result').className = 'ch-result';
    const p = document.createElement('p');
    p.className = 'rule';
    p.textContent = rule;
    const ready = button('Ready');
    $('ch-area').replaceChildren(p, ready);
    await clicked(ready);
    for (const n of ['3', '2', '1']) {
      const c = document.createElement('div');
      c.className = 'count3';
      c.textContent = n;
      $('ch-area').replaceChildren(c);
      sfx.tone(n === '1' ? 660 : 440, 0.15);
      await sleep(600);
    }
    const won = await playChallenge(kind, { area: $('ch-area'), title: $('ch-title'), hint: $('ch-hint'), tone: sfx.tone, knock: sfx.knock, tick: sfx.tick, wait: sleep, vibrate: sfx.vibrate });
    const r = $('ch-result');
    r.textContent = won ? 'You win a clear clue!' : 'Too bad. Your clue will be foggy.';
    r.className = `ch-result ${won ? 'ok' : 'bad'}`;
    if (won) sfx.tone(1046, 0.4);
    await sleep(1300);
    showLayer('hud');
    return won;
  }

  async function discussion(alive: ReadonlySet<number>, myClues: Statement[], cursed: readonly number[]): Promise<void> {
    youCursed = cursed.includes(YOU);
    await say('Talk! Who is possessed?');
    // Cursed players say so first; the curser (if a bot) blends in by saying the same
    for (const b of shuffle(cursed.filter((s) => s !== YOU))) {
      talk(b);
      chat('bot', NAMES[b]!, fresh(['I got nothing! Something drowned out the Ghost.', 'My clue is gone. Someone cursed it.', 'Nothing came through. Who was making that noise?']));
      await sleep(900);
    }
    if (cursed.includes(YOU)) chat('me', 'You', 'My clue is gone too!');
    if (cursed.length) chat('ghost', '', '👻 Someone at this table cursed my words.');
    const timer = document.createElement('div');
    timer.className = 'timer';
    const chips = document.createElement('div');
    chips.className = 'row';
    const accuse = button('🫵 Accuse', 'chip');
    const defend = button('🛡️ Defend me', 'chip');
    const share = button('📜 Share clue', 'chip');
    const fake = button('🎭 Fake a clue', 'chip');
    share.disabled = myClues.length === 0;
    chips.append(accuse, defend, share);
    if (possessed) chips.append(fake);
    const voteNow = button('Vote now', 'btn ghosty small-btn');
    if (alive.has(YOU)) actions(timer, chips, voteNow);
    else actions(timer, voteNow);
    setTimeout(() => void say(''), 1400 * PACE); // the step bar already says Talk; free the space for chat
    let ended = false;
    void clicked(voteNow).then(() => (ended = true));
    let busy = false;
    let picking: { cancel: () => void } | null = null;
    let lastISpoke = performance.now();

    const speak = (from: number, line: Line) => {
      if (from === YOU) {
        lastISpoke = performance.now();
        chat('me', 'You', myLineText(line));
      } else {
        talk(from);
        chat('bot', NAMES[from]!, lineText(line));
      }
      bots.hear(from, line);
    };
    const withTarget = async (btn: HTMLButtonElement, hint: string, soft: boolean, after: (t: number) => Promise<void>) => {
      if (busy) return;
      busy = true;
      btn.classList.add('on');
      status(hint);
      const p = pickPlayer(alive, { soft, notYou: true });
      picking = p;
      const t = await p.done;
      picking = null;
      status('');
      btn.classList.remove('on');
      if (t >= 0) await after(t);
      busy = false;
    };
    const answerFrom = async (accused: number) => {
      await sleep(1100);
      if (!alive.has(accused) || ended) return;
      speak(accused, bots.reply(accused, YOU, alive));
      const ally = bots.agreer(accused, YOU, alive);
      if (ally !== null) {
        await sleep(1000);
        if (!ended) speak(ally, { kind: 'accuse', target: accused });
      }
    };
    accuse.onclick = () =>
      void withTarget(accuse, 'Tap who you accuse', false, async (t) => {
        speak(YOU, { kind: 'accuse', target: t });
        await answerFrom(t);
      });
    defend.onclick = () =>
      void withTarget(defend, 'Tap who to blame instead', false, async (t) => {
        speak(YOU, { kind: 'defend', blame: t });
        await answerFrom(t);
      });
    share.onclick = () => {
      if (busy) return;
      share.disabled = true;
      for (const c of myClues) speak(YOU, { kind: 'claim', s: c });
    };
    fake.onclick = () =>
      void withTarget(fake, 'Tap who to frame', false, async (t) => {
        const others = [...alive].filter((i) => i !== t && i !== YOU);
        const ids = [t, pick(others)].sort((x, y) => x - y);
        speak(YOU, { kind: 'claim', s: { kind: 'one-of', ids } });
      });

    // The Ghost stirs things up
    const others = [...alive].filter((i) => i !== YOU);
    if (Math.random() < 0.7) {
      const who = pick(others);
      chat('ghost', '', `👻 ${pick(TAUNTS)(NAMES[who]!)}`);
    }

    const talkers = [...others];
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
    // each pressure line at most once per round; nobody asks a cursed player for their clue
    const pressure = shuffle(PRESSURE.filter((p) => !(youCursed && p.includes('clue'))));
    let left = TALK_SECONDS;
    const stopHeart = sfx.heartLoop(() => 60 + (TALK_SECONDS - left) * 2, 0.4);
    let nextBot = 2;
    while (left > 0 && !ended) {
      timer.textContent = `0:${String(left).padStart(2, '0')}`;
      timer.style.color = left <= 10 ? 'var(--red)' : '';
      const elapsed = TALK_SECONDS - left;
      if (elapsed >= nextBot && !busy) {
        const b = nextTalker();
        const quiet = alive.has(YOU) && performance.now() - lastISpoke > 9000 * PACE;
        if (quiet && pressure.length && Math.random() < 0.45) {
          talk(b);
          chat('bot', NAMES[b]!, pressure.pop()!);
          bots.hear(b, { kind: 'accuse', target: YOU });
        }
        else speak(b, bots.speak(b, alive));
        nextBot = elapsed + 4 + rand(3);
      }
      await sleep(1000);
      left--;
    }
    stopHeart();
    (picking as { cancel: () => void } | null)?.cancel();
    actions();
  }

  async function voting(alive: ReadonlySet<number>): Promise<number> {
    await say(alive.has(YOU) ? 'Vote! Tap who you want out.' : 'You are out. Watch them vote.');
    if (alive.has(YOU)) status('Tap a name to vote');
    const tally = new Map<number, number>();
    const cast = (from: number, to: number) => {
      tally.set(to, (tally.get(to) ?? 0) + 1);
      scene.addArrow(from, to);
      const c = scene.counts[to]!;
      c.textContent = `×${tally.get(to)}`;
      c.classList.add('on');
      sfx.tick();
    };
    if (alive.has(YOU)) {
      const mine = await pickPlayer(alive, { notYou: true }).done;
      status('');
      cast(YOU, mine);
      if (state.roles[mine] === 'Possessed') score.rightVotes++;
    }
    for (const b of shuffle([...alive].filter((i) => i !== YOU))) {
      await sleep(700);
      const v = bots.vote(b, alive);
      talk(b);
      status(`${NAMES[b]!} votes ${v === YOU ? 'you' : NAMES[v]!}`);
      cast(b, v);
    }
    await sleep(1000);
    status('');
    const top = Math.max(...tally.values());
    const tied = [...tally.keys()].filter((k) => tally.get(k) === top);
    if (tied.length > 1) {
      await say('A tie! The Ghost decides…', true);
      await sleep(700);
    }
    return pick(tied);
  }
}

function ending(state: GameState, w: 'living' | 'possessed', myRole: Role, score: Score, dawn: boolean): void {
  sfx.droneTo(w === 'living' ? 0.08 : 0.25, 3);
  const won = (w === 'living') === (myRole === 'Living');
  const t = $('end-title');
  t.textContent = w === 'living' ? 'HUMANS WIN' : 'THE GHOST WINS';
  t.className = `verdict ${w === 'living' ? 'green' : 'red'}`;
  $('end-line').textContent = dawn
    ? myRole === 'Possessed'
      ? 'Dawn broke and you were still at the table. Well played.'
      : 'Dawn broke. The possessed player survived the night.'
    : myRole === 'Possessed'
      ? won
        ? 'Nobody caught you. Well played.'
        : 'They caught you!'
      : won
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
  sfx.sting(w === 'possessed');
  if (won) sfx.vibrate([60, 60, 60, 60, 200]);
}

// ---------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------
const calmBtn = $<HTMLButtonElement>('calm');
const syncCalm = () => {
  document.body.classList.toggle('calm', calm);
  calmBtn.textContent = `Calm mode: ${calm ? 'on' : 'off'}`;
  calmBtn.setAttribute('aria-pressed', String(calm));
  sfx.setCalm(calm);
};
calmBtn.onclick = () => {
  calm = !calm;
  syncCalm();
};
syncCalm();
const rec = loadProgress();
$('record').textContent = rec.games > 0 ? `Level ${levelOf(rec.xp)} · ${rec.wins} wins in ${rec.games} games` : 'Try it now: you play with 4 bots on this phone. Sound up.';
$('friends').onclick = () => showLayer('l-friends');
$('friends-back').onclick = () => showLayer('l-title');
$('again').onclick = () => location.reload();
$('play').onclick = async () => {
  ($('play') as HTMLButtonElement).disabled = true;
  await sfx.initAudio();
  await howTo();
  await game();
};
