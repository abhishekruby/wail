/**
 * Three.js haunted séance table scene (R38.1, R38.2, R38.3, R38.4, R38.5, R38.6, R38.8)
 */
import * as THREE from 'three';
import type { TableController, TableOptions, FigureState, OrbColor } from './types';
import { createFallbackTable } from './fallback';
import { createComposer } from './effects';
import { createFlameTexture, createTableTexture, createSmokeTexture, radial, createAlphabetRingTexture } from './textures';
import { shouldGoLowPower } from './frame-rate';
import './table.css';

const DUST = 320;
const SMOKE_LIFE = 2.3;

interface Seat {
  candle: THREE.Group;
  flame: THREE.Sprite;
  light: THREE.PointLight;
  lit: boolean;
  figure?: THREE.Group;
  head?: THREE.Group;
  eyes?: THREE.Mesh;
  eyeLight?: THREE.PointLight;
  state: FigureState;
  seed: number;
}

interface SmokePuff {
  sprite: THREE.Sprite;
  life: number;
}

interface Arrow {
  from: number;
  to: number;
  line: SVGLineElement;
}

const COLORS: Record<OrbColor, THREE.Color> = {
  green: new THREE.Color(0xa8dcc8), // pale spirit light
  red: new THREE.Color(0xff5c5c),
  gold: new THREE.Color(0xffb347), // warm candle gold
};

