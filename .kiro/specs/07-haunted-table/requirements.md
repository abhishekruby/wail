# Requirements: 07-haunted-table

**Source of truth:** `docs/planning/12-hush-game-design.md` (v4 notes at the top), R38, `.kiro/steering/haunted-ui.md`. Design reference: `spikes/hush-scene.ts` (read, write fresh code).

**Scope:** `src/ui/table/` only.

## R38 (from PRD)

**R38:** IF the frame rate stays below 40 FPS for 3 seconds, THEN THE SYSTEM SHALL switch to low-power mode and tell the player once.

## Functional requirements

### R38.1 (createTable API)

The `createTable` function SHALL accept these parameters:
- `canvas`: HTMLCanvasElement (the WebGL target)
- `players`: number (4 to 8)
- `you`: number (which candle index is the local player, 0-based)
- `calm`: boolean (calm mode disables camera shake, flashes, and rapid animation)

The function SHALL return a table controller object with these methods:
- `setNames(names: string[]): void` — set the name for each seat
- `figure(i: number, state: 'idle' | 'talk' | 'gone' | 'possessed'): void` — control a figure's state
- `candle(i: number, on: boolean): void` — light or extinguish a candle
- `focus(i: number): void` — dim all candles except one (pass -1 to clear)
- `addArrow(from: number, to: number): void` — add a vote arrow
- `clearArrows(): void` — remove all vote arrows
- `orb(color: 'green' | 'red' | 'gold'): void` — change the ghost orb color
- `dispose(): void` — clean up all resources (renderer, geometry, materials, event listeners)

### R38.2 (Scene appearance)

The table scene SHALL show:
- A round table (narrower on portrait screens to fit all seats) seen from first-person view
- One candle per player, with a flickering flame and warm point light
- Hooded figures in seats other than yours, with glowing red eyes in `possessed` state
- A ghost orb hovering above the center that pulses with breathing animation
- Smoke puffs rising from each candle when lit
- Dust particles drifting slowly in the candlelight (disabled in calm mode)
- Moon-colored directional back light so figures read against the dark background
- Subtle bloom on candles and the orb (disabled in low-power mode)

### R38.3 (Name tags and vote arrows)

Name tags SHALL:
- Float above each figure's head (or above your candle for the local player)
- Always stay fully inside the viewport and below the step bar (y ≥ 112 px)
- Fade in when a figure appears (`opacity: 0` → `1`)
- Show "You" for the local player, and `{name} <small>bot</small>` for bots
- Highlight when that player is talking (`talk` state)

Vote arrows SHALL:
- Be drawn as SVG lines on a full-screen overlay above the canvas
- Point from one name tag to another
- Use orange color (`#ffb347`) for your own vote, red (`#ff5c5c`) for others
- Each arrow adds 1 to the vote count on the target's name tag
- All arrows are cleared when `clearArrows()` is called

### R38.4 (Responsive and portrait layout)

The scene SHALL adapt to portrait and landscape:
- **Portrait:** camera FOV 62°, table scale narrower (x-scale 0.6), camera position adjusted to fit the table in the top half of the screen (above the chat panel)
- **Landscape:** camera FOV 50°, table scale 1.0, camera position centered
- Name tags SHALL always stay inside the viewport using `Math.min` / `Math.max` clamping
- Resize listener SHALL update renderer size, composer size, bloom resolution, camera aspect, and table layout

### R38.5 (Calm mode)

When `calm` is true OR `prefers-reduced-motion` is detected:
- No camera sway (position stays still)
- No dust particle animation
- No breathing effect on the orb (steady scale)
- No head rotation on `talk` or `possessed` states

### R38.6 (Low-power mode)

A pure function `shouldGoLowPower(frameTimes: number[]): boolean` in `src/ui/table/frame-rate.ts` SHALL:
- Return `true` when the last 3 seconds of frame times average below 40 FPS
- Return `false` otherwise
- Never trigger on a steady 60 FPS stream
- Trigger exactly once when the condition is first met (the caller is responsible for tracking whether it already triggered)

