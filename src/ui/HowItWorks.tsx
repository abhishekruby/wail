import { useState } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer';

export function HowItWorks({ navigate }: { navigate: (s: Screen) => void }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);

  const card = t.explainerCards[index]!;
  const isLast = index === t.explainerCards.length - 1;

  const handleNext = () => {
    if (isLast) {
      navigate('title');
    } else {
      setIndex(index + 1);
    }
  };

  return (
    <div class="dim">
      <button class="btn small-btn skip" onClick={() => navigate('title')}>
        {t.skip}
      </button>

      <div class="slide">
        <div class="icon">{card.emoji}</div>
        <h2>{card.title}</h2>
        <p>{card.text}</p>

        <div class="dots">
          {t.explainerCards.map((_, i) => (
            <i key={i} class={i === index ? 'on' : ''} />
          ))}
        </div>

        <div class="row">
          {index > 0 && (
            <button class="btn small-btn" onClick={() => setIndex(index - 1)}>
              {t.back}
            </button>
          )}
          <button class="btn" onClick={handleNext}>
            {isLast ? t.gotIt : t.next}
          </button>
        </div>
      </div>
    </div>
  );
}
