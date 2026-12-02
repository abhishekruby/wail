import { useI18n } from './i18n/use-i18n';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer';

export function PlayWithFriends({ navigate }: { navigate: (s: Screen) => void }) {
  const { t } = useI18n();

  return (
    <div class="dim">
      <div class="placeholder">
        <h2>{t.playWithFriends}</h2>
        <p>{t.multiplayerComingSoon}</p>
        <button class="btn" onClick={() => navigate('title')}>
          {t.back}
        </button>
      </div>
    </div>
  );
}
