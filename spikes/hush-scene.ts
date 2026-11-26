// HUSH prototype 3D scene (spike): a candle-lit séance table seen from your seat, hooded figures in the
// other seats, a ghost orb that pulses with the modem voice, bloom glow and drifting dust. Built in code
// with three.js: no downloaded models, works offline.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export type FigureState = 'idle' | 'talk' | 'gone' | 'possessed';
export type OrbColor = 'green' | 'red' | 'gold';

type Seat = {
  candle: THREE.Group;
  flame: THREE.Sprite;
  light: THREE.PointLight;
  lit: boolean;
  seed: number;
  figure: THREE.Group | null;
  head: THREE.Group | null;
  eyes: THREE.Object3D[];
  eyeLight: THREE.PointLight | null;
  mats: THREE.MeshStandardMaterial[];
  state: FigureState;
  fade: number;
};

const rnd = (n: number) => Math.floor(Math.random() * n);

function canvasTex(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 128, h = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const radial = (stops: [number, string][]) =>
  canvasTex((g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (const [at, col] of stops) grad.addColorStop(at, col);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  });

export function createScene(opts: {
  canvas: HTMLCanvasElement;
  labels: HTMLElement;
  svg: SVGSVGElement;
  players: number;
  you: number;
  level: () => number;
  calm: () => boolean;
}) {
  const { canvas, labels, svg, players, you } = opts;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040504);
  scene.fog = new THREE.FogExp2(0x040504, 0.085);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);
  scene.add(new THREE.HemisphereLight(0x2a3a44, 0x000000, 0.5));
  const moon = new THREE.DirectionalLight(0x6f86a8, 0.35); // cold back light so the hooded figures read against the dark
  moon.position.set(0, 4, -6);
  scene.add(moon);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.35, 0.6); // only flames and the orb glow
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---- textures
  const flameTex = canvasTex(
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
  const tableTex = canvasTex(
    (g, S) => {
      g.fillStyle = '#1e120a';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 260; i++) {
        g.strokeStyle = `rgba(${60 + rnd(40)},${36 + rnd(20)},${20 + rnd(10)},${0.08 + Math.random() * 0.12})`;
        g.lineWidth = 1 + Math.random() * 3;
        g.beginPath();
        const y = Math.random() * S;
        g.moveTo(0, y);
        g.bezierCurveTo(S * 0.3, y + rnd(40) - 20, S * 0.7, y + rnd(40) - 20, S, y + rnd(30) - 15);
        g.stroke();
      }
      const cx = S / 2;
      g.strokeStyle = 'rgba(214,190,140,0.5)';
      g.lineWidth = 3;
      for (const r of [0.34, 0.4, 0.12]) {
        g.beginPath();
        g.arc(cx, cx, S * r, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = 'rgba(224,200,150,0.65)';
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
  const smokeTex = radial([[0, 'rgba(200,200,200,0.55)'], [1, 'rgba(200,200,200,0)']]);

  // ---- world (re-laid out for portrait screens)
  const world = new THREE.Group();
  scene.add(world);
  const wood = new THREE.MeshStandardMaterial({ color: 0x22150b, roughness: 0.8 });
  const table = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.2, 96), [wood, new THREE.MeshStandardMaterial({ map: tableTex, roughness: 0.7 }), wood]);
  table.position.y = -0.1;
  world.add(table);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.2;
  scene.add(floor);

  const seats: Seat[] = [];
  for (let i = 0; i < players; i++) {
    const candle = new THREE.Group();
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.05, 32), new THREE.MeshStandardMaterial({ color: 0x3a3026, metalness: 0.6, roughness: 0.45 }));
    dish.position.y = 0.025;
    const h = 0.48 + (i % 3) * 0.08;
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, h, 24), new THREE.MeshStandardMaterial({ color: 0xeadfc4, roughness: 0.55, emissive: 0x2a1a08, emissiveIntensity: 0.4 }));
    wax.position.y = 0.05 + h / 2;
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    flame.scale.set(0.15, 0.3, 1);
    flame.position.y = 0.05 + h + 0.13;
    const light = new THREE.PointLight(0xffa64d, 0, 7, 2);
    light.position.y = flame.position.y + 0.05;
    candle.add(dish, wax, flame, light);
    world.add(candle);

    let figure: THREE.Group | null = null;
    let head: THREE.Group | null = null;
    const eyes: THREE.Object3D[] = [];
    let eyeLight: THREE.PointLight | null = null;
    const mats: THREE.MeshStandardMaterial[] = [];
    if (i !== you) {
      const cloth = new THREE.MeshStandardMaterial({ color: 0x4a4258, roughness: 0.85, emissive: 0x120f18, emissiveIntensity: 1, transparent: true });
      const voidMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1, transparent: true });
      mats.push(cloth, voidMat);
      figure = new THREE.Group();
      const profile = [
        new THREE.Vector2(0.0, -0.7),
        new THREE.Vector2(0.62, -0.7),
        new THREE.Vector2(0.56, 0.1),
        new THREE.Vector2(0.42, 0.62),
        new THREE.Vector2(0.24, 0.86),
        new THREE.Vector2(0.0, 0.9),
      ];
      const robe = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), cloth);
      head = new THREE.Group();
      head.position.y = 1.05;
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.7), cloth);
      hood.scale.set(1, 1.18, 1);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), voidMat);
      face.position.set(0, -0.04, 0.27);
      for (const x of [-0.07, 0.07]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3030 }));
        e.position.set(x, 0.0, 0.29);
        e.visible = false;
        eyes.push(e);
        head.add(e);
      }
      eyeLight = new THREE.PointLight(0xff2a2a, 0, 3, 2);
      eyeLight.position.set(0, 0, 0.5);
      head.add(hood, face, eyeLight);
      figure.add(robe, head);
      world.add(figure);
    }
    seats.push({ candle, flame, light, lit: false, seed: Math.random() * 100, figure, head, eyes, eyeLight, mats, state: 'gone', fade: 0 }); // figures fade in when they join
  }

  // ---- ghost orb
  const orbMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x7cff9e, emissiveIntensity: 0.6, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 48, 48), orbMat);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: radial([[0, 'rgba(255,255,255,0.9)'], [0.25, 'rgba(255,255,255,0.3)'], [1, 'rgba(255,255,255,0)']]),
      color: 0x7cff9e,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.7,
    }),
  );
  const orbLight = new THREE.PointLight(0x7cff9e, 2, 9, 2);
  const orbGroup = new THREE.Group();
  orbGroup.add(orb, glow, orbLight);
  orbGroup.position.set(0, 1.2, 0);
  scene.add(orbGroup);
  const COLORS: Record<OrbColor, THREE.Color> = { green: new THREE.Color(0x7cff9e), red: new THREE.Color(0xff3a3a), gold: new THREE.Color(0xffc266) };
  const orbColor = COLORS.green.clone();
  let orbTarget = COLORS.green;

  // ---- dust in the candlelight
  const DUST = 320;
  const dustPos = new Float32Array(DUST * 3);
  for (let k = 0; k < DUST; k++) {
    dustPos[k * 3] = (Math.random() - 0.5) * 8;
    dustPos[k * 3 + 1] = Math.random() * 3.2;
    dustPos[k * 3 + 2] = -4 + Math.random() * 6.5; // keep dust away from the camera
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.018, map: radial([[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // ---- smoke
  type Puff = { s: THREE.Sprite; life: number; vx: number };
  const puffs: Puff[] = [];
  function smoke(i: number): void {
    const at = new THREE.Vector3();
    seats[i]!.flame.getWorldPosition(at);
    for (let k = 0; k < 8; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0.5 }));
      s.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 0.05, k * 0.05, 0));
      s.scale.setScalar(0.12);
      scene.add(s);
      puffs.push({ s, life: 0, vx: (Math.random() - 0.5) * 0.08 });
    }
  }

  // ---- layout and camera
  const camFrom = new THREE.Vector3(0, 7, 11);
  const camTo = new THREE.Vector3();
  const look = new THREE.Vector3();
  let dolly = 0;
  let started = false;
  function layout(): void {
    const w = innerWidth;
    const h = innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h;
    const portrait = camera.aspect < 0.9;
    const xs = portrait ? 0.6 : 1; // narrow screens get an oval table so every seat fits
    table.scale.set(xs, 1, 1);
    seats.forEach((s, i) => {
      const th = (i / players) * Math.PI * 2;
      s.candle.position.set(Math.sin(th) * 2.05 * xs, 0, Math.cos(th) * 2.05);
      if (s.figure) {
        s.figure.position.set(Math.sin(th) * 3.05 * xs, 0, Math.cos(th) * 3.05);
        s.figure.lookAt(0, 0, 0);
      }
    });
    if (portrait) {
      camera.fov = 62;
      camTo.set(0, 5.2, 7.3);
      look.set(0, 0.0, 1.7); // aim low so the table sits in the top half, above the chat
    } else {
      camera.fov = 50;
      camTo.set(0, 2.7, 5.7);
      look.set(0, 0.65, -0.5);
    }
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', layout);
  layout();

  // ---- name tags and vote arrows
  const tags: HTMLButtonElement[] = [];
  const counts: HTMLElement[] = [];
  for (let i = 0; i < players; i++) {
    const t = document.createElement('button');
    t.className = 'tag' + (i === you ? ' you' : '');
    t.tabIndex = -1;
    t.style.opacity = '0';
    labels.append(t);
    tags.push(t);
  }
  function setNames(names: string[]): void {
    tags.forEach((t, i) => {
      t.innerHTML = i === you ? 'You' : `${names[i]!} <small>bot</small>`;
      const c = document.createElement('span');
      c.className = 'count';
      t.append(c);
      counts[i] = c;
    });
  }
  type Arrow = { from: number; to: number; line: SVGLineElement };
  let arrows: Arrow[] = [];
  function addArrow(from: number, to: number): void {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('stroke', from === you ? '#ffb347' : '#ff5c5c');
    line.setAttribute('stroke-width', '3');
    line.setAttribute('stroke-linecap', 'round');
    line.setAttribute('marker-end', 'url(#arrow)');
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

  // ---- state setters
  let focus = -1;
  function figure(i: number, state: FigureState): void {
    const s = seats[i]!;
    s.state = state;
    for (const e of s.eyes) e.visible = state === 'possessed';
    tags[i]!.classList.toggle('talk', state === 'talk');
  }

  // ---- render loop
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();
  let lvl = 0;
  function frame(): void {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const calm = opts.calm();
    dolly = Math.min(1, dolly + dt * 0.22 * (started ? 1 : 0));
    camera.position.lerpVectors(camFrom, camTo, 1 - Math.pow(1 - dolly, 3));
    if (!calm) {
      camera.position.x += Math.sin(t * 0.13) * 0.18;
      camera.position.y += Math.sin(t * 0.21) * 0.04;
    }
    camera.lookAt(look);

    lvl += (opts.level() - lvl) * Math.min(1, dt * 14);
    const breathe = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.1);
    orbColor.lerp(orbTarget, Math.min(1, dt * 4));
    orbGroup.position.y = 1.2 + (calm ? 0 : Math.sin(t * 0.8) * 0.06);
    orb.scale.setScalar(1 + lvl * 0.7 + breathe * 0.05);
    glow.scale.setScalar(1.3 + lvl * 2.4 + breathe * 0.2);
    glow.material.color.copy(orbColor);
    orbMat.emissive.copy(orbColor);
    orbMat.emissiveIntensity = 0.5 + lvl * 1.6 + breathe * 0.15;
    orbLight.color.copy(orbColor);
    orbLight.intensity = 0.8 + lvl * 10 + breathe * 0.4;

    seats.forEach((s, i) => {
      const on = s.lit ? 1 : 0;
      const n = calm ? 0.9 : 0.78 + 0.12 * Math.sin(t * 13 + s.seed) + 0.1 * Math.sin(t * 7.3 + s.seed * 2);
      const f = focus < 0 || focus === i ? 1 : 0.18;
      const talk = s.state === 'talk' ? 1.6 : 1;
      s.flame.material.opacity += (on * Math.min(1, f + 0.3) - s.flame.material.opacity) * Math.min(1, dt * 8);
      s.flame.scale.set(0.15 * (0.95 + 0.05 * n) * (talk > 1 ? 1.25 : 1), 0.3 * n * (talk > 1 ? 1.35 : 1), 1);
      s.light.intensity = s.flame.material.opacity * 1.7 * n * talk * f;
      if (s.figure && s.head) {
        const target = s.state === 'gone' ? 0 : 1;
        s.fade += (target - s.fade) * Math.min(1, dt * 1.2);
        for (const m of s.mats) m.opacity = s.fade;
        s.figure.visible = s.fade > 0.02;
        s.head.rotation.x = s.state === 'talk' && !calm ? Math.sin(t * 9) * 0.06 : s.state === 'possessed' ? 0.18 : 0;
        s.head.rotation.z = calm ? 0 : Math.sin(t * 0.5 + s.seed) * 0.04;
        if (s.eyeLight) s.eyeLight.intensity = s.state === 'possessed' ? 2.2 + Math.sin(t * 20) * 0.4 : 0;
      }
    });

    if (!calm) {
      const p = dustGeo.attributes.position!.array as Float32Array;
      for (let k = 0; k < DUST; k++) {
        p[k * 3 + 1] = p[k * 3 + 1]! + dt * 0.03;
        p[k * 3] = p[k * 3]! + Math.sin(t * 0.3 + k) * dt * 0.02;
        if (p[k * 3 + 1]! > 3.2) p[k * 3 + 1] = 0;
      }
      dustGeo.attributes.position!.needsUpdate = true;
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

    // Tags float above each figure's head (or above your candle)
    seats.forEach((s, i) => {
      if (s.head) s.head.getWorldPosition(tmp).add(new THREE.Vector3(0, 0.55, 0));
      else s.flame.getWorldPosition(tmp).add(new THREE.Vector3(0, 0.3, 0));
      tmp.project(camera);
      const half = tags[i]!.offsetWidth / 2 + 6; // keep every tag fully on screen and below the step bar
      tags[i]!.style.left = `${Math.min(innerWidth - half, Math.max(half, (tmp.x * 0.5 + 0.5) * innerWidth))}px`;
      tags[i]!.style.top = `${Math.max(112, (-tmp.y * 0.5 + 0.5) * innerHeight)}px`;
    });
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
    composer.render();
  }
  frame();

  return {
    tags,
    counts,
    setNames,
    addArrow,
    clearArrows,
    smoke,
    figure,
    start: () => (started = true),
    candle: (i: number, on: boolean) => {
      seats[i]!.lit = on;
      if (on) tags[i]!.style.opacity = '1';
    },
    focus: (i: number) => (focus = i),
    orb: (c: OrbColor) => (orbTarget = COLORS[c]),
  };
}
export type HushScene = ReturnType<typeof createScene>;
