/**
 * Game active state tracker (FR7.6)
 * Prevents reloads while a game is in progress.
 */

let gameActive = false;

export function setGameActive(active: boolean): void {
  gameActive = active;
}

export function isGameActive(): boolean {
  return gameActive;
}
