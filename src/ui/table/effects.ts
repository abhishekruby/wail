/**
 * Post-processing effects for the haunted table (R38.2, R38.6)
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createComposer(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
): { composer: EffectComposer; bloom: UnrealBloomPass } {
  const composer = new EffectComposer(renderer);

  // Main render pass
  composer.addPass(new RenderPass(scene, camera));

  // Bloom pass (subtle glow on candles and orb)
  // Resolution is half the canvas size for performance
  const bloom = new UnrealBloomPass(new THREE.Vector2(width / 2, height / 2), 0.5, 0.35, 0.6);
  composer.addPass(bloom);

  // Output pass
  composer.addPass(new OutputPass());

  return { composer, bloom };
}
