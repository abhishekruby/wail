/**
 * Procedural textures for the haunted table (R38.2)
 */
import * as THREE from 'three';

const rnd = (n: number): number => Math.floor(Math.random() * n);

function canvasTex(
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  w = 128,
  h = 128,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Cannot get 2D context');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Reusable radial gradient helper
 */
export function radial(stops: [number, string][]): THREE.CanvasTexture {
  return canvasTex((g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (const [at, col] of stops) {
      grad.addColorStop(at, col);
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  });
}

/**
 * 64×128 flame sprite
 */
export function createFlameTexture(): THREE.CanvasTexture {
  return canvasTex(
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
}

/**
 * 1024×1024 wood grain table texture with Ouija-style details
 */
export function createTableTexture(): THREE.CanvasTexture {
  const tex = canvasTex(
    (g, S) => {
      // Dark wood base
      g.fillStyle = '#1e120a';
      g.fillRect(0, 0, S, S);

      // Wood grain streaks
      for (let i = 0; i < 260; i++) {
        g.strokeStyle = `rgba(${60 + rnd(40)},${36 + rnd(20)},${20 + rnd(10)},${0.08 + Math.random() * 0.12})`;
        g.lineWidth = 1 + Math.random() * 3;
        g.beginPath();
        const y = Math.random() * S;
        g.moveTo(0, y);
        g.bezierCurveTo(S * 0.3, y + (Math.random() - 0.5) * 60, S * 0.7, y + (Math.random() - 0.5) * 60, S, y);
        g.stroke();
      }

      // Faint Ouija-style arc (letters around the edge)
      g.strokeStyle = 'rgba(120,100,80,0.15)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(S / 2, S / 2, S * 0.42, Math.PI * 0.75, Math.PI * 2.25);
      g.stroke();

      // Faint center symbol (simple cross/star)
      g.strokeStyle = 'rgba(120,100,80,0.12)';
      g.lineWidth = 1.5;
      const cx = S / 2;
      const cy = S / 2;
      const r = S * 0.08;
      g.beginPath();
      g.moveTo(cx - r, cy);
      g.lineTo(cx + r, cy);
      g.moveTo(cx, cy - r);
      g.lineTo(cx, cy + r);
      g.stroke();
    },
    1024,
    1024,
  );
  tex.anisotropy = 4;
  return tex;
}

/**
 * 128×128 radial smoke puff
 */
export function createSmokeTexture(): THREE.CanvasTexture {
  return radial([
    [0, 'rgba(200,200,200,0.5)'],
    [0.3, 'rgba(160,160,160,0.3)'],
    [0.6, 'rgba(120,120,120,0.1)'],
    [1, 'rgba(80,80,80,0)'],
  ]);
}

/**
 * 512×512 carved alphabet ring texture (Task 18)
 * Faint A-Z in a ring around the table center
 */
export function createAlphabetRingTexture(): THREE.CanvasTexture {
  const size = 512;
  const tex = canvasTex(
    (g) => {
      // Transparent background
      g.clearRect(0, 0, size, size);

      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      const radius = size / 2 - 40;
      const angleStep = (Math.PI * 2) / letters.length;

      // IM Fell English SC font, brass-hi with low opacity
      g.font = '20px "IM Fell English SC", serif';
      g.fillStyle = 'rgba(217, 178, 106, 0.1)'; // --brass-hi with low opacity
      g.textAlign = 'center';
      g.textBaseline = 'middle';

      letters.forEach((letter, i) => {
        const angle = i * angleStep - Math.PI / 2;
        const x = size / 2 + Math.cos(angle) * radius;
        const y = size / 2 + Math.sin(angle) * radius;
        
        g.save();
        g.translate(x, y);
        g.rotate(angle + Math.PI / 2); // Orient letter radially
        g.fillText(letter, 0, 0);
        g.restore();
      });
    },
    size,
    size,
  );
  tex.needsUpdate = true;
  return tex;
}
