// HUSH prototype clue challenges (spike). Win = a clear clue, lose = a faint (vaguer) clue.
// Three short games so every round feels different: memory, listening, speed.

export type ChallengeKind = 'song' | 'knocks' | 'catch';
export const CHALLENGES: ChallengeKind[] = ['song', 'knocks', 'catch'];

export type Kit = {
  area: HTMLElement; // where the challenge draws
  title: HTMLElement;
  hint: HTMLElement;
  tone: (freq: number, secs: number) => void;
  knock: () => void;
  tick: () => void;
  wait: (ms: number) => Promise<void>; // real time, not sped up
  vibrate: (p: number | number[]) => void;
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
};

export async function playChallenge(kind: ChallengeKind, kit: Kit): Promise<boolean> {
  kit.area.replaceChildren();
  if (kind === 'song') return song(kit);
  if (kind === 'knocks') return knocks(kit);
  return catchSpirit(kit);
}

/** The ghost plays 4 runes; tap them back in the same order. */
async function song(kit: Kit): Promise<boolean> {
  kit.title.textContent = 'Repeat the ghost’s song';
  kit.hint.textContent = 'Watch and listen…';
  const runes = [
    { sym: '☾', f: 392 },
    { sym: '✶', f: 494 },
    { sym: '☉', f: 587 },
    { sym: '✦', f: 740 },
  ];
  const grid = el('div', 'rune-grid');
  const btns = runes.map((r) => {
    const b = el('button', 'rune', r.sym);
    b.disabled = true;
    grid.append(b);
    return b;
  });
  kit.area.append(grid);
  const seq = Array.from({ length: 4 }, () => Math.floor(Math.random() * 4));
  await kit.wait(700);
  for (const i of seq) {
    btns[i]!.classList.add('lit');
    kit.tone(runes[i]!.f, 0.38);
    await kit.wait(480);
    btns[i]!.classList.remove('lit');
    await kit.wait(160);
  }
  kit.hint.textContent = 'Your turn: tap the same order.';
  btns.forEach((b) => (b.disabled = false));
  return new Promise((resolve) => {
    let at = 0;
    const timeout = setTimeout(() => finish(false), 9000);
    const finish = (ok: boolean) => {
      clearTimeout(timeout);
      btns.forEach((b) => {
        b.disabled = true;
        b.onclick = null;
      });
      resolve(ok);
    };
    btns.forEach((b, i) => {
      b.onclick = () => {
        kit.tone(runes[i]!.f, 0.25);
        b.classList.add('lit');
        setTimeout(() => b.classList.remove('lit'), 180);
        if (i !== seq[at]) {
          b.classList.add('wrong');
          kit.vibrate(200);
          finish(false);
          return;
        }
        at++;
        if (at === seq.length) finish(true);
      };
    });
  });
}

/** The ghost knocks a few times in the dark; how many? */
async function knocks(kit: Kit): Promise<boolean> {
  kit.title.textContent = 'Count the knocks';
  kit.hint.textContent = 'Listen carefully…';
  const door = el('div', 'door', '🚪');
  kit.area.append(door);
  const n = 4 + Math.floor(Math.random() * 5);
  await kit.wait(800);
  for (let k = 0; k < n; k++) {
    kit.knock();
    door.classList.add('hit');
    setTimeout(() => door.classList.remove('hit'), 120);
    await kit.wait(260 + Math.random() * 420);
  }
  kit.hint.textContent = 'How many knocks?';
  const choices = [n - 1, n, n + 1].sort(() => Math.random() - 0.5);
  const row = el('div', 'choice-row');
  kit.area.append(row);
  return new Promise((resolve) => {
    for (const c of choices) {
      const b = el('button', 'choice', String(c));
      b.onclick = () => {
        kit.tick();
        for (const x of row.children) (x as HTMLButtonElement).disabled = true;
        b.classList.add(c === n ? 'right' : 'wrong');
        resolve(c === n);
      };
      row.append(b);
    }
  });
}

/** A spirit flickers in random places; tap it 3 times out of 4. */
async function catchSpirit(kit: Kit): Promise<boolean> {
  kit.title.textContent = 'Catch the spirit';
  kit.hint.textContent = 'Tap it 3 times. Be quick.';
  const field = el('div', 'field');
  kit.area.append(field);
  let caught = 0;
  await kit.wait(700);
  for (let k = 0; k < 4; k++) {
    const w = el('button', 'wisp', '👻');
    w.style.left = `${8 + Math.random() * 74}%`;
    w.style.top = `${8 + Math.random() * 70}%`;
    w.setAttribute('aria-label', 'Spirit');
    let hit = false;
    w.onpointerdown = () => {
      if (hit) return;
      hit = true;
      caught++;
      kit.tone(880, 0.12);
      w.classList.add('got');
    };
    field.append(w);
    await kit.wait(900);
    w.remove();
    kit.hint.textContent = `Caught ${caught} of ${k + 1}`;
    await kit.wait(250 + Math.random() * 400);
  }
  return caught >= 3;
}
