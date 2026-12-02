# Tasks: 07-haunted-table

**Do not implement any task.** This is a plan only.

## Task 1: Create types and frame-rate utility ✅

**Files:**
- `src/ui/table/types.ts` (create) ✅
- `src/ui/table/frame-rate.ts` (create) ✅

**Requirements:** R38.1, R38.6

**What:**
- Define `FigureState`, `OrbColor`, `TableController`, `TableOptions`, `ModeChangeEvent` types
- Implement `shouldGoLowPower(frameTimes: number[]): boolean` as a pure function
- Export all types and the function

**Acceptance:**
- `shouldGoLowPower([])` returns `false`
- `shouldGoLowPower([0.0167, 0.0167, ...])` for 180 frames (3 seconds at 60 FPS) returns `false`
- `shouldGoLowPower([0.033, 0.033, ...])` for 90+ frames (3 seconds at 30 FPS) returns `true`
- Types are exported and importable from `src/ui/table/types.ts`

---

## Task 2: Create procedural textures ✅

**Files:**
- `src/ui/table/textures.ts` (create) ✅

**Requirements:** R38.2

**What:**
- Implement `radial(stops: [number, string][]): THREE.CanvasTexture` — reusable radial gradient helper
- Implement `createFlameTexture(): THREE.CanvasTexture` — 64×128 flame sprite
- Implement `createTableTexture(): THREE.CanvasTexture` — 1024×1024 wood grain with Ouija-style details
- Implement `createSmokeTexture(): THREE.CanvasTexture` — 128×128 radial smoke puff
- All textures set `.colorSpace = THREE.SRGBColorSpace`
- Table texture sets `.anisotropy = 4`

**Acceptance:**
- Each function returns a `THREE.CanvasTexture`
- Textures are non-blank (verify by drawing on a test canvas or inspecting the data URL)
- No external images loaded (all canvas-based)

---

## Task 3: Create post-processing setup ✅

**Files:**
- `src/ui/table/effects.ts` (create) ✅

**Requirements:** R38.2, R38.6

**What:**
- Implement `createComposer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, width: number, height: number): { composer: EffectComposer; bloom: UnrealBloomPass }`
- Create `RenderPass(scene, camera)`
- Create `UnrealBloomPass(new THREE.Vector2(width / 2, height / 2), 0.5, 0.35, 0.6)`
- Create `OutputPass()`
- Add all passes to the composer
- Return both the composer and the bloom pass (so low-power mode can disable it)

**Acceptance:**
- Composer renders a simple test scene with bloom (a glowing sphere)
- Bloom pass parameters match the design: strength 0.5, radius 0.35, threshold 0.6
- Resolution is half the canvas size

---

## Task 4: Create WebGL fallback (2D CSS table) ✅

**Files:**
- `src/ui/table/fallback.ts` (create) ✅
- `src/ui/table/fallback.css` (create) ✅

**Requirements:** R38.7

**What:**
- Implement `createFallbackTable(container: HTMLElement, players: number, you: number): TableController`
- Create a dark CSS panel with one circle per player (positioned around an invisible center)
- Each circle is a `<div>` with `border-radius: 50%`, gray when off, orange when lit
- Implement the same controller methods: `setNames`, `figure`, `candle`, `focus`, `addArrow`, `clearArrows`, `orb`, `dispose`
- Name tags and vote arrows work the same as the 3D version (HTML + SVG)

**Acceptance:**
- Calling `candle(i, true)` changes the circle color to orange
- Calling `setNames(['Alice', 'Bob', ...])` shows name labels near each circle
- Calling `addArrow(0, 1)` draws an SVG line from circle 0 to circle 1
- Calling `dispose()` removes all DOM elements

---

## Task 5: Create the main three.js scene (structure only, no animation) ✅

**Files:**
- `src/ui/table/scene.ts` (create) ✅

**Requirements:** R38.1, R38.2

**What:**
- Implement `createTable(options: TableOptions): TableController` (stub methods, return empty functions)
- Try to create `THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })`
- If WebGL fails, call `createFallbackTable` and return early
- If WebGL succeeds, create the scene:
  - `THREE.Scene()` with `background` and `fog`
  - `THREE.PerspectiveCamera(50, aspect, 0.1, 80)`
  - `THREE.HemisphereLight(0x2a3a44, 0x000000, 0.5)`
  - `THREE.DirectionalLight(0x6f86a8, 0.35)` positioned at `(0, 4, -6)`
  - Renderer settings: `setPixelRatio`, `toneMapping`, `toneMappingExposure`
