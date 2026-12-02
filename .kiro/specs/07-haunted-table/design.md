# Design: 07-haunted-table

## Overview

The haunted table is a **first-person 3D scene** built with three.js 0.170 that shows a candlelit séance table with hooded figures. It is the visual backdrop for the HUSH game, running continuously in the background while UI panels and modals are layered on top.

**Key design principles:**
1. **Built entirely in code** (no downloaded 3D models) so it works offline
2. **Gracefully degrades** to a 2D CSS fallback if WebGL is unavailable
3. **Responsive** from 360px portrait phones to desktop
4. **Accessible** with calm mode and low-power mode
5. **Pure visual layer** — the game logic lives in `src/app/` and `src/game/`; the table only renders state

## Architecture

```
src/ui/table/
  scene.ts          createTable() — the main three.js scene and controller
  fallback.ts       createFallbackTable() — 2D CSS version when WebGL fails
  frame-rate.ts     shouldGoLowPower() — pure function for FPS monitoring
  types.ts          Shared types: TableController, FigureState, OrbColor
  textures.ts       Canvas-based texture generation (flame, table, smoke, radial gradients)
  effects.ts        Post-processing setup (bloom, composer)
```

Each file exports one concept. The caller (a Preact screen) imports `createTable`, passes a canvas and options, and receives a controller.

## three.js scene structure

```
Scene
├─ HemisphereLight (ambient: sky = teal-ish, ground = black)
├─ DirectionalLight (moon back light, cold blue)
├─ World (Group, rotates camera around the table on portrait vs landscape)
│  ├─ Table (CylinderGeometry with custom wood texture on top)
│  ├─ Floor (CircleGeometry, dark wood)
│  ├─ Candles (Group × players)
│  │  ├─ Dish (CylinderGeometry, metallic brass)
│  │  ├─ Wax (CylinderGeometry, cream colored)
│  │  ├─ Flame (Sprite with radial gradient, additive blending)
│  │  └─ PointLight (warm orange, flickers with flame scale)
│  └─ Figures (Group × players, except you)
│     ├─ Robe (LatheGeometry, dark purple cloth)
│     └─ Head (Group)
│        ├─ Hood (SphereGeometry, same cloth)
│        ├─ Face (CircleGeometry, void black)
│        ├─ Eyes (SphereGeometry × 2, red emissive, hidden unless possessed)
│        └─ EyeLight (PointLight, red)
├─ Ghost orb (Group)
│  ├─ Orb (SphereGeometry, emissive green/red/gold)
│  ├─ Glow (Sprite, additive, pulses with orb)
│  └─ OrbLight (PointLight)
├─ Dust (Points, drifting particles)
└─ Smoke puffs (Sprites, spawn when candle lights, rise and fade)
```

The camera is a `PerspectiveCamera` positioned behind the table looking across at the other seats. On portrait screens, the table is narrower (x-scale 0.6) and the camera is tilted down to fit the table in the top half.

## Render pipeline

**Normal mode:**
```
EffectComposer
  ├─ RenderPass(scene, camera)
  ├─ UnrealBloomPass (subtle: strength 0.5, radius 0.35, threshold 0.6)
  └─ OutputPass
```

**Low-power mode:**
```
renderer.render(scene, camera)  // no post-processing
```

Bloom is kept subtle so it glows the candles and orb without hurting text readability. `UnrealBloomPass` parameters:
- `resolution`: half the canvas size (e.g., `new THREE.Vector2(w / 2, h / 2)`)
- `strength`: 0.5
- `radius`: 0.35
- `threshold`: 0.6

## Textures (all procedural, canvas-based)

### Flame sprite
- 64×128 canvas
- Radial gradient from white center → yellow → orange → transparent
- Shape: drawn as a bezier curve candle flame (wider at the base, narrow at the top)
- Used as a Sprite with `AdditiveBlending` and `transparent: true`

