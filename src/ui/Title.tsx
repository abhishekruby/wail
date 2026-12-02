import { useI18n } from './i18n/use-i18n';
import { SettingsIcon } from './icons';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer' | 'ghost' | 'player';

export function Title({ navigate }: { navigate: (s: Screen) => void }) {
  const { t, lang, setLang } = useI18n();

  return (
    <>
      <button 
        class="lang-toggle" 
        onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
        aria-label={t.languageToggle}
      >
        {lang === 'en' ? 'EN' : 'हिं'}
      </button>

      <button class="settings-btn" onClick={() => navigate('settings')} aria-label={t.settings}>
        <SettingsIcon size={20} />
      </button>

      <div class="title-content">
        <h1 class="logo">{t.title}</h1>
        <p class="tagline">{t.tagline}</p>
        <p class="lead">{t.leadText}</p>

        <div class="stack">
          <button class="btn" onClick={() => navigate('alone')}>
            {t.playAlone}
          </button>
          <button class="btn" onClick={() => navigate('friends')}>
            {t.playWithFriends}
          </button>
        </div>

        <div class="links">
          <button class="link-btn" onClick={() => navigate('howto')}>
            {t.howToPlay}
          </button>
          <button class="link-btn" onClick={() => navigate('explainer')}>
            {t.howDoesItWork}
          </button>
        </div>
      </div>
    </>
  );
}
