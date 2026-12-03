import { useState, useEffect } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n';
import { SettingsIcon, CheckIcon } from './icons';
import { lowDrone, getAudioCtx } from './sound';
import { resumeAudio } from '../audio/index.js';
import { loadSettings } from './settings';
import { BoardHeader, GoodBye } from './board-motifs';
import { loadMemory } from '../game/memory.js';
import { ghostGreeting } from '../game/greeting.js';
import { seededRNG } from '../game/rng.js';
import { BOT_NAMES } from '../game/bots.js';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer' | 'ghost' | 'player';

export function Title({ navigate, isActive }: { navigate: (s: Screen) => void; isActive: boolean }) {
  const { t, lang, setLang } = useI18n();
  const [firstInteraction, setFirstInteraction] = useState(false);
  const [drone, setDrone] = useState<{ start: () => void; stop: () => void } | null>(null);
  const [offlineReady, setOfflineReady] = useState(false);
  const [greeting, setGreeting] = useState<string>('');
  const [score, setScore] = useState<string>('');

  // Listen for offline-ready event (FR13.2)
  useEffect(() => {
    const handleOfflineReady = () => setOfflineReady(true);
    window.addEventListener('hush:offline-ready', handleOfflineReady);
    return () => window.removeEventListener('hush:offline-ready', handleOfflineReady);
  }, []);

  // Task 10: Generate greeting and score on mount
  useEffect(() => {
    const memory = loadMemory((k) => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    });

    // Generate placeholder names (5 bot names)
    const names = BOT_NAMES.slice(0, 5);

    // Generate greeting
    const rng = seededRNG(Date.now());
    const greetingLine = ghostGreeting(memory, names, rng, lang);
    setGreeting(greetingLine);

    // Generate score line
    const scoreLine = t.ghostScoreLine(memory.humanWins, memory.ghostWins, memory.streak);
    setScore(scoreLine);
  }, [lang, t]);

  // Start drone on first interaction (FR12.2)
  useEffect(() => {
    if (!firstInteraction) return;

    const settings = loadSettings(
      (k) => {
        try {
          return localStorage.getItem(k);
        } catch {
          return null;
        }
      },
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    );

    // Only start drone if sound is on and calm mode is off (FR12.4)
    if (!settings.sound || settings.calm) return;

    const ctx = getAudioCtx();
    if (!ctx) return;

    const droneController = lowDrone();
    setDrone(droneController);
    droneController.start();

    return () => {
      droneController.stop();
    };
  }, [firstInteraction]);

  // Stop drone when title is no longer active (FR12.3, FR12.6)
  useEffect(() => {
    if (!isActive && drone) {
      drone.stop();
      setDrone(null);
    }
  }, [isActive, drone]);

  const handleFirstInteraction = () => {
    if (!firstInteraction) {
      setFirstInteraction(true);
    }
  };

  const handleNavigate = (screen: Screen) => {
    // Resume audio synchronously as the first thing in the click handler (audio start reliability fix)
    if (screen === 'alone' || screen === 'ghost' || screen === 'player') {
      resumeAudio().catch(() => {
        // Ignore errors, let the screen handle them
      });
    }
    
    // Stop drone before navigating away (FR12.3, FR12.6)
    if (drone) {
      drone.stop();
      setDrone(null);
    }
    
    navigate(screen);
  };

  return (
    <div onClick={handleFirstInteraction} onTouchStart={handleFirstInteraction}>
      {/* Spirit board header with unified layout */}
      <div class="board-header-container">
        <BoardHeader width={Math.min(420, typeof window !== 'undefined' ? window.innerWidth * 0.9 : 420)} showPlanchette={true} />
      </div>

      {/* Decorative fog (FR12.1) */}
      <div class="fog"></div>

      {/* Decorative ghost eyes (FR12.1) - now using spirit color */}
      <div class="ghost-eyes" style={{ top: '25%', left: '20%' }}>
        <span></span>
        <span></span>
      </div>
      <div class="ghost-eyes" style={{ top: '35%', right: '25%', animationDelay: '2s' }}>
        <span></span>
        <span></span>
      </div>

      <button 
        class="lang-toggle" 
        onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
        aria-label={t.languageToggle}
      >
        {lang === 'en' ? 'EN' : 'हिं'}
      </button>

      <button class="settings-btn" onClick={() => handleNavigate('settings')} aria-label={t.settings}>
        <SettingsIcon size={20} />
      </button>

      <div class="title-content">
        <h1 class="logo">{t.title}</h1>
        <p class="tagline">{t.tagline}</p>
        
        {/* Task 10: Ghost greeting */}
        {greeting && <p class="ghost-greeting">{greeting}</p>}
        
        {/* Task 10: Ghost score */}
        {score && <p class="ghost-score-small">{score}</p>}
        
        <p class="lead">{t.leadText}</p>

        <div class="stack">
          <button class="btn" onClick={() => handleNavigate('alone')}>
            {t.playAlone}
          </button>
          <button class="btn" onClick={() => handleNavigate('friends')}>
            {t.playWithFriends}
          </button>
        </div>

        <div class="links">
          <button class="link-btn" onClick={() => handleNavigate('howto')}>
            {t.howToPlay}
          </button>
          <button class="link-btn" onClick={() => handleNavigate('explainer')}>
            {t.howDoesItWork}
          </button>
        </div>

        {/* Decorative candle flame (FR12.1) */}
        <div class="candle-flame">
          <span></span>
        </div>

        {/* GOOD BYE under the candle */}
        <div class="board-goodbye-bottom">
          <GoodBye width={120} height={20} />
        </div>

        {offlineReady && (
          <div class="offline-badge">
            <CheckIcon size={14} /> {t.worksOffline}
          </div>
        )}
      </div>
    </div>
  );
}