- Create the composer via `createComposer`
- Create the table (cylinder), floor (circle)
- Do NOT create candles, figures, orb, dust, or smoke yet
- Do NOT start the animation loop yet
- Return a controller with stubbed methods

**Acceptance:**
- Opening the page shows a dark scene with a table and floor, lit by hemisphere + directional light
- No errors in the console
- If WebGL is blocked, the CSS fallback is shown instead

---

## Task 6: Create candles and figures ✅

**Files:**
- `src/ui/table/scene.ts` (modify) ✅

**Requirements:** R38.2

**What:**
- In `createTable`, after creating the table, create `players` candles:
  - For each player: `THREE.Group` with dish (cylinder), wax (cylinder), flame (sprite), and point light
  - Position candles in a circle around the table (radius 2.05)
  - Flame sprite uses `createFlameTexture()` with `AdditiveBlending` and `transparent: true`
  - Flame starts with `opacity: 0` (candles are lit later via `candle(i, true)`)
- For each player except `you`, create a hooded figure:
  - Robe: `THREE.LatheGeometry(profile, 28)` with `THREE.MeshStandardMaterial` (dark purple cloth)
  - Head: `THREE.Group` with hood (sphere), face (circle, void black), eyes (2 red spheres, hidden), eye light (point light)
  - Position figures in a circle (radius 3.05), looking at the center
  - Figures start with `opacity: 0` (they fade in when state changes from `gone` to `idle`)
- Store all candles and figures in arrays for later reference

**Acceptance:**
- Opening the page shows candles (unlit) and hooded figures (faded out)
- Figures are positioned in a circle, facing inward
- No errors

---

## Task 7: Create the ghost orb and dust particles ✅

**Files:**
- `src/ui/table/scene.ts` (modify) ✅

**Requirements:** R38.2

**What:**
- Create the ghost orb:
  - Sphere (emissive green, transparent, additive blending)
  - Glow sprite (radial gradient, additive blending)
  - Point light (green)
  - Group positioned at `(0, 1.2, 0)`
- Create dust particles:
  - `THREE.Points` with `DUST = 320` particles
  - Random positions in a volume around the table (avoid the camera near-plane)
  - `THREE.PointsMaterial` with radial texture, additive blending, small size
- Do NOT animate them yet

**Acceptance:**
- The orb is visible and glowing green
- Dust particles are visible as tiny specks in the candlelight

---

## Task 8: Implement the animation loop (candles, orb, dust) ✅

**Files:**
- `src/ui/table/scene.ts` (modify) ✅

**Requirements:** R38.2, R38.5

**What:**
- Create the `frame()` function that runs every frame via `requestAnimationFrame`
- Implement:
  - **Dolly in:** camera lerps from `camFrom` to `camTo` over time (cubic ease-out)
  - **Camera sway (not in calm mode):** add `sin(time)` to camera x and y
  - **Orb pulse:** scale and emissive intensity breathe with `sin(time * 1.1)`
  - **Orb color lerp:** `orbColor.lerp(orbTarget, dt * 4)`
  - **Candle flicker:** flame scale and light intensity vary with `sin(time * 13 + seed)` (high frequency)
  - **Dust drift (not in calm mode):** particles rise, x-position sways with `sin(time + k)`
- Check `options.calm()` to skip animations when calm mode is on
- Render the scene: `composer.render()`

**Acceptance:**
- Opening the page and waiting 5 seconds: camera is at its final position
- Candles flicker gently
- Orb pulses (scale and glow)
- Dust particles drift upward slowly
- With calm mode on: camera stays still, dust stops, orb scale is steady

---

## Task 9: Implement figure animation (fade in, talk, possessed) ✅

**Files:**
- `src/ui/table/scene.ts` (modify) ✅

**Requirements:** R38.2, R38.5

**What:**
- In the animation loop, for each figure:
  - **Fade in:** lerp `opacity` from 0 to 1 when state changes from `gone` to any other state
  - **Talk animation (not in calm mode):** `head.rotation.x = sin(time * 9) * 0.06` when `state === 'talk'`
  - **Possessed state:** show red eyes (`.visible = true`), set `head.rotation.x = 0.18`, pulse eye light intensity
  - **Head sway (not in calm mode):** gentle `head.rotation.z = sin(time * 0.5 + seed) * 0.04`
- Implement `figure(i: number, state: FigureState): void` to update the state

**Acceptance:**
- Calling `figure(1, 'idle')` after the page loads: figure 1 fades in over ~1 second
- Calling `figure(1, 'talk')`: figure 1's head nods slightly (not in calm mode)
- Calling `figure(1, 'possessed')`: red eyes appear, eye light glows
- Calling `figure(1, 'gone')`: figure 1 fades out

