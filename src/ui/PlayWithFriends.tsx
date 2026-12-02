import { useI18n } from './i18n/use-i18n';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer' | 'ghost' | 'player';

export function PlayWithFriends({ navigate }: { navigate: (s: Screen) => void }) {
  const { t } = useI18n();

  return (
    <div class="dim multiplayer-join">
      <div class="join-content">
        <h2 class="ghost-line">{t.playWithFriends}</h2>
        <div class="btn-stack">
          <button class="btn ghost-btn" onClick={() => navigate('ghost')}>
            👻 {t.beTheGhost}
          </button>
          <button class="btn player-btn" onClick={() => navigate('player')}>
            🤫 {t.join}
          </button>
        </div>
        <button class="link-btn" onClick={() => navigate('title')}>
          {t.back}
        </button>
      </div>
    </div>
  );
}