### Table top
- 1024×1024 canvas
- Dark brown base (`#1e120a`) with painted wood grain (randomized lines in lighter brown)
- Three concentric circles (inner: 0.12, middle: 0.34, outer: 0.4 radius) in faded gold
- Alphabet letters arranged in a circle around the outer ring (Ouija-board style detail)
- `anisotropy = 4` for crispness when viewed at an angle
- Applied to the top face of the table cylinder

### Smoke sprite
- 128×128 canvas
- Radial gradient from semi-transparent gray center to fully transparent edge
- Each puff is a Sprite with this texture, rising and scaling up over 2.3 seconds

### Radial gradient helper
- Reusable function `radial(stops: [number, string][])` that returns a `CanvasTexture`
- Used for the orb glow sprite and smoke

All textures set `.colorSpace = THREE.SRGBColorSpace` to match the renderer's tone mapping.

## Animation loop

The `frame()` function runs at the browser's refresh rate (via `requestAnimationFrame`):

1. **Dolly in:** camera lerps from a far start position to its final seat over ~4.5 seconds (cubic ease-out)
2. **Camera sway (not in calm mode):** gentle sin-wave motion in x and y
3. **Orb pulse:** scale and glow intensity breathe with `sin(time * 1.1)`; lerp to target color over time
4. **Candle flicker:** flame scale and light intensity vary with high-frequency sin waves (different seed per candle)
5. **Figure fade:** opacity lerps to 1 when state changes from `gone` to `idle`/`talk`/`possessed`
6. **Talking animation (not in calm mode):** head rotates slightly on x-axis while in `talk` state
7. **Possessed eyes:** red emissive spheres visible, eye light pulses
8. **Dust drift (not in calm mode):** particles rise slowly, x-position sways with low-frequency sin
9. **Smoke puffs:** each puff rises, scales up, and fades out over 2.3 seconds
10. **Name tags:** project each figure's head (or your candle flame) to screen space; clamp x/y to keep tags fully inside the viewport and below y = 112 px
11. **Vote arrows:** update SVG line positions from one tag to another

## Name tags and vote arrows

**Name tags** are `<button>` elements in a separate HTML container (`labels`), absolutely positioned. Each tag shows:
- "You" for the local player
- `{name} <small>bot</small>` for bots
- A `.count` span that shows the number of votes pointing to this player

Tags are updated every frame by projecting the 3D position to screen space:
```ts
figure.head.getWorldPosition(tmp).add(new THREE.Vector3(0, 0.55, 0));
tmp.project(camera);
tag.style.left = `${clamp((tmp.x * 0.5 + 0.5) * innerWidth, tagWidth/2, innerWidth - tagWidth/2)}px`;
tag.style.top = `${Math.max(112, (-tmp.y * 0.5 + 0.5) * innerHeight)}px`;
```

**Vote arrows** are `<line>` elements in a separate SVG overlay, also absolutely positioned. Each arrow:
- Uses `stroke` color: orange (`#ffb347`) for your vote, red (`#ff5c5c`) for others
- Has `marker-end="url(#arrow)"` (SVG arrowhead marker defined once in the SVG)
- Starts 26 px from the source tag center, ends 30 px from the target tag center (to avoid overlapping the tags)
- Updates `x1`, `y1`, `x2`, `y2` every frame based on tag positions

When `clearArrows()` is called, all `<line>` elements are removed and the `.count` elements are cleared.

## Responsive layout

Triggered by `addEventListener('resize', layout)`:

1. Update renderer size: `renderer.setSize(w, h, false)`
2. Update composer size: `composer.setSize(w, h)`
3. Update bloom resolution: `bloom.resolution.set(w / 2, h / 2)`
4. Update camera aspect: `camera.aspect = w / h; camera.updateProjectionMatrix()`
5. Recalculate table scale:
   - `portrait = camera.aspect < 0.9`
   - `table.scale.set(portrait ? 0.6 : 1, 1, 1)`