---

## Task 10: Implement candle control and smoke puffs ✅

**Files:**
- `src/ui/table/scene.ts` (modify) ✅

**Requirements:** R38.2

**What:**
- Implement `candle(i: number, on: boolean): void`:
  - Set `seats[i].lit = on`
  - If `on` is true, spawn 8 smoke puffs at the flame position (or 2 in low-power mode)
- Smoke puffs:
  - Each puff is a `THREE.Sprite` with `createSmokeTexture()`
  - Rises at speed 0.35 units/second
  - Scales up from 0.12 to 0.47 over 2.3 seconds
  - Opacity fades from 0.5 to 0
  - Remove from the scene when `life > 2.3`
- In the animation loop:
  - For each puff: update position, scale, opacity
  - Remove expired puffs

**Acceptance:**
- Calling `candle(2, true)`: candle 2's flame fades in, smoke puffs rise and fade
- Calling `candle(2, false)`: candle 2's flame fades out

---

## Task 11: Implement name tags and vote arrows ✅

**Files:**
- `src/ui/table/scene.ts` (modify) ✅

**Requirements:** R38.3

**What:**
- Create HTML elements for name tags: one `<button>` per player in the `labels` container
- Implement `setNames(names: string[]): void` to populate the tags with `{name} <small>bot</small>` or "You"
- In the animation loop:
  - Project each figure's head (or your candle flame) to screen space via `getWorldPosition` + `project(camera)`
  - Update `tag.style.left` and `tag.style.top`, clamping to keep tags fully inside the viewport and below y = 112 px
- Create an SVG overlay for vote arrows
- Implement `addArrow(from: number, to: number): void`:
  - Create an SVG `<line>` element
  - Store the arrow in an array
  - In the animation loop, update the line's `x1`, `y1`, `x2`, `y2` from tag positions (start 26 px from source, end 30 px from target)
- Implement `clearArrows(): void`:
  - Remove all `<line>` elements
  - Clear the `.count` elements on each tag

**Acceptance:**
- Calling `setNames(['Alice', 'Bob', 'Charlie', 'Dana', 'Eve'])`: tags appear above each seat
- Tags stay inside the viewport and below the top bar when resizing the window
- Calling `addArrow(0, 1)`: an orange line (your vote) points from tag 0 to tag 1
- Calling `addArrow(2, 1)`: a red line points from tag 2 to tag 1; tag 1's `.count` shows "2"
- Calling `clearArrows()`: all lines disappear, counts reset to ""

---

## Task 12: Implement responsive layout and resize handling ✅

**Files:**
- `src/ui/table/scene.ts` (modify) ✅

**Requirements:** R38.4

**What:**
- Implement the `layout()` function:
  - Calculate `portrait = camera.aspect < 0.9`
  - Set `camera.fov = portrait ? 62 : 50`
  - Set table scale: `table.scale.set(portrait ? 0.6 : 1, 1, 1)`
  - Recalculate candle and figure positions (oval table on portrait: x-scale 0.6, z-scale 1)
  - Set `camTo` and `look` based on portrait vs landscape
  - Update renderer size, composer size, bloom resolution
  - Update `camera.updateProjectionMatrix()`
- Call `layout()` once on creation
- Add `addEventListener('resize', layout)`

**Acceptance:**
- On a desktop (landscape): table is round, camera is centered
- On a phone (portrait): table is oval (narrower), camera looks down, all seats fit in the top half
- Resizing the window smoothly updates the layout with no jank

---

## Task 13: Implement focus and orb color control ✅

**Files:**
- `src/ui/table/scene.ts` (modify) ✅

**Requirements:** R38.1

**What:**
- Implement `focus(i: number): void`:
  - Store `focus = i`
  - In the animation loop, when rendering candles: if `focus >= 0`, dim all candles except `i` (multiply light intensity by 0.18 for non-focused candles)
  - If `focus < 0`, all candles are full brightness
- Implement `orb(color: 'green' | 'red' | 'gold'): void`:
  - Set `orbTarget = COLORS[color]`
  - The animation loop already lerps `orbColor` toward `orbTarget`

**Acceptance:**
- Calling `focus(2)`: all candles except 2 are dimmed
- Calling `focus(-1)`: all candles are bright
- Calling `orb('red')`: the orb smoothly changes from green to red over ~0.25 seconds
- Calling `orb('gold')`: the orb changes to gold

---

## Task 14: Implement low-power mode ✅

**Files:**
- `src/ui/table/scene.ts` (modify) ✅

**Requirements:** R38.6