When low-power mode is enabled, the scene SHALL:
- Disable bloom post-processing (render directly with the WebGLRenderer)
- Reduce dust particle count or disable dust entirely
- Reduce smoke puff count
- Report the mode switch once through a callback provided in `createTable` options

### R38.7 (WebGL fallback)

If WebGL is unavailable or the renderer fails to initialize:
- The table SHALL show a simple 2D CSS fallback: a dark panel with candle emoji or CSS-drawn circles for each seat
- The same controller methods SHALL still work (names, arrows, state changes), updating the CSS representation
- The fallback SHALL report the WebGL failure once through the same callback as low-power mode
- The game MUST NOT crash

### R38.8 (Disposal)

When `dispose()` is called:
- All geometries, materials, textures, and three.js objects SHALL be disposed
- The renderer SHALL be disposed
- All event listeners (resize, etc.) SHALL be removed
- The canvas SHALL be cleared
- No memory leaks

## three.js 0.170 APIs used

Verified via Context7 MCP server on Dec 2, 2026:

### Core imports
```typescript
import * as THREE from 'three';
```

### Addon imports (from `three/addons`)
```typescript
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
```

### Scene setup
- `THREE.Scene()`
- `scene.background = new THREE.Color(0x040504)`
- `scene.fog = new THREE.FogExp2(color, density)`

### Camera
- `THREE.PerspectiveCamera(fov, aspect, near, far)`
- `camera.aspect = width / height`
- `camera.updateProjectionMatrix()`

### Lights
- `THREE.HemisphereLight(skyColor, groundColor, intensity)`
- `THREE.DirectionalLight(color, intensity)`
- `THREE.PointLight(color, intensity, distance, decay)`

### Renderer
- `THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })`
- `renderer.setPixelRatio(ratio)`
- `renderer.setSize(width, height, false)`
- `renderer.toneMapping = THREE.ACESFilmicToneMapping`
- `renderer.toneMappingExposure = 0.85`
- `renderer.render(scene, camera)`

### Post-processing
- `EffectComposer(renderer)`
- `composer.addPass(pass)`
- `composer.setSize(width, height)`
- `composer.render()`
- `RenderPass(scene, camera)`
- `UnrealBloomPass(resolution, strength, radius, threshold)`
- `OutputPass()`

### Geometry and materials
- `THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments)`
- `THREE.SphereGeometry(radius, widthSegments, heightSegments)`
- `THREE.CircleGeometry(radius, segments)`
- `THREE.LatheGeometry(points, segments)`
- `THREE.PlaneGeometry(width, height)`
- `THREE.BoxGeometry(width, height, depth)`
- `THREE.BufferGeometry()`
- `THREE.BufferAttribute(array, itemSize)`
- `THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity, transparent, opacity })`
- `THREE.MeshBasicMaterial({ color })`
- `THREE.PointsMaterial({ color, size, map, transparent, opacity, depthWrite, blending })`
- `THREE.SpriteMaterial({ map, color, blending, depthWrite, transparent, opacity })`

### Textures
- `THREE.CanvasTexture(canvas)`
- `texture.colorSpace = THREE.SRGBColorSpace`
- `texture.anisotropy = 4`

### Objects
- `THREE.Mesh(geometry, material)`
- `THREE.Group()`
- `THREE.Sprite(material)`
- `THREE.Points(geometry, material)`

### Blending modes
- `THREE.AdditiveBlending`

### Math
- `THREE.Vector2(x, y)`
- `THREE.Vector3(x, y, z)`
- `THREE.Color(hex)`

### Misc
- `THREE.Clock()`
- `clock.getDelta()`
- `clock.elapsedTime`

## Non-goals

- Touch controls or orbit camera (the game happens through UI buttons, not by dragging the scene)
- Audio reactivity in this spec (the orb pulse is tied to a `level()` callback, which the caller controls)
- Networking or multiplayer state sync (the caller updates figure states and arrows)
- 3D models loaded from files (all geometry is built in code)