6. Recalculate candle and figure positions (oval table on portrait)
7. Recalculate camera FOV and position:
   - Portrait: `fov = 62`, `camTo = (0, 5.2, 7.3)`, `look = (0, 0, 1.7)`
   - Landscape: `fov = 50`, `camTo = (0, 2.7, 5.7)`, `look = (0, 0.65, -0.5)`

The table is an oval on portrait screens (narrow x-axis) so all seats fit in the viewport. The camera looks lower on portrait to keep the table in the top half, leaving room for the chat panel below.

## Calm mode

When `calm` is true OR `prefers-reduced-motion` is detected:
- `camera.position` has no sin-wave added (stays at the lerped position)
- Dust particles do not animate (position array not updated)
- Orb scale is constant (no breathing sine wave)
- Figure heads do not rotate (`head.rotation.x = 0` always)
- Candle flames still flicker (subtle, not rapid)

Calm mode is a first-class feature, not a low-power mode. It is about accessibility, not performance.

## Low-power mode

Triggered when `shouldGoLowPower(frameTimes)` returns true for the first time:

1. Store a flag `lowPower = true`
2. Call the callback: `options.onModeChange?.({ type: 'low-power', reason: 'FPS below 40 for 3 seconds' })`
3. Stop using `composer.render()`; use `renderer.render(scene, camera)` directly
4. Reduce dust particle count to 25% (or disable entirely)
5. Reduce smoke puff count per candle from 8 to 2

The callback is called **once** per session. The caller (a Preact screen) shows a toast or status message.

### `shouldGoLowPower(frameTimes: number[]): boolean`

Located in `src/ui/table/frame-rate.ts`:

```ts
/**
 * Decides whether to enable low-power mode based on recent frame times.
 * Returns true when the average FPS over the last 3 seconds is below 40.
 * 
 * @param frameTimes - Array of recent frame deltas in seconds (e.g., [0.016, 0.017, ...])
 * @returns true if average FPS < 40 over the last 3 seconds
 */
export function shouldGoLowPower(frameTimes: number[]): boolean {
  if (frameTimes.length === 0) return false;
  
  // Sum the last N frames that add up to ~3 seconds
  let sum = 0;
  let count = 0;
  for (let i = frameTimes.length - 1; i >= 0 && sum < 3; i--) {
    sum += frameTimes[i]!;
    count++;
  }
  
  if (sum < 3) return false; // not enough data yet
  
  const avgFrameTime = sum / count;
  const avgFPS = 1 / avgFrameTime;
  return avgFPS < 40;
}
```

The caller maintains a rolling buffer of frame times and calls this function every frame. It tracks whether it has already triggered and only calls the callback once.

## WebGL fallback

If `new THREE.WebGLRenderer(...)` throws or `renderer.getContext()` is null:

1. Catch the error
2. Call `createFallbackTable(container, players, you)` instead
3. Return a controller object with the same methods, but backed by CSS/HTML

The fallback is a simple dark panel with:
- One circle per player (CSS `border-radius: 50%`, orange when lit, gray when off)
- Name labels positioned around the circles
- SVG arrows drawn the same way as the 3D version
- No animation (static layout)

The fallback controller methods update CSS classes and attributes. The game continues to work, just without 3D graphics.

Call the callback: `options.onModeChange?.({ type: 'webgl-unavailable', reason: 'WebGL not supported' })`

## Disposal

When `dispose()` is called:

1. Stop the animation loop (cancel `requestAnimationFrame`)
2. For every geometry: `geometry.dispose()`
3. For every material: `material.dispose()`
4. For every texture: `texture.dispose()`
5. `renderer.dispose()`
6. `composer.dispose()` (if used)
7. Remove resize listener
8. Clear the canvas
9. Remove all name tags and vote arrows from the DOM

Disposal is critical for avoiding memory leaks when switching between game modes or unmounting the component.

## three.js 0.170 APIs used

Verified via Context7 MCP server on Dec 2, 2026. All imports and usage patterns confirmed.

