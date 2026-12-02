/**
 * Icon set for HUSH (FR11, task 37)
 * All icons are inline SVG built with h(), single-stroke style, currentColor.
 */

import { h } from 'preact';

interface IconProps {
  size?: number;
}

export function SettingsIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('circle', { cx: '12', cy: '12', r: '3' }),
    h('path', {
      d: 'M12 1v6m0 6v6M4.22 4.22l4.24 4.24m5.08 5.08l4.24 4.24M1 12h6m6 0h6M4.22 19.78l4.24-4.24m5.08-5.08l4.24-4.24',
    })
  );
}

export function GhostIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', {
      d: 'M12 2a6 6 0 0 0-6 6v9l1.5-1.5 1.5 1.5 1.5-1.5 1.5 1.5 1.5-1.5 1.5 1.5V8a6 6 0 0 0-6-6z',
    }),
    h('circle', { cx: '9', cy: '10', r: '1' }),
    h('circle', { cx: '15', cy: '10', r: '1' })
  );
}

export function HushIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M12 2a5 5 0 0 1 5 5v5a5 5 0 0 1-10 0V7a5 5 0 0 1 5-5z' }),
    h('path', { d: 'M9 12v3a3 3 0 0 0 6 0v-3' })
  );
}

export function AccuseIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M3 11l7-7v4l8 8-2 2-8-8H4z' }),
    h('path', { d: 'M17 7l4 4' })
  );
}

export function DefendIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M12 2L4 6v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V6l-8-4z' })
  );
}

export function ShareIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z' }),
    h('path', { d: 'M14 2v6h6' }),
    h('path', { d: 'M9 15h6' })
  );
}

export function FakeIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M12 3c-1.5 0-2.4.5-3.2 1.6C8 5.7 7.5 7 7.5 8.5v.5H5l2 7h2.5v5h5v-5H17l2-7h-2.5v-.5c0-1.5-.5-2.8-1.3-3.9C14.4 3.5 13.5 3 12 3z' }),
    h('path', { d: 'M9 11h6' })
  );
}

export function CandleIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M12 2c0 3-2 5-2 8v2h4v-2c0-3-2-5-2-8z' }),
    h('rect', { x: '9', y: '12', width: '6', height: '10', rx: '1' })
  );
}

export function PackageIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M21 8v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8' }),
    h('path', { d: 'M12 3l9 5-9 5-9-5 9-5z' }),
    h('path', { d: 'M12 13v5' })
  );
}

export function DoorIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('rect', { x: '6', y: '2', width: '12', height: '20', rx: '2' }),
    h('circle', { cx: '15', cy: '12', r: '1' })
  );
}

export function BlackoutIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('circle', { cx: '12', cy: '12', r: '10' })
  );
}

export function TruthIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z' })
  );
}

export function DoubleIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('circle', { cx: '12', cy: '12', r: '10' }),
    h('circle', { cx: '12', cy: '12', r: '6' }),
    h('circle', { cx: '12', cy: '12', r: '2' })
  );
}

export function SilenceIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M9 10h6a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2z' }),
    h('path', { d: 'M9 10V7a3 3 0 0 1 6 0v3' })
  );
}

export function LockIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('rect', { x: '5', y: '11', width: '14', height: '11', rx: '2' }),
    h('path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' })
  );
}

export function CheckIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M20 6L9 17l-5-5' })
  );
}

export function RepeatIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M17 1l4 4-4 4' }),
    h('path', { d: 'M3 11V9a4 4 0 0 1 4-4h14' }),
    h('path', { d: 'M7 23l-4-4 4-4' }),
    h('path', { d: 'M21 13v2a4 4 0 0 1-4 4H3' })
  );
}

export function SignalIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M5 11a7 7 0 0 1 14 0' }),
    h('path', { d: 'M8.5 11a3.5 3.5 0 0 1 7 0' }),
    h('circle', { cx: '12', cy: '11', r: '1' }),
    h('path', { d: 'M2 11a10 10 0 0 1 20 0' })
  );
}

export function PuzzleIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M19.5 6h-3a1.5 1.5 0 0 1 0-3h3a1.5 1.5 0 0 1 0 3zM12 10.5v-3a1.5 1.5 0 0 1 3 0v3a1.5 1.5 0 0 1-3 0z' }),
    h('path', { d: 'M6 4.5h3v3H6a3 3 0 0 1-3-3v0a3 3 0 0 1 3-3h13.5a3 3 0 0 1 3 3V12a3 3 0 0 1-3 3H15v3h3.5a3 3 0 0 1 3 3v0a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3h3v-3H6z' })
  );
}

export function VoteIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('rect', { x: '3', y: '3', width: '18', height: '18', rx: '2' }),
    h('path', { d: 'M9 11l2 2 4-4' })
  );
}

export function MoonIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z' })
  );
}

export function StarIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M12 2v20M2 12h20M6 6l12 12M18 6L6 18' })
  );
}

export function SunIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('circle', { cx: '12', cy: '12', r: '4' }),
    h('path', { d: 'M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41' })
  );
}

export function SparkleIcon({ size = 20 }: IconProps) {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3z' })
  );
}
