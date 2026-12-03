import { useState } from 'preact/hooks';
import { h } from 'preact';
import { useI18n } from './i18n/use-i18n';
import { GhostIcon, HushIcon, PuzzleIcon, VoteIcon } from './icons';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer' | 'ghost' | 'player';

const slideIcons = [GhostIcon, HushIcon, PuzzleIcon, VoteIcon];

export function HowToPlay({ navigate }: { navigate: (s: Screen) => void }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);

  const slide = t.howToPlaySlides[index]!;
  const Icon = slideIcons[index]!;
  const isLast = index === t.howToPlaySlides.length - 1;

  const handleNext = () => {
    if (isLast) {
      navigate('title');
    } else {
      setIndex(index + 1);
    }
  };

  return (
    <div class="dim">
      <button class="btn small-btn skip outline" onClick={() => navigate('title')}>
        {t.skip}
      </button>

      <div class="slide parchment-card">
        <div class="icon">{h(Icon, { size: 72 })}</div>
        <h2>{slide.title}</h2>
        <p>{slide.text}</p>

        <div class="dots">
          {t.howToPlaySlides.map((_, i) => (
            <i key={i} class={i === index ? 'on' : ''} />
          ))}
        </div>

        <button class="btn" onClick={handleNext}>
          {isLast ? t.gotIt : t.next}
        </button>
      </div>
    </div>
  );
}
