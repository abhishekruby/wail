import { createContext, h } from 'preact';
import { useContext, useState } from 'preact/hooks';
import { en } from './en';
import { hi } from './hi';
import type { Strings } from './en';

const strings = { en, hi };
type Lang = keyof typeof strings;

interface I18nContextValue {
  lang: Lang;
  t: Strings;
  setLang: (l: Lang) => void;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  t: en,
  setLang: () => {}
});

export function I18nProvider({ children }: { children: preact.ComponentChildren }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('hush.language');
      const initialLang = saved === 'hi' ? 'hi' : 'en';
      document.documentElement.lang = initialLang;
      return initialLang;
    } catch {
      document.documentElement.lang = 'en';
      return 'en';
    }
  });

  const setLang = (l: Lang) => {
    setLangState(l);
    document.documentElement.lang = l;
    try {
      localStorage.setItem('hush.language', l);
    } catch {
      // Ignore localStorage errors
    }
  };

  return h(I18nContext.Provider, { value: { lang, t: strings[lang]!, setLang } }, children);
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
