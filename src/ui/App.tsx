import { useState } from 'preact/hooks';
import { I18nProvider } from './i18n/use-i18n';
import { Title } from './Title';
import { HowToPlay } from './HowToPlay';
import { Settings } from './Settings';
import { HowItWorks } from './HowItWorks';
import { PlayWithFriends } from './PlayWithFriends';
import { PlayAlone } from './PlayAlone';
import { GhostScreen } from './GhostScreen';
import { PlayerScreen } from './PlayerScreen';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer' | 'ghost' | 'player';

export function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [gameId, setGameId] = useState(0);

  const navigate = (s: Screen) => {
    if (s === 'alone') {
      // Increment gameId so a new PlayAlone mounts fresh on Play again
      setGameId((prev) => prev + 1);
    }
    setScreen(s);
  };

  return (
    <I18nProvider>
      <div class={`layer ${screen === 'title' ? 'on' : ''}`}>
        <Title navigate={navigate} isActive={screen === 'title'} />
      </div>

      <div class={`layer ${screen === 'howto' ? 'on' : ''}`}>
        <HowToPlay navigate={navigate} />
      </div>

      <div class={`layer ${screen === 'settings' ? 'on' : ''}`}>
        <Settings navigate={navigate} />
      </div>

      <div class={`layer ${screen === 'friends' ? 'on' : ''}`}>
        <PlayWithFriends navigate={navigate} />
      </div>

      {/* Only render PlayAlone when screen === 'alone', with key that changes on Play again */}
      {screen === 'alone' && (
        <div class="layer on">
          <PlayAlone key={gameId} navigate={navigate} />
        </div>
      )}

      {/* Multiplayer screens */}
      {screen === 'ghost' && (
        <div class="layer on">
          <GhostScreen navigate={navigate} />
        </div>
      )}

      {screen === 'player' && (
        <div class="layer on">
          <PlayerScreen navigate={navigate} />
        </div>
      )}

      <div class={`layer ${screen === 'explainer' ? 'on' : ''}`}>
        <HowItWorks navigate={navigate} />
      </div>
    </I18nProvider>
  );
}