export function createTable(options: TableOptions): TableController {
  const { root, players, you, calm, level, onModeChange, onTagTap } = options;

  // Create canvas
  const canvas = document.createElement('canvas');
  root.classList.add('table-root');
  root.appendChild(canvas);

  // Try WebGL
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    onModeChange?.({ type: 'webgl-failed', reason: String(err) });
    return createFallbackTable(root, players, you);
  }

  // Scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a110b); // walnut --bg
  scene.fog = new THREE.Fog(0x1a110b, 8, 25);

  // Camera
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);
  let camFrom = new THREE.Vector3(0, 2.4, 5.6);
  let camTo = new THREE.Vector3(0, 2.4, 5.6);
  let look = new THREE.Vector3(0, 1, 0);
  camera.position.copy(camFrom);
  camera.lookAt(look);

  // Lighting: warm candlelit tones (bug 4 fix)
  const hemiLight = new THREE.HemisphereLight(0x4a3424, 0x120b07, 0.5); // warm sky, dark ground
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xb08a4a, 0.35); // warm brass directional
  dirLight.position.set(0, 4, -6);
  scene.add(dirLight);

  // Renderer settings
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  // Initial size from container (root)
  const rect = root.getBoundingClientRect();
  renderer.setSize(rect.width, rect.height);

  // Composer
  const { composer, bloom } = createComposer(renderer, scene, camera, rect.width, rect.height);
  let useComposer = true;

  // Table
  const tableGeo = new THREE.CylinderGeometry(2.4, 2.4, 0.15, 48);
  const tableMat = new THREE.MeshStandardMaterial({
    map: createTableTexture(),
    roughness: 0.65,
    metalness: 0.05,
  });
  const table = new THREE.Mesh(tableGeo, tableMat);
  table.position.y = 0.86;
  table.receiveShadow = true;
  scene.add(table);

  // Alphabet ring overlay (Task 18)
  const alphabetTex = createAlphabetRingTexture();
  const alphabetGeo = new THREE.CylinderGeometry(2.4, 2.4, 0.01, 48);
  const alphabetMat = new THREE.MeshBasicMaterial({
    map: alphabetTex,
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const alphabetRing = new THREE.Mesh(alphabetGeo, alphabetMat);
  alphabetRing.position.y = 0.94; // slightly above table surface
  scene.add(alphabetRing);

  // Floor
  const floorGeo = new THREE.CircleGeometry(12, 48);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0a0c0a,
    roughness: 0.9,
    metalness: 0,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Candles and figures
  const seats: Seat[] = [];
  const flameTexture = createFlameTexture();

  for (let i = 0; i < players; i++) {
    const angle = (i / players) * Math.PI * 2 - Math.PI / 2;
    const radius = 2.05;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const seed = Math.random() * 100;

    // Candle
    const candleGroup = new THREE.Group();
    candleGroup.position.set(x, 0.86, z);

    // Dish
    const dishGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.03, 16);
    const dishMat = new THREE.MeshStandardMaterial({ color: 0x3a2f1f, metalness: 0.3, roughness: 0.5 });
    const dish = new THREE.Mesh(dishGeo, dishMat);
    candleGroup.add(dish);

    // Wax
    const waxGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.3, 12);
    const waxMat = new THREE.MeshStandardMaterial({ color: 0xf1e4c6, roughness: 0.7 }); // ivory/cream
    const wax = new THREE.Mesh(waxGeo, waxMat);
    wax.position.y = 0.165;
    candleGroup.add(wax);

    // Flame sprite
    const flameMat = new THREE.SpriteMaterial({
      map: flameTexture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0,
    });
    const flame = new THREE.Sprite(flameMat);
    flame.scale.set(0.14, 0.28, 1);
    flame.position.y = 0.46;
    candleGroup.add(flame);

    // Point light
    const light = new THREE.PointLight(0xffb347, 0, 1.6);
    light.position.y = 0.46;
    candleGroup.add(light);

    scene.add(candleGroup);

    const seat: Seat = {
      candle: candleGroup,
      flame,
      light,
      lit: false,
      state: 'gone',
      seed,
    };

    // Figure (not for local player)
    if (i !== you) {
      const figureGroup = new THREE.Group();
      figureGroup.position.set(x * 1.49, 0, z * 1.49);
      figureGroup.lookAt(0, figureGroup.position.y, 0);

      // Robe
      const profile: THREE.Vector2[] = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.3, 0.2),
        new THREE.Vector2(0.35, 0.8),
        new THREE.Vector2(0.32, 1.4),
        new THREE.Vector2(0.24, 1.9),
        new THREE.Vector2(0, 2.1),
      ];
      const robeGeo = new THREE.LatheGeometry(profile, 28);
      const robeMat = new THREE.MeshStandardMaterial({
        color: 0x1a0d2e,
        roughness: 0.8,
        transparent: true,
        opacity: 0,
      });
      const robe = new THREE.Mesh(robeGeo, robeMat);
      figureGroup.add(robe);

      // Head
      const headGroup = new THREE.Group();
      headGroup.position.y = 2.1;

      // Hood
      const hoodGeo = new THREE.SphereGeometry(0.28, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.6);
      const hoodMat = new THREE.MeshStandardMaterial({
        color: 0x1a0d2e,
        roughness: 0.8,
        transparent: true,
        opacity: 0,
      });
      const hood = new THREE.Mesh(hoodGeo, hoodMat);
      headGroup.add(hood);

      // Face (void black)
      const faceGeo = new THREE.CircleGeometry(0.18, 24);
      const faceMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 });
      const face = new THREE.Mesh(faceGeo, faceMat);
      face.position.z = 0.05;
      headGroup.add(face);

      // Eyes
      const eyeGeo = new THREE.SphereGeometry(0.025, 12, 12);
      const eyeMat = new THREE.MeshStandardMaterial({
        color: 0xff5c5c,
        emissive: 0xff5c5c,
        emissiveIntensity: 2,
        transparent: true,
        opacity: 0,
      });
      const eyes = new THREE.Mesh(eyeGeo, eyeMat);
      const leftEye = eyes.clone();
      leftEye.position.set(-0.06, 0.03, 0.12);
      leftEye.visible = false;
      const rightEye = eyes.clone();
      rightEye.position.set(0.06, 0.03, 0.12);
      rightEye.visible = false;
      headGroup.add(leftEye);
      headGroup.add(rightEye);

      // Eye light
      const eyeLight = new THREE.PointLight(0xff5c5c, 0, 0.8);
      eyeLight.position.z = 0.15;
      headGroup.add(eyeLight);

      figureGroup.add(headGroup);
      scene.add(figureGroup);

      seat.figure = figureGroup;
      seat.head = headGroup;
      seat.eyes = leftEye; // Use first eye as reference
      seat.eyeLight = eyeLight;

      // Store both eyes for visibility control
      (leftEye as any).pair = rightEye;
    }

    seats.push(seat);
  }

  // Ghost orb
  const orbGroup = new THREE.Group();
  orbGroup.position.set(0, 1.2, 0);

  const orbGeo = new THREE.SphereGeometry(0.12, 24, 24);
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xa8dcc8, // pale spirit
    emissive: 0xa8dcc8,
    emissiveIntensity: 1.2,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
  });
  const orbSphere = new THREE.Mesh(orbGeo, orbMat);
  orbGroup.add(orbSphere);

  // Orb glow sprite
  const orbGlowMat = new THREE.SpriteMaterial({
    map: radial([
      [0, 'rgba(168,220,200,0.6)'], // pale spirit
      [0.4, 'rgba(168,220,200,0.3)'],
      [1, 'rgba(168,220,200,0)'],
    ]),
    blending: THREE.AdditiveBlending,
    transparent: true,
  });
  const orbGlow = new THREE.Sprite(orbGlowMat);
  orbGlow.scale.set(0.6, 0.6, 1);
  orbGroup.add(orbGlow);

  // Orb light
  const orbLight = new THREE.PointLight(0xa8dcc8, 0.4, 3); // pale spirit
  orbGroup.add(orbLight);

  scene.add(orbGroup);

  let orbColor = new THREE.Color(0xa8dcc8);
  let orbTarget = new THREE.Color(0xa8dcc8);

  // Dust particles
  const dustGeo = new THREE.BufferGeometry();
  const dustPositions = new Float32Array(DUST * 3);
  const dustSeeds = new Float32Array(DUST);

  for (let i = 0; i < DUST; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 8;
    dustPositions[i * 3 + 1] = Math.random() * 4;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 8;
    dustSeeds[i] = Math.random() * 100;
  }

  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));

  const dustMat = new THREE.PointsMaterial({
    map: radial([
      [0, 'rgba(200,200,200,0.4)'],
      [1, 'rgba(200,200,200,0)'],
    ]),
    size: 0.03,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  let dustCount = DUST;

  // Smoke puffs
  const smokePuffs: SmokePuff[] = [];
  const smokeTexture = createSmokeTexture();
  let smokesPerCandle = 8;

  // Name tags
  const tagsContainer = document.createElement('div');
  tagsContainer.className = 'tags';
  root.appendChild(tagsContainer);

  const tags: HTMLButtonElement[] = [];
  for (let i = 0; i < players; i++) {
    const btn = document.createElement('button');
    btn.textContent = i === you ? 'You' : `Player ${i + 1}`;
    if (i === you) btn.classList.add('you');
    btn.addEventListener('click', () => onTagTap?.(i));
    tagsContainer.appendChild(btn);
    tags.push(btn);
  }

  // Vote arrows
  const svgNS = 'http://www.w3.org/2000/svg';
  const arrowSvg = document.createElementNS(svgNS, 'svg');
  arrowSvg.setAttribute('class', 'arrows');
  root.appendChild(arrowSvg);

  const arrows: Arrow[] = [];

  // Animation state
  let dollyStart = performance.now();
  let dollyDuration = 4500;
  let focus = -1;
  let lowPowerTriggered = false;
  const frameTimes: number[] = [];

  // Layout
  let portrait = false;

  const layout = (): void => {
    const rect = root.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    const aspect = w / h;

    portrait = aspect < 0.9;

    camera.aspect = aspect;
    camera.fov = portrait ? 62 : 50;
    camera.updateProjectionMatrix();

    // Table scale (oval on portrait)
    table.scale.set(portrait ? 0.6 : 1, 1, 1);
    alphabetRing.scale.set(portrait ? 0.6 : 1, 1, 1);

    // Reposition candles and figures
    for (let i = 0; i < players; i++) {
      const angle = (i / players) * Math.PI * 2 - Math.PI / 2;
      const radiusCandle = 2.05;
      const radiusFigure = 3.05;
      const xScale = portrait ? 0.6 : 1;

      const xCandle = Math.cos(angle) * radiusCandle * xScale;
      const zCandle = Math.sin(angle) * radiusCandle;
      seats[i]!.candle.position.set(xCandle, 0.86, zCandle);

      if (seats[i]!.figure) {
        const xFigure = Math.cos(angle) * radiusFigure * xScale;
        const zFigure = Math.sin(angle) * radiusFigure;
        seats[i]!.figure!.position.set(xFigure, 0, zFigure);
        seats[i]!.figure!.lookAt(0, seats[i]!.figure!.position.y, 0);
      }
    }

    // Camera position
    if (portrait) {
      camFrom.set(0, 4.2, 4.5);
      camTo.set(0, 4.2, 4.5);
      look.set(0, 0.5, 0);
    } else {
      camFrom.set(0, 2.4, 5.6);
      camTo.set(0, 2.4, 5.6);
      look.set(0, 1, 0);
    }

    dollyStart = performance.now();

    // Always set CSS size to match container, updateStyle=true (default)
    renderer!.setSize(w, h);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);

    // Update SVG viewBox
    arrowSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    arrowSvg.setAttribute('width', String(w));
    arrowSvg.setAttribute('height', String(h));
  };

  window.addEventListener('resize', layout);
  layout();

  // Animation loop
  let lastTime = performance.now();
  let handle = 0;

  const frame = (): void => {
    handle = requestAnimationFrame(frame);

    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    const time = now / 1000;
    const isCalm = calm();

    // Track frame rate
    frameTimes.push(dt);
    if (frameTimes.length > 200) frameTimes.shift();

    // Check for low-power mode
    if (!lowPowerTriggered && shouldGoLowPower(frameTimes)) {
      lowPowerTriggered = true;
      useComposer = false;

      // Reduce drawing buffer resolution (keep CSS size)
      const rect = root.getBoundingClientRect();
      renderer!.setPixelRatio(0.5);
      renderer!.setSize(rect.width, rect.height, false); // updateStyle=false

      // Reduce dust
      dustCount = Math.floor(DUST * 0.25);
      const newPositions = new Float32Array(dustCount * 3);
      for (let i = 0; i < dustCount; i++) {
        newPositions[i * 3] = dustPositions[i * 3]!;
        newPositions[i * 3 + 1] = dustPositions[i * 3 + 1]!;
        newPositions[i * 3 + 2] = dustPositions[i * 3 + 2]!;
      }
      dustGeo.setAttribute('position', new THREE.BufferAttribute(newPositions, 3));

      // Reduce smoke
      smokesPerCandle = 2;

      onModeChange?.({ type: 'low-power', reason: 'FPS below 40 for 3 seconds' });
    }

    // Dolly in
    const dollyProgress = Math.min((now - dollyStart) / dollyDuration, 1);
    const dollyEase = 1 - Math.pow(1 - dollyProgress, 3);
    camera.position.lerpVectors(camFrom, camTo, dollyEase);
    camera.lookAt(look);

    // Camera sway
    if (!isCalm) {
      camera.position.x += Math.sin(time * 0.4) * 0.015;
      camera.position.y += Math.sin(time * 0.5) * 0.01;
    }

    // Orb pulse
    const orbPulse = 1 + Math.sin(time * 1.1) * 0.08;
    if (!isCalm) {
      orbGroup.scale.setScalar(orbPulse);
    } else {
      orbGroup.scale.setScalar(1);
    }
    orbMat.emissiveIntensity = 1.2 + Math.sin(time * 1.1) * 0.3;

    // Orb color lerp
    orbColor.lerp(orbTarget, dt * 4);
    orbMat.color.copy(orbColor);
    orbMat.emissive.copy(orbColor);
    orbGlowMat.color!.copy(orbColor);
    orbLight.color.copy(orbColor);

    // Orb level (sound)
    if (level) {
      const lvl = level();
      orbLight.intensity = 0.4 + lvl * 0.6;
      orbMat.emissiveIntensity = 1.2 + lvl * 0.8;
    }

    // Candles
    for (let i = 0; i < players; i++) {
      const seat = seats[i]!;
      const targetOpacity = seat.lit ? 1 : 0;
      const currentOpacity = seat.flame.material.opacity;
      seat.flame.material.opacity += (targetOpacity - currentOpacity) * dt * 3;

      if (seat.lit) {
        const flicker = 1 + Math.sin(time * 13 + seat.seed) * 0.12;
        seat.flame.scale.set(0.14 * flicker, 0.28 * flicker, 1);

        let intensity = 1.2 + Math.sin(time * 11 + seat.seed) * 0.3;

        // Apply focus dim
        if (focus >= 0 && i !== focus) {
          intensity *= 0.18;
        }

        seat.light.intensity = intensity;
      } else {
        seat.light.intensity = 0;
      }
    }

    // Figures
    for (let i = 0; i < players; i++) {
      const seat = seats[i]!;
      if (!seat.figure) continue;

      const robe = seat.figure.children[0] as THREE.Mesh;
      const head = seat.head!;
      const hood = head.children[0] as THREE.Mesh;
      const face = head.children[1] as THREE.Mesh;
      const leftEye = seat.eyes!;
      const rightEye = (leftEye as any).pair as THREE.Mesh;
      const eyeLight = seat.eyeLight!;

      // Fade in/out
      const targetOpacity = seat.state === 'gone' ? 0 : 1;
      const currentOpacity = (robe.material as THREE.MeshStandardMaterial).opacity;
      const newOpacity = currentOpacity + (targetOpacity - currentOpacity) * dt * 2;

      (robe.material as THREE.MeshStandardMaterial).opacity = newOpacity;
      (hood.material as THREE.MeshStandardMaterial).opacity = newOpacity;
      (face.material as THREE.MeshBasicMaterial).opacity = newOpacity;

      // Talk animation
      if (seat.state === 'talk' && !isCalm) {
        head.rotation.x = Math.sin(time * 9) * 0.06;
      } else if (seat.state === 'possessed') {
        head.rotation.x = 0.18;
      } else {
        head.rotation.x = 0;
      }

      // Head sway
      if (!isCalm) {
        head.rotation.z = Math.sin(time * 0.5 + seat.seed) * 0.04;
      }

      // Possessed eyes
      if (seat.state === 'possessed') {
        leftEye.visible = true;
        rightEye.visible = true;
        (leftEye.material as THREE.MeshStandardMaterial).opacity = newOpacity;
        (rightEye.material as THREE.MeshStandardMaterial).opacity = newOpacity;
        eyeLight.intensity = 0.8 + Math.sin(time * 3) * 0.2;
      } else {
        leftEye.visible = false;
        rightEye.visible = false;
        eyeLight.intensity = 0;
      }
    }

    // Dust drift
    if (!isCalm) {
      const positions = dustGeo.attributes.position!.array as Float32Array;
      for (let i = 0; i < dustCount; i++) {
        positions[i * 3 + 1]! += dt * 0.08;
        if (positions[i * 3 + 1]! > 4) {
          positions[i * 3 + 1] = 0;
        }

        const seed = dustSeeds[i]!;
        positions[i * 3]! += Math.sin(time + seed) * dt * 0.015;
      }
      dustGeo.attributes.position!.needsUpdate = true;
    }

    // Smoke puffs
    for (let i = smokePuffs.length - 1; i >= 0; i--) {
      const puff = smokePuffs[i]!;
      puff.life += dt;

      if (puff.life > SMOKE_LIFE) {
        scene.remove(puff.sprite);
        smokePuffs.splice(i, 1);
      } else {
        puff.sprite.position.y += dt * 0.35;
        const t = puff.life / SMOKE_LIFE;
        puff.sprite.scale.setScalar(0.12 + t * 0.35);
        puff.sprite.material.opacity = 0.5 * (1 - t);
      }
    }

    // Update name tags
    const rect = root.getBoundingClientRect();
    const topLimit = 112;
    const margin = 8;

    // Calculate bottom limit from HUD bottom element
    const bottomHudEl = document.querySelector('.hud .bottom') as HTMLElement;
    let bottomLimit = rect.height - margin;
    if (bottomHudEl) {
      const bottomRect = bottomHudEl.getBoundingClientRect();
      bottomLimit = bottomRect.top - rect.top - 8; // 8px above the bottom HUD
    }

    for (let i = 0; i < players; i++) {
      const seat = seats[i]!;
      let worldPos: THREE.Vector3;

      if (i === you) {
        worldPos = new THREE.Vector3();
        seat.flame.getWorldPosition(worldPos);
      } else if (seat.head) {
        worldPos = new THREE.Vector3();
        seat.head.getWorldPosition(worldPos);
      } else {
        continue;
      }

      const screenPos = worldPos.project(camera);
      let x = (screenPos.x * 0.5 + 0.5) * rect.width;
      let y = (-screenPos.y * 0.5 + 0.5) * rect.height;

      // Clamp to viewport with margin
      const tagRect = tags[i]!.getBoundingClientRect();
      const minX = margin + tagRect.width / 2;
      const maxX = rect.width - margin - tagRect.width / 2;
      const minY = Math.max(topLimit, margin);
      const maxY = Math.min(bottomLimit - tagRect.height, rect.height - margin - tagRect.height);
      
      x = Math.max(minX, Math.min(maxX, x));
      y = Math.max(minY, Math.min(maxY, y));

      tags[i]!.style.left = `${x}px`;
      tags[i]!.style.top = `${y}px`;

      if (!tags[i]!.classList.contains('visible')) {
        tags[i]!.classList.add('visible');
      }

      // Update talk class
      if (seat.state === 'talk') {
        tags[i]!.classList.add('talk');
      } else {
        tags[i]!.classList.remove('talk');
      }
    }

    // Update vote arrows
    const rootRect = root.getBoundingClientRect();
    for (const arrow of arrows) {
      const fromTag = tags[arrow.from]!;
      const toTag = tags[arrow.to]!;
      const fromRect = fromTag.getBoundingClientRect();
      const toRect = toTag.getBoundingClientRect();

      const x1 = fromRect.left + fromRect.width / 2 - rootRect.left;
      const y1 = fromRect.top + fromRect.height / 2 - rootRect.top;
      const x2 = toRect.left + toRect.width / 2 - rootRect.left;
      const y2 = toRect.top + toRect.height / 2 - rootRect.top;

      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const ux = dx / dist;
      const uy = dy / dist;

      arrow.line.setAttribute('x1', String(x1 + ux * 26));
      arrow.line.setAttribute('y1', String(y1 + uy * 26));
      arrow.line.setAttribute('x2', String(x2 - ux * 30));
      arrow.line.setAttribute('y2', String(y2 - uy * 30));
    }

    // Render
    if (useComposer) {
      composer.render();
    } else {
      renderer!.render(scene, camera);
    }
  };

  frame();

  // Controller
  return {
    setNames(names: string[], bots?: boolean[]): void {
      for (let i = 0; i < players; i++) {
        const isBot = bots?.[i] ?? false;
        const name = i === you ? 'You' : names[i] ?? `Player ${i + 1}`;
        const btn = tags[i]!;
        btn.innerHTML = isBot ? `${name} <small>bot</small>` : name;
        if (i === you) btn.classList.add('you');
      }
    },

    figure(i: number, state: FigureState): void {
      if (i >= 0 && i < players) {
        seats[i]!.state = state;
      }
    },

    candle(i: number, on: boolean): void {
      if (i >= 0 && i < players) {
        seats[i]!.lit = on;

        if (on) {
          const seat = seats[i]!;
          const pos = new THREE.Vector3();
          seat.flame.getWorldPosition(pos);

          for (let j = 0; j < smokesPerCandle; j++) {
            const smokeMat = new THREE.SpriteMaterial({
              map: smokeTexture,
              transparent: true,
              opacity: 0.5,
              blending: THREE.NormalBlending,
            });
            const sprite = new THREE.Sprite(smokeMat);
            sprite.position.copy(pos);
            sprite.position.x += (Math.random() - 0.5) * 0.05;
            sprite.position.z += (Math.random() - 0.5) * 0.05;
            sprite.scale.setScalar(0.12);
            scene.add(sprite);

            smokePuffs.push({ sprite, life: 0 });
          }
        }
      }
    },

    focus(i: number): void {
      focus = i;
    },

    addArrow(from: number, to: number): void {
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('stroke', from === you ? '#ffb347' : '#ff5c5c');
      line.setAttribute('stroke-width', '3');
      line.setAttribute('stroke-linecap', 'round');
      arrowSvg.appendChild(line);

      arrows.push({ from, to, line });

      // Update vote count on target tag
      const toTag = tags[to]!;
      let countSpan = toTag.querySelector('.count') as HTMLSpanElement | null;
      if (!countSpan) {
        countSpan = document.createElement('span');
        countSpan.className = 'count';
        toTag.appendChild(countSpan);
      }
      const count = arrows.filter((a) => a.to === to).length;
      countSpan.textContent = String(count);
    },

    clearArrows(): void {
      for (const arrow of arrows) {
        arrow.line.remove();
      }
      arrows.length = 0;

      for (const tag of tags) {
        const countSpan = tag.querySelector('.count');
        if (countSpan) countSpan.remove();
      }
    },

    orb(color: OrbColor): void {
      orbTarget.copy(COLORS[color]);
    },

    hideTags(): void {
      tagsContainer.classList.add('hidden');
    },

    showTags(): void {
      tagsContainer.classList.remove('hidden');
    },

    dispose(): void {
      cancelAnimationFrame(handle);
      window.removeEventListener('resize', layout);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        } else if (obj instanceof THREE.Sprite) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        } else if (obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });

      flameTexture.dispose();

      renderer!.dispose();
      composer.dispose();

      canvas.width = 1;
      canvas.height = 1;

      tagsContainer.remove();
      arrowSvg.remove();
    },
  };
}
