import { useState } from 'preact/hooks';
import { I18nProvider } from './i18n/use-i18n';
import { Title } from './Title';
import { HowToPlay } from './HowToPlay';
import { Settings } from './Settings';
import { HowItWorks } from './HowItWorks';
import { PlayWithFriends } from './PlayWithFriends';
import { PlayAlone } from './PlayAlone';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer';

export function App() {
  const [screen, setScreen] = useState<Screen>('title');

  const navigate = (s: Screen) => setScreen(s);

  return (
    <I18nProvider>
      <div class={`layer ${screen === 'title' ? 'on' : ''}`}>
        <Title navigate={navigate} />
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

      <div class={`layer ${screen === 'alone' ? 'on' : ''}`}>
        <PlayAlone navigate={navigate} />
      </div>

      <div class={`layer ${screen === 'explainer' ? 'on' : ''}`}>
        <HowItWorks navigate={navigate} />
      </div>
    </I18nProvider>
  );
}