**What:**
- In `createTable`, accept `options.onModeChange?: (event: ModeChangeEvent) => void`
- Maintain a rolling buffer of frame times: `const frameTimes: number[] = []`
- In the animation loop:
  - Push `dt` to `frameTimes` (keep the last 200 frames only)
  - If not `lowPowerTriggered` and `shouldGoLowPower(frameTimes)`:
    - Set `lowPowerTriggered = true`
    - Disable bloom: skip `composer.render()`, use `renderer.render(scene, camera)` directly
    - Reduce dust particle count to 25% (update the buffer geometry)
    - Set smoke puffs per candle to 2 instead of 8
    - Call `options.onModeChange?.({ type: 'low-power', reason: 'FPS below 40 for 3 seconds' })`

**Acceptance:**
- Throttle CPU in Chrome DevTools (6× slowdown)
- After 3 seconds at <40 FPS, bloom is disabled, dust count drops, callback is called once
- On a steady 60 FPS stream, low-power mode never triggers
- The callback is called at most once per session

---

## Task 15: Implement disposal ✅

**Files:**
- `src/ui/table/scene.ts` (modify) ✅

**Requirements:** R38.8

**What:**
- Implement `dispose(): void`:
  - Cancel the animation loop (`cancelAnimationFrame`)
  - For each geometry: `geometry.dispose()`
  - For each material: `material.dispose()`
  - For each texture: `texture.dispose()`
  - `renderer.dispose()`
  - `composer.dispose()` (if used)
  - Remove the resize listener
  - Clear the canvas (optional: set width/height to 1)
  - Remove all name tags from the DOM
  - Remove all vote arrows from the DOM

**Acceptance:**
- Calling `dispose()` stops the animation loop
- Opening Chrome DevTools > Memory > Take heap snapshot: no three.js objects are retained after disposal
- No errors in the console

---

## Task 16: Write property tests for frame-rate utility ✅

**Files:**
- `tests/ui/R38.low-power.prop.test.ts` (create) ✅

**Requirements:** R38.6

**Status:** ✅ COMPLETE - Fixed floating-point epsilon in comparison (1e-9) and corrected test bounds (max 89 frames for <3 seconds)

**What:**
- Write property tests with `fast-check`:
  - Property: `shouldGoLowPower` never returns true on a steady 60 FPS stream (array of `0.0167`)
  - Property: `shouldGoLowPower` always returns true after 3 seconds of 30 FPS (array of `0.033` repeated 90+ times)
  - Property: `shouldGoLowPower` returns false for empty array
  - Property: `shouldGoLowPower` returns false when the buffer has less than 3 seconds of data
  - Property: given a stream that triggers low-power mode, calling it again with one more frame still returns true (monotonic)

**Acceptance:**
- All property tests pass
- `npx vitest run tests/ui/R38.low-power.prop.test.ts` succeeds
- No flaky tests (run 100 times with different seeds)

---

## Task 17: Integration test (manual, checklist)

**Files:**
- None (manual test)

**Requirements:** All

**What:**
- Open the page on a mid-range Android phone (or simulate in DevTools)
- Verify the scene loads and animates at 60 FPS
- Verify bloom is subtle (candles glow, but text is readable)
- Verify portrait layout: table is oval, camera looks down, name tags stay in the top half
- Toggle calm mode (via a test UI): camera stops swaying, dust stops, orb stops breathing
- Throttle CPU (6× slowdown): after 3 seconds, bloom is disabled, a toast/message appears once
- Block WebGL (Chrome DevTools > Rendering > Disable WebGL): the CSS fallback appears, game continues
- Resize the window rapidly: no layout jank, name tags stay inside the viewport
- Create a table, then call `dispose()`: check DevTools memory profiler, no three.js objects retained

**Acceptance:**
- All manual checks pass
- No errors in the console
- Performance is acceptable on a mid-range Android phone (target: 60 FPS, acceptable: 40 FPS before low-power mode kicks in)

---

## Summary

**17 tasks total:**
- Tasks 1–3: Utilities, textures, post-processing setup
- Task 4: WebGL fallback (2D CSS)
- Tasks 5–7: Scene structure (table, candles, figures, orb, dust)
- Tasks 8–10: Animation loop (camera, orb, dust, candles, figures, smoke)
- Tasks 11–13: Name tags, vote arrows, focus, orb color
- Task 14: Low-power mode
- Task 15: Disposal
- Task 16: Property tests
- Task 17: Manual integration test

Each task is numbered, names the files it touches, cites the requirements it covers, and has clear acceptance criteria.

Do not implement. This is the plan.
