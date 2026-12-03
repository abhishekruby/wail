import { useState, useEffect } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n';
import { loadSettings } from './settings';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer' | 'ghost' | 'player';

export function Settings({ navigate }: { navigate: (s: Screen) => void }) {
  const { t, lang, setLang } = useI18n();

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const initial = loadSettings(
    (k: string) => (typeof window !== 'undefined' ? localStorage.getItem(k) : null),
    prefersReducedMotion
  );

  const [sound, setSound] = useState(initial.sound);
  const [calm, setCalm] = useState(initial.calm);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.setItem('hush.sound', sound ? 'on' : 'off');
  }, [sound]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.setItem('hush.calm', calm ? 'on' : 'off');
    document.body.classList.toggle('calm', calm);
  }, [calm]);

  return (
    <div class="dim">
      <div class="settings-panel">
        <h2 class="panel-title">{t.settings}</h2>

        <div class="setting-row">
          <label for="sound-toggle">{t.sound}</label>
          <div class="toggle">
            <input
              type="checkbox"
              role="switch"
              aria-checked={sound}
              id="sound-toggle"
              checked={sound}
              onChange={(e) => setSound((e.target as HTMLInputElement).checked)}
            />
            <span class="slider" />
          </div>
        </div>

        <div class="setting-row">
          <label for="calm-toggle">{t.calmMode}</label>
          <div class="toggle">
            <input
              type="checkbox"
              role="switch"
              aria-checked={calm}
              id="calm-toggle"
              checked={calm}
              onChange={(e) => setCalm((e.target as HTMLInputElement).checked)}
            />
            <span class="slider" />
          </div>
        </div>

        <div class="setting-row">
          <label for="lang-select">{t.language}</label>
          <select
            id="lang-select"
            value={lang}
            onChange={(e) => setLang((e.target as HTMLSelectElement).value as 'en' | 'hi')}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </select>
        </div>

        <button class="btn" onClick={() => navigate('title')}>
          {t.back}
        </button>
      </div>
    </div>
  );
}
