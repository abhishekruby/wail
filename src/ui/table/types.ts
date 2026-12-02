/**
 * Haunted table types (R38.1)
 */

export type FigureState = 'idle' | 'talk' | 'gone' | 'possessed';

export type OrbColor = 'green' | 'red' | 'gold';

export interface ModeChangeEvent {
  type: 'low-power' | 'webgl-failed';
  reason: string;
}

export interface TableOptions {
  root: HTMLElement;
  players: number;
  you: number;
  calm: () => boolean;
  level?: () => number;
  onModeChange?: (event: ModeChangeEvent) => void;
  onTagTap?: (seat: number) => void;
}

export interface TableController {
  setNames(names: string[], bots?: boolean[]): void;
  figure(i: number, state: FigureState): void;
  candle(i: number, on: boolean): void;
  focus(i: number): void;
  addArrow(from: number, to: number): void;
  clearArrows(): void;
  orb(color: OrbColor): void;
  hideTags(): void; // Task 33 fix 3
  showTags(): void; // Task 33 fix 3
  dispose(): void;
}