### Core
- `THREE.Scene`, `THREE.PerspectiveCamera`, `THREE.Color`, `THREE.Vector2`, `THREE.Vector3`, `THREE.Clock`
- `THREE.Group`, `THREE.Mesh`, `THREE.Sprite`, `THREE.Points`

### Lights
- `THREE.HemisphereLight(skyColor, groundColor, intensity)`
- `THREE.DirectionalLight(color, intensity)`
- `THREE.PointLight(color, intensity, distance, decay)`

### Geometries
- `THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments)`
- `THREE.SphereGeometry(radius, widthSegments, heightSegments)`
- `THREE.CircleGeometry(radius, segments)`
- `THREE.LatheGeometry(points, segments)`
- `THREE.PlaneGeometry(width, height)`
- `THREE.BufferGeometry()` + `THREE.BufferAttribute(array, itemSize)`

### Materials
- `THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity, transparent, opacity })`
- `THREE.MeshBasicMaterial({ color })`
- `THREE.PointsMaterial({ color, size, map, transparent, opacity, depthWrite, blending })`
- `THREE.SpriteMaterial({ map, color, blending, depthWrite, transparent, opacity })`

### Textures
- `THREE.CanvasTexture(canvas)`
- `texture.colorSpace = THREE.SRGBColorSpace`
- `texture.anisotropy = 4`

### Renderer
- `THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })`
- `renderer.setPixelRatio(ratio)`
- `renderer.setSize(width, height, false)`
- `renderer.toneMapping = THREE.ACESFilmicToneMapping`
- `renderer.toneMappingExposure = 0.85`
- `renderer.render(scene, camera)`
- `renderer.dispose()`

### Post-processing (from `three/addons`)
- `import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'`
- `import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'`
- `import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'`
- `import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'`
- `EffectComposer(renderer)`
- `composer.addPass(pass)`
- `composer.setSize(width, height)`
- `composer.render()`
- `composer.dispose()`
- `RenderPass(scene, camera)`
- `UnrealBloomPass(resolution, strength, radius, threshold)` with parameters: `threshold`, `strength`, `radius`
- `OutputPass()`

### Scene settings
- `scene.background = new THREE.Color(hex)`
- `scene.fog = new THREE.FogExp2(color, density)`

### Blending
- `THREE.AdditiveBlending` (for flame sprites, orb glow, dust)

### Math and animation
- `camera.aspect = width / height; camera.updateProjectionMatrix()`
- `object.position.set(x, y, z)`, `.add(vector)`, `.copy(vector)`, `.lerp(target, alpha)`
- `object.rotation.set(x, y, z)`
- `object.scale.set(x, y, z)`, `.setScalar(s)`
- `object.getWorldPosition(target)`
- `vector.project(camera)` (3D → screen space)
- `clock.getDelta()`, `clock.elapsedTime`

## Testing strategy

**Property test (`tests/ui/R38.low-power.prop.test.ts`):**
- Property: `shouldGoLowPower` never triggers on a steady 60 FPS stream (array of `0.0167` repeated)
- Property: `shouldGoLowPower` always triggers after 3 seconds of 30 FPS (array of `0.033` repeated for 90+ frames)
- Property: `shouldGoLowPower` never triggers twice on the same stream (the caller tracks `hasTriggered` and stops calling)
- Edge case: empty array → returns `false`
- Edge case: array with less than 3 seconds of data → returns `false`

**Manual testing:**
- Run the scene on a mid-range Android phone and a laptop
- Verify bloom is subtle (candles glow, but text is readable)
- Verify portrait layout: table is oval, camera looks down, name tags stay in the top half
- Toggle calm mode: camera stops swaying, dust stops, orb stops breathing
- Throttle CPU to trigger low-power mode; verify bloom is disabled and dust is reduced
- Block WebGL (Chrome DevTools > Rendering > Disable WebGL); verify the CSS fallback appears
- Resize the window rapidly; verify no layout jank or missing tags
- Call `dispose()` and check DevTools memory profiler: no three.js objects retained

## Open questions

None. Design is complete and ready for implementation.
