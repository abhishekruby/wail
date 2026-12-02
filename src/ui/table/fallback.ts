/**
 * 2D CSS fallback table when WebGL is unavailable (R38.7)
 */
import type { TableController, FigureState, OrbColor } from './types.ts';
import './fallback.css';

export function createFallbackTable(
  container: HTMLElement,
  players: number,
  you: number,
): TableController {
  // Create the main fallback container
  const root = document.createElement('div');
  root.className = 'fallback-table';

  const circleContainer = document.createElement('div');
  circleContainer.className = 'circle-container';
  root.appendChild(circleContainer);

  container.appendChild(root);

  // Create circles for each player
  const circles: HTMLDivElement[] = [];
  const labels: HTMLDivElement[] = [];

  for (let i = 0; i < players; i++) {
    const circle = document.createElement('div');
    circle.className = 'circle';
    circleContainer.appendChild(circle);
    circles.push(circle);

    const label = document.createElement('div');
    label.className = 'label';
    circleContainer.appendChild(label);
    labels.push(label);
  }

  // Position circles in a circle
  const layout = (): void => {
    const size = circleContainer.offsetWidth;
    const radius = size * 0.4;
    const cx = size / 2;
    const cy = size / 2;

    for (let i = 0; i < players; i++) {
      const angle = (i / players) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;

      circles[i]!.style.left = `${x - 24}px`;
      circles[i]!.style.top = `${y - 24}px`;

      labels[i]!.style.left = `${x}px`;
      labels[i]!.style.top = `${y - 40}px`;
      labels[i]!.style.transform = 'translateX(-50%)';
    }
  };

  window.addEventListener('resize', layout);
  setTimeout(layout, 0);

  // Create name tag container and SVG for arrows
  const tags = document.createElement('div');
  tags.className = 'tags';
  container.appendChild(tags);

  const svgNS = 'http://www.w3.org/2000/svg';
  const arrowSvg = document.createElementNS(svgNS, 'svg');
  arrowSvg.setAttribute('class', 'arrows');
  arrowSvg.style.position = 'fixed';
  arrowSvg.style.inset = '0';
  arrowSvg.style.pointerEvents = 'none';
  arrowSvg.style.zIndex = '100';
  container.appendChild(arrowSvg);

  const arrows: SVGLineElement[] = [];

  return {
    setNames(names: string[], bots?: boolean[]): void {
      for (let i = 0; i < players; i++) {
        const isBot = bots?.[i] ?? false;
        const name = i === you ? 'You' : names[i] ?? `Player ${i + 1}`;
        labels[i]!.innerHTML = isBot ? `${name} <small>bot</small>` : name;
      }
    },

    figure(_i: number, _state: FigureState): void {
      // No-op in fallback
    },

    candle(i: number, on: boolean): void {
      if (on) {
        circles[i]!.classList.add('lit');
      } else {
        circles[i]!.classList.remove('lit');
      }
    },

    focus(i: number): void {
      for (let j = 0; j < players; j++) {
        if (i >= 0 && j !== i) {
          circles[j]!.style.opacity = '0.3';
        } else {
          circles[j]!.style.opacity = '1';
        }
      }
    },

    addArrow(from: number, to: number): void {
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('stroke', from === you ? '#ffb347' : '#ff5c5c');
      line.setAttribute('stroke-width', '3');
      line.setAttribute('stroke-linecap', 'round');

      // Position from circle centers
      const fromCircle = circles[from]!;
      const toCircle = circles[to]!;
      const fromRect = fromCircle.getBoundingClientRect();
      const toRect = toCircle.getBoundingClientRect();

      line.setAttribute('x1', `${fromRect.left + fromRect.width / 2}`);
      line.setAttribute('y1', `${fromRect.top + fromRect.height / 2}`);
      line.setAttribute('x2', `${toRect.left + toRect.width / 2}`);
      line.setAttribute('y2', `${toRect.top + toRect.height / 2}`);

      arrowSvg.appendChild(line);
      arrows.push(line);
    },

    clearArrows(): void {
      for (const arrow of arrows) {
        arrow.remove();
      }
      arrows.length = 0;
    },

    orb(_color: OrbColor): void {
      // No-op in fallback
    },

    hideTags(): void {
      tags.classList.add('hidden');
    },

    showTags(): void {
      tags.classList.remove('hidden');
    },

    dispose(): void {
      window.removeEventListener('resize', layout);
      root.remove();
      tags.remove();
      arrowSvg.remove();
    },
  };
}
