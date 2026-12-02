import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import './ui/theme.css';
import { App } from './ui/App';
import { isGameActive } from './ui/game-active.js';

// Check if service worker is already controlling the page (FR13.3)
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
  window.dispatchEvent(new CustomEvent('hush:offline-ready'));
}

// Register service worker with prompt mode (FR7.6)
// When an update is ready during a game, wait until the game ends, then reload
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    // New version available
    if (isGameActive()) {
      // Wait for game to end, then reload
      const checkInterval = setInterval(() => {
        if (!isGameActive()) {
          clearInterval(checkInterval);
          updateSW(true); // Activate waiting worker and reload
        }
      }, 1000);
    } else {
      // No game running, reload immediately
      updateSW(true); // Activate waiting worker and reload
    }
  },
  onOfflineReady() {
    // Service worker cached all assets, app works offline (FR13.3)
    window.dispatchEvent(new CustomEvent('hush:offline-ready'));
  },
  onRegisteredSW(swUrl, registration) {
    // Check for updates every 60 minutes while the page is open
    if (registration) {
      setInterval(() => {
        registration.update();
      }, 60 * 60 * 1000);
    }
  },
});

render(<App />, document.getElementById('app')!);
