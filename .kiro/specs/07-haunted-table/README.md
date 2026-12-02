# Spec 07: Haunted Table

**Status:** Ready for implementation  
**Created:** December 2, 2026  
**Scope:** `src/ui/table/` only

## Overview

The haunted table is a first-person 3D séance table scene built with three.js 0.170. It is the visual backdrop for the HUSH game: a candlelit table with hooded figures, flickering flames, a pulsing ghost orb, and atmospheric bloom effects.

**Key features:**
- Built entirely in code (no 3D models, works offline)
- Responsive (portrait and landscape, 360px phones to desktop)
- Accessible (calm mode, low-power mode, WebGL fallback)
- Pure visual layer (game logic lives elsewhere)

## Source of truth

- `docs/planning/12-hush-game-design.md` (v4 notes at the top)
- R38 from `docs/planning/04-prd.md`
- `.kiro/steering/haunted-ui.md`
- Design reference: `spikes/hush-scene.ts` (read, write fresh code)

## Documents

1. **[requirements.md](requirements.md)** — R38 and 8 functional requirements (createTable API, scene appearance, name tags, responsive layout, calm mode, low-power mode, WebGL fallback, disposal)
2. **[design.md](design.md)** — Architecture, scene structure, render pipeline, textures, animation loop, responsive layout, three.js 0.170 APIs used
3. **[tasks.md](tasks.md)** — 17 numbered tasks (types, textures, effects, scene, animation, layout, low-power, fallback, tests)

## Files to create

```
src/ui/table/
  types.ts          Shared types: FigureState, OrbColor, TableController
  frame-rate.ts     shouldGoLowPower() — pure function
  textures.ts       Procedural canvas textures (flame, table, smoke)
  effects.ts        Post-processing setup (bloom, composer)
  fallback.ts       2D CSS version when WebGL fails
  fallback.css      Styles for the CSS fallback (optional)
  scene.ts          createTable() — main three.js scene and controller

tests/ui/
  R38.low-power.prop.test.ts  Property tests for shouldGoLowPower()
```

## API surface

```typescript
createTable(options: {
  canvas: HTMLCanvasElement;
  players: number;        // 4 to 8
  you: number;            // which candle is yours (0-based)
  calm: boolean;          // calm mode (no shake, no rapid animation)
  onModeChange?: (event: ModeChangeEvent) => void;
}): TableController;

interface TableController {
  setNames(names: string[]): void;
  figure(i: number, state: 'idle' | 'talk' | 'gone' | 'possessed'): void;
  candle(i: number, on: boolean): void;
  focus(i: number): void;  // -1 to clear
  addArrow(from: number, to: number): void;
  clearArrows(): void;
  orb(color: 'green' | 'red' | 'gold'): void;
  dispose(): void;
}
```

## three.js 0.170 APIs verified

All imports and usage patterns confirmed via Context7 MCP server on Dec 2, 2026:

### Core
`THREE.Scene`, `THREE.PerspectiveCamera`, `THREE.Color`, `THREE.Vector2`, `THREE.Vector3`, `THREE.Clock`, `THREE.Group`, `THREE.Mesh`, `THREE.Sprite`, `THREE.Points`

### Lights
`THREE.HemisphereLight`, `THREE.DirectionalLight`, `THREE.PointLight`

### Geometries
`THREE.CylinderGeometry`, `THREE.SphereGeometry`, `THREE.CircleGeometry`, `THREE.LatheGeometry`, `THREE.PlaneGeometry`, `THREE.BufferGeometry`, `THREE.BufferAttribute`

### Materials
`THREE.MeshStandardMaterial`, `THREE.MeshBasicMaterial`, `THREE.PointsMaterial`, `THREE.SpriteMaterial`

### Textures
`THREE.CanvasTexture`, `texture.colorSpace = THREE.SRGBColorSpace`, `texture.anisotropy`

### Renderer
`THREE.WebGLRenderer({ canvas, antialias, powerPreference })`, `renderer.setPixelRatio`, `renderer.setSize`, `renderer.toneMapping`, `renderer.toneMappingExposure`, `renderer.render`, `renderer.dispose`

### Post-processing (from `three/addons`)
```typescript
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
```

`EffectComposer(renderer)`, `composer.addPass`, `composer.setSize`, `composer.render`, `composer.dispose`, `RenderPass(scene, camera)`, `UnrealBloomPass(resolution, strength, radius, threshold)`, `OutputPass()`

### Scene settings
`scene.background`, `scene.fog = new THREE.FogExp2(color, density)`

### Blending
`THREE.AdditiveBlending`

### Math
`camera.updateProjectionMatrix()`, `object.position`, `object.rotation`, `object.scale`, `object.getWorldPosition`, `vector.project(camera)`, `clock.getDelta()`, `clock.elapsedTime`

## Testing

**Property test:** `tests/ui/R38.low-power.prop.test.ts`
- `shouldGoLowPower` never triggers on steady 60 FPS
- `shouldGoLowPower` always triggers after 3 seconds below 40 FPS
- Edge cases: empty array, insufficient data

**Manual test:** Checklist in task 17
- Mid-range Android phone, 60 FPS
- Bloom is subtle
- Portrait layout: oval table, camera down, tags in top half
- Calm mode: no sway, no dust, no breathing
- Throttle CPU: low-power mode triggers once
- Block WebGL: CSS fallback appears
- Resize: no jank
- Dispose: no memory leaks

## Next steps

1. Review this spec
2. Implement tasks 1–17 in order (do not skip)
3. Run property tests: `npx vitest run tests/ui/R38.low-power.prop.test.ts`
4. Run manual integration test (task 17)
5. Mark spec as complete

## Credits target

Play alone (50 free + 4,000 from hackathon). The 3D table is a "must" for the full HUSH experience.
