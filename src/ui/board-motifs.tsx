import { h } from 'preact';

/**
 * Spirit board motifs: arc alphabet, number row, YES/NO with sun/moon, GOOD BYE, planchette.
 * Never use the word "Ouija".
 */

/**
 * Unified board header with proper layout in a fixed viewBox.
 * Row 1: YES with sun (left), NO with moon (right)
 * Row 2: Full A-Z arc, evenly spaced
 * Row 3: 1-9 0 number row (narrower, below arc ends)
 * Planchette drifts in empty space inside arc.
 * Bug 2 fix: Increased height from 180 to 240 for proper spacing.
 */
export function BoardHeader({ width = 420, showPlanchette = false }: { width?: number; showPlanchette?: boolean }) {
  const viewBoxWidth = 420;
  const viewBoxHeight = 240; // Bug 2 fix: increased from 180
  
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const numbers = '1 2 3 4 5 6 7 8 9 0'.split(' ');
  
  // Arc for alphabet - moved down to give space to YES/NO
  const arcRadius = viewBoxWidth / 2.5;
  const arcCx = viewBoxWidth / 2;
  const arcCy = 110 + arcRadius * 0.5; // Bug 2 fix: moved down from 90
  
  // YES/NO positioning (sun/moon beside word with gap)
  const yesNoY = 30;
  const yesX = 60;
  const noX = viewBoxWidth - 60;
  const sunMoonSize = 16;
  const sunMoonOffset = 32; // distance from text to icon (increased for 6px gap)
  
  // Number row positioning (narrower span, well below arc ends)
  const numberY = 215; // Bug 2 fix: moved down from 160
  const numberStartX = viewBoxWidth * 0.2; // start at 20%
  const numberEndX = viewBoxWidth * 0.8;   // end at 80%

  return (
    <svg 
      width={width} 
      height={(viewBoxHeight / viewBoxWidth) * width} 
      viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`} 
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block' }}
    >
      <defs>
        {/* Arc path for alphabet */}
        <path
          id="board-arc-path"
          d={`M ${arcCx - arcRadius},${arcCy} A ${arcRadius},${arcRadius} 0 0,1 ${arcCx + arcRadius},${arcCy}`}
          fill="none"
        />
        {/* Sun rays mask for YES */}
        <g id="sun-symbol">
          {Array.from({ length: 8 }).map((_, i) => {
            const angle = (i / 8) * Math.PI * 2;
            const x1 = Math.cos(angle) * sunMoonSize * 0.5;
            const y1 = Math.sin(angle) * sunMoonSize * 0.5;
            const x2 = Math.cos(angle) * (sunMoonSize * 0.8);
            const y2 = Math.sin(angle) * (sunMoonSize * 0.8);
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="var(--candle)"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            );
          })}
          <circle r={sunMoonSize * 0.5} fill="none" stroke="var(--candle)" stroke-width="1.5" />
        </g>
        {/* Moon symbol for NO */}
        <g id="moon-symbol">
          <path
            d={`M 0,${-sunMoonSize * 0.5} A ${sunMoonSize * 0.5},${sunMoonSize * 0.5} 0 1,1 0,${sunMoonSize * 0.5} A ${sunMoonSize * 0.35},${sunMoonSize * 0.35} 0 0,0 0,${-sunMoonSize * 0.5}`}
            fill="none"
            stroke="var(--muted)"
            stroke-width="1.5"
          />
        </g>
      </defs>

      {/* YES with sun beside it (top-left) */}
      <text
        x={yesX}
        y={yesNoY}
        font-family="IM Fell English SC, serif"
        font-size="16"
        fill="var(--brass)"
        text-anchor="middle"
        letter-spacing="0.08em"
      >
        YES
      </text>
      <g transform={`translate(${yesX - sunMoonOffset}, ${yesNoY - 8})`}>
        <use href="#sun-symbol" />
      </g>

      {/* NO with moon beside it (top-right) */}
      <text
        x={noX}
        y={yesNoY}
        font-family="IM Fell English SC, serif"
        font-size="16"
        fill="var(--brass)"
        text-anchor="middle"
        letter-spacing="0.08em"
      >
        NO
      </text>
      <g transform={`translate(${noX + sunMoonOffset}, ${yesNoY - 8})`}>
        <use href="#moon-symbol" />
      </g>

      {/* A-Z arc */}
      <text
        font-family="IM Fell English SC, serif"
        font-size="17"
        fill="var(--brass)"
        text-anchor="middle"
      >
        {letters.map((letter, i) => {
          const offset = ((i + 0.5) / letters.length) * 100;
          return (
            <textPath key={letter} href="#board-arc-path" startOffset={`${offset}%`}>
              {letter}
            </textPath>
          );
        })}
      </text>

      {/* 1-9 0 number row (narrower, below arc ends) */}
      <text
        font-family="IM Fell English SC, serif"
        font-size="16"
        fill="var(--brass)"
        text-anchor="middle"
        dominant-baseline="middle"
      >
        {numbers.map((num, i) => {
          const x = numberStartX + (i / (numbers.length - 1)) * (numberEndX - numberStartX);
          return (
            <tspan key={i} x={x} y={numberY}>
              {num}
            </tspan>
          );
        })}
      </text>

      {/* Planchette (optional, drifts in empty space inside arc, below YES/NO) */}
      {showPlanchette && (
        <g transform={`translate(${viewBoxWidth / 2}, ${arcCy - 30})`}>
          <g class="planchette-in-board">
            <Planchette width={35} height={42} />
          </g>
        </g>
      )}
    </svg>
  );
}

export function GoodBye({ width = 140, height = 24, color = 'var(--brass)' }: { width?: number; height?: number; color?: string }) {
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} xmlns="http://www.w3.org/2000/svg">
      <text
        x={width / 2}
        y={height / 2}
        font-family="IM Fell English SC, serif"
        font-size="13"
        fill={color}
        text-anchor="middle"
        dominant-baseline="middle"
        letter-spacing="0.08em"
        opacity="0.7"
      >
        GOOD BYE
      </text>
    </svg>
  );
}

export function Planchette({ width = 50, height = 60, fillColor = 'rgba(58, 38, 22, 0.8)', strokeColor = 'var(--brass)' }: { width?: number; height?: number; fillColor?: string; strokeColor?: string }) {
  const cx = width / 2;
  const topY = height * 0.1;
  const midY = height * 0.5;
  const bottomY = height * 0.95;
  const windowRadius = width * 0.16;

  // Heart-shaped path
  const heartPath = `
    M ${cx},${topY}
    Q ${width * 0.8},${height * 0.25} ${width * 0.8},${midY}
    Q ${width * 0.8},${height * 0.75} ${cx},${bottomY}
    Q ${width * 0.2},${height * 0.75} ${width * 0.2},${midY}
    Q ${width * 0.2},${height * 0.25} ${cx},${topY}
    Z
  `;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <mask id="planchette-window-mask">
          <rect width={width} height={height} fill="white" />
          <circle cx={cx} cy={midY} r={windowRadius} fill="black" />
        </mask>
      </defs>
      {/* Heart-shaped body */}
      <path
        d={heartPath}
        fill={fillColor}
        stroke={strokeColor}
        stroke-width="2"
        mask="url(#planchette-window-mask)"
      />
      {/* Window ring */}
      <circle
        cx={cx}
        cy={midY}
        r={windowRadius}
        fill="none"
        stroke={strokeColor}
        stroke-width="2"
      />
    </svg>
  );
}

// Legacy exports for HushOverlay (kept for compatibility)
export function ArcAlphabet({ width = 300, height = 100, color = 'var(--brass)' }: { width?: number; height?: number; color?: string }) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const radius = width / 2.2;
  const cx = width / 2;
  const cy = height + radius * 0.4;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <path
          id="arc-path"
          d={`M ${cx - radius},${cy} A ${radius},${radius} 0 0,1 ${cx + radius},${cy}`}
          fill="none"
        />
      </defs>
      <text
        font-family="IM Fell English SC, serif"
        font-size="16"
        fill={color}
        text-anchor="middle"
      >
        {letters.map((letter, i) => {
          const offset = ((i + 0.5) / letters.length) * 100;
          return (
            <textPath key={letter} href="#arc-path" startOffset={`${offset}%`}>
              {letter}
            </textPath>
          );
        })}
      </text>
    </svg>
  );
}

export function NumberRow({ width = 240, height = 30, color = 'var(--brass)' }: { width?: number; height?: number; color?: string }) {
  const numbers = '1 2 3 4 5 6 7 8 9 0'.split(' ');

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} xmlns="http://www.w3.org/2000/svg">
      <text
        font-family="IM Fell English SC, serif"
        font-size="18"
        fill={color}
        text-anchor="middle"
        dominant-baseline="middle"
      >
        {numbers.map((num, i) => {
          const x = ((i + 0.5) / numbers.length) * width;
          return (
            <tspan key={i} x={x} y={height / 2}>
              {num}
            </tspan>
          );
        })}
      </text>
    </svg>
  );
}

export function YesSun({ size = 80, textColor = 'var(--brass)', sunColor = 'var(--candle)' }: { size?: number; textColor?: string; sunColor?: string }) {
  const cx = size / 2;
  const cy = size / 2;
  const sunRadius = size * 0.2;
  const rayLength = size * 0.15;
  const rayCount = 8;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} xmlns="http://www.w3.org/2000/svg">
      {/* Sun rays */}
      {Array.from({ length: rayCount }).map((_, i) => {
        const angle = (i / rayCount) * Math.PI * 2;
        const x1 = cx + Math.cos(angle) * sunRadius;
        const y1 = cy + Math.sin(angle) * sunRadius;
        const x2 = cx + Math.cos(angle) * (sunRadius + rayLength);
        const y2 = cy + Math.sin(angle) * (sunRadius + rayLength);
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={sunColor}
            stroke-width="2"
            stroke-linecap="round"
          />
        );
      })}
      {/* Sun circle */}
      <circle cx={cx} cy={cy} r={sunRadius} fill="none" stroke={sunColor} stroke-width="2" />
      {/* YES text */}
      <text
        x={cx}
        y={cy + size * 0.42}
        font-family="IM Fell English SC, serif"
        font-size={size * 0.22}
        fill={textColor}
        text-anchor="middle"
        letter-spacing="0.08em"
      >
        YES
      </text>
    </svg>
  );
}

export function NoMoon({ size = 80, textColor = 'var(--brass)', moonColor = 'var(--muted)' }: { size?: number; textColor?: string; moonColor?: string }) {
  const cx = size / 2;
  const cy = size / 2;
  const moonRadius = size * 0.2;
  const offset = moonRadius * 0.4;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} xmlns="http://www.w3.org/2000/svg">
      {/* Crescent moon (two circles, one cutting the other) */}
      <defs>
        <mask id="moon-mask">
          <circle cx={cx} cy={cy} r={moonRadius} fill="white" />
          <circle cx={cx + offset} cy={cy} r={moonRadius} fill="black" />
        </mask>
      </defs>
      <circle cx={cx} cy={cy} r={moonRadius} fill="none" stroke={moonColor} stroke-width="2" mask="url(#moon-mask)" />
      <path
        d={`M ${cx},${cy - moonRadius} A ${moonRadius},${moonRadius} 0 1,1 ${cx},${cy + moonRadius} A ${moonRadius * 0.7},${moonRadius * 0.7} 0 0,0 ${cx},${cy - moonRadius}`}
        fill="none"
        stroke={moonColor}
        stroke-width="2"
      />
      {/* NO text */}
      <text
        x={cx}
        y={cy + size * 0.42}
        font-family="IM Fell English SC, serif"
        font-size={size * 0.22}
        fill={textColor}
        text-anchor="middle"
        letter-spacing="0.08em"
      >
        NO
      </text>
    </svg>
  );
}
