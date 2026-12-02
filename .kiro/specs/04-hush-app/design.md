# Design: 04-hush-app

## Overview

This spec builds the HUSH app shell: screen routing, internationalization, Ghost-voiced errors, the "How does the Ghost talk?" explainer, settings, and an offline PWA. It provides the foundation for Play alone (spec 06-play-alone) and multiplayer (spec 08-multiplayer).

## Architecture

### Module structure

```
src/
  main.tsx                  Entry point: render <App />, import fonts
  ui/
    App.tsx                 Root component: routing state, active screen
    theme.css               CSS custom properties, global styles, calm mode
    i18n/
      en.ts                 English strings, typed
      hi.ts                 Hindi strings, same keys as en.ts
      use-i18n.ts           Hook to get current language and strings
    Title.tsx               Title screen
    HowToPlay.tsx           4-slide tutorial, skippable
    Settings.tsx            Sound, calm mode, language selector
    PlayWithFriends.tsx     Placeholder (spec 08-multiplayer fills this)
    PlayAlone.tsx           Placeholder (spec 06-play-alone fills this)
    HowItWorks.tsx          5-card explainer (R34)
    GhostError.tsx          Reusable error component (R33)
index.html                  HTML shell, manifest link, theme-color
public/
  manifest.json             PWA manifest
  icons/                    Already present: icon-192, icon-512, maskable variants
```

### Screen routing

No router library. The `App` component holds the active screen in state:

```tsx
type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer';
const [screen, setScreen] = useState<Screen>('title');
```

Each screen is a full-page component. Only the active screen is visible (CSS: `opacity: 1; visibility: visible`).

### Internationalization (R37)

**Type-safe i18n:**

```ts
// src/ui/i18n/en.ts
export interface Strings {
  title: string;
  tagline: string;
  playAlone: string;
  // ... all string fields
  howToPlaySlides: readonly { emoji: string; title: string; text: string }[];
  explainerCards: readonly { emoji: string; title: string; text: string }[];
  errorMicBlocked: { line: string; explanation: string; button: string };
  errorSoundOff: { line: string; explanation: string; button: string };
  errorNobodyJoined: { line: string; explanation: string; button: string };
  errorOfflineFirstLoad: { line: string; explanation: string; button: string };
  errorNoWebAudio: { line: string; explanation: string; button: string };
  errorNoWebGL: { line: string; explanation: string; button: string };
}

export const en: Strings = {
  title: 'HUSH',
  tagline: 'The ghost is listening',
  playAlone: 'Play alone',
  // ... all strings
  howToPlaySlides: [
    { emoji: '👻', title: 'One phone is the Ghost', text: 'Put it in the middle. It talks to every phone in the room with sound. No internet.' },
    // ... 3 more
  ],
  explainerCards: [
    { emoji: '📦', title: 'Frames', text: "The Ghost's message is split into small chunks (frames), each 12 to 128 bytes." },
    // ... 4 more
  ],
  errorMicBlocked: {
    line: "It's rude to ignore a ghost.",
    explanation: 'Tap Allow microphone so I can hear you.',
    button: 'Try again'
  },
  // ... 5 more errors
};

// src/ui/i18n/hi.ts
import type { Strings } from './en';

export const hi: Strings = {
  title: 'हश',
  tagline: 'भूत सुन रहा है',
  playAlone: 'अकेले खेलें',
  // ... all strings, identical keys, natural Hindi
  errorMicBlocked: {
    line: 'भूत को नज़रअंदाज़ करना अच्छा नहीं।',
    explanation: 'माइक्रोफ़ोन की अनुमति दें ताकि मैं आपको सुन सकूँ।',
    button: 'फिर कोशिश करें'
  },
  // ... 5 more errors
};
```

**Hook:**

```ts
// src/ui/i18n/use-i18n.ts
import { createContext } from 'preact';
import { useContext, useState, useEffect } from 'preact/hooks';
import { en } from './en';
import { hi } from './hi';

const strings = { en, hi };
type Lang = keyof typeof strings;

const I18nContext = createContext<{ lang: Lang; t: typeof en; setLang: (l: Lang) => void }>({ lang: 'en', t: en, setLang: () => {} });

export function I18nProvider({ children }: { children: preact.ComponentChildren }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('hush.language');
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem('hush.language', l);
    } catch {}
  };

  return <I18nContext.Provider value={{ lang, t: strings[lang], setLang }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
```

**Usage in components:**

```tsx
function Title() {
  const { t, lang, setLang } = useI18n();
  return <h1>{t.title}</h1>;
}
```

### Ghost-voiced errors (R33)

**Component signature:**

```tsx
interface GhostErrorProps {
  line: string;        // Ghost's playful line
  explanation: string; // Plain explanation
  buttonLabel: string; // Button text
  onAction: () => void; // Button click handler
}

export function GhostError({ line, explanation, buttonLabel, onAction }: GhostErrorProps) {
  return (
    <div class="ghost-error">
      <p class="ghost-line">{line}</p>
      <p class="explanation">{explanation}</p>
      <button onClick={onAction}>{buttonLabel}</button>
    </div>
  );
}
```

**Pure logic layer for testing:**

```ts
// src/ui/ghost-errors.ts
import type { Strings } from './i18n/en';

export type GhostErrorKind = 'micBlocked' | 'soundOff' | 'nobodyJoined' | 'offlineFirstLoad' | 'noWebAudio' | 'noWebGL';

export function ghostError(t: Strings, kind: GhostErrorKind): { line: string; explanation: string; button: string } {
  switch (kind) {
    case 'micBlocked': return t.errorMicBlocked;
    case 'soundOff': return t.errorSoundOff;
    case 'nobodyJoined': return t.errorNobodyJoined;
    case 'offlineFirstLoad': return t.errorOfflineFirstLoad;
    case 'noWebAudio': return t.errorNoWebAudio;
    case 'noWebGL': return t.errorNoWebGL;
  }
}
```

**CSS:**

```css
.ghost-line {
  font-family: var(--display);
  font-size: clamp(24px, 6vw, 32px);
  font-weight: 700;
  color: var(--green);
  text-shadow: 0 0 18px rgba(124, 255, 158, 0.5);
}
```

**Where to show:**

Errors are not screens; they are overlays or modals shown conditionally when an error state is detected (e.g., microphone permission denied, offline first load). The `App` component or the screen that detects the error renders the `<GhostError />` component.

### "How does the Ghost talk?" explainer (R34)

**Component:**

```tsx
function HowItWorks() {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const cards = t.explainerCards; // array of { title, text, emoji }
  const card = cards[index];

  return (
    <div class="explainer">
      <button class="skip" onClick={() => navigate('title')}>Skip</button>
      <div class="card">
        <div class="emoji">{card.emoji}</div>
        <h2>{card.title}</h2>
        <p>{card.text}</p>
      </div>
      <div class="dots">
        {cards.map((_, i) => <span class={i === index ? 'on' : ''} />)}
      </div>
      <div class="nav">
        {index > 0 && <button onClick={() => setIndex(index - 1)}>Back</button>}
        <button onClick={() => index < cards.length - 1 ? setIndex(index + 1) : navigate('title')}>
          {index < cards.length - 1 ? 'Next' : 'Got it'}
        </button>
      </div>
    </div>
  );
}
```

**Cards (5):**

1. **Frames:** "The Ghost's message is split into small chunks (frames), each 12 to 128 bytes." 📦
2. **Whitening and CRC:** "Each frame is scrambled and checked. If it's wrong, it's caught and never shown." ✅
3. **Broadcast repeats:** "The Ghost speaks 3 times with different salts. If one fails, another gets through." 🔁
4. **One key per player:** "Each phone has its own secret key. The Ghost encrypts each player's part separately." 🔑
5. **Why sound?** "No internet, no server, no account. Just sound. Works in airplane mode." 📡

### Settings

**Pure logic layer for testing:**

```ts
// src/ui/settings.ts
export interface Settings {
  sound: boolean;
  calm: boolean;
  language: 'en' | 'hi';
}

export function loadSettings(
  get: (k: string) => string | null,
  prefersReducedMotion: boolean
): Settings {
  const lang = get('hush.language');
  return {
    sound: get('hush.sound') !== 'off',
    calm: get('hush.calm') === 'on' || prefersReducedMotion,
    language: lang === 'hi' ? 'hi' : 'en'
  };
}

export function isCalm(settings: Settings): boolean {
  return settings.calm;
}
```

**Component:**

```tsx
function Settings() {
  const { lang, setLang } = useI18n();
  const [sound, setSound] = useState(() => {
    try {
      return localStorage.getItem('hush.sound') !== 'off';
    } catch {
      return true;
    }
  });
  const [calm, setCalm] = useState(() => {
    try {
      return localStorage.getItem('hush.calm') === 'on' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    try {
      localStorage.setItem('hush.sound', next ? 'on' : 'off');
    } catch {}
  };

  const toggleCalm = () => {
    const next = !calm;
    setCalm(next);
    document.body.classList.toggle('calm', next);
    try {
      localStorage.setItem('hush.calm', next ? 'on' : 'off');
    } catch {}
  };

  return (
    <div class="settings">
      <Toggle label="Sound" checked={sound} onChange={toggleSound} />
      <Toggle label="Calm mode" checked={calm} onChange={toggleCalm} />
      <Select label="Language" value={lang} options={['en', 'hi']} onChange={setLang} />
    </div>
  );
}
```

Calm mode applies `body.calm` class, which disables animations via CSS:

```css
body.calm *, body.calm *::before, body.calm *::after {
  animation: none !important;
  transition: none !important;
}
```

Also respect `@media (prefers-reduced-motion: reduce)`:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }
}
```

### Offline PWA (FR7)

**vite-plugin-pwa configuration (vite.config.ts):**

```ts
import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  plugins: [
    preact(),
    ...(mode === 'phone' ? [basicSsl()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: 'HUSH',
        short_name: 'HUSH',
        description: 'A ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound: no internet, no app, no accounts.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#050605',
        theme_color: '#050605',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/icon.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{svg,woff2,woff,png,wasm,js,css,html}']
      }
    })
  ],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: { main: 'index.html', killTest: 'spikes/kill-test.html' },
    },
  },
  test: {
    include: ['tests/**/*.test.ts', 'examples/**/*.test.ts'],
    testTimeout: 30_000,
  },
}));
```

**index.html (no manual manifest link):**

```html
<link rel="icon" type="image/svg+xml" href="icons/favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
<link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon.png">
<meta name="theme-color" content="#050605">
```

The plugin automatically injects the manifest link and service worker registration.

### Title screen

**Component:**

```tsx
function Title({ navigate }: { navigate: (s: Screen) => void }) {
  const { t } = useI18n();
  return (
    <div class="title">
      <h1 class="logo">{t.title}</h1>
      <p class="tagline">{t.tagline}</p>
      <p class="lead">{t.leadText}</p>
      <div class="buttons">
        <button onClick={() => navigate('alone')}>{t.playAlone}</button>
        <button onClick={() => navigate('friends')}>{t.playWithFriends}</button>
      </div>
      <div class="links">
        <a onClick={() => navigate('howto')}>{t.howToPlay}</a>
        <a onClick={() => navigate('explainer')}>{t.howDoesItWork}</a>
      </div>
      <button class="corner" onClick={() => navigate('settings')}>{t.settings}</button>
    </div>
  );
}
```

**CSS:**

Adapt the styles from `spikes/feel.html`. Key points:
- Logo: Cinzel 700, large size (clamp(64px, 22vw, 150px)), green with glow
- Buttons: pill-shaped, 48px min height, green background, shadow
- Calm mode: no animations on logo or buttons

### How to play (4 slides)

**Component:**

```tsx
function HowToPlay({ navigate }: { navigate: (s: Screen) => void }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const slides = t.howToPlaySlides; // [{ emoji, title, text }, ...]

  return (
    <div class="howto">
      <button class="skip" onClick={() => navigate('title')}>Skip</button>
      <div class="slide">
        <div class="emoji">{slides[index].emoji}</div>
        <h2>{slides[index].title}</h2>
        <p>{slides[index].text}</p>
      </div>
      <div class="dots">
        {slides.map((_, i) => <span class={i === index ? 'on' : ''} />)}
      </div>
      <button onClick={() => index < slides.length - 1 ? setIndex(index + 1) : navigate('title')}>
        {index < slides.length - 1 ? t.next : t.start}
      </button>
    </div>
  );
}
```

**Slides:**

1. 👻 "One phone is the Ghost" / "Put it in the middle. It talks to every phone in the room with sound. No internet."
2. 🤫 "One of you is Possessed" / "The Ghost secretly picks a player. Only they know. Everyone else is human."
3. 🧩 "Win the Ghost's challenge" / "Beat a quick challenge to get a clear clue. Fail, and your clue is foggy."
4. 🗳️ "Talk. Accuse. Vote." / "Share clues, call out liars, vote someone out. Only 2 votes before dawn."

### Placeholder screens

**PlayWithFriends.tsx:**

```tsx
function PlayWithFriends({ navigate }: { navigate: (s: Screen) => void }) {
  const { t } = useI18n();
  return (
    <div class="placeholder">
      <h2>{t.playWithFriends}</h2>
      <p>{t.multiplayerComingSoon}</p>
      <button onClick={() => navigate('title')}>{t.back}</button>
    </div>
  );
}
```

**PlayAlone.tsx:**

```tsx
function PlayAlone({ navigate }: { navigate: (s: Screen) => void }) {
  const { t } = useI18n();
  return (
    <div class="placeholder">
      <h2>{t.playAlone}</h2>
      <p>Play alone screen. Spec 06-play-alone fills this.</p>
      <button onClick={() => navigate('title')}>{t.back}</button>
    </div>
  );
}
```

## Test strategy

### i18n key parity test (TR1)

Use `fast-check` to generate all keys from `en`, then assert each exists in `hi` with matching structure. Test that arrays have equal lengths, objects have matching keys, and no string is empty.

```ts
// tests/ui/R37.i18n-keys.prop.test.ts
import { test, expect } from 'vitest';
import fc from 'fast-check';
import { en } from '../../src/ui/i18n/en';
import { hi } from '../../src/ui/i18n/hi';

test('R37: every key in en exists in hi with matching structure', () => {
  function checkKeys(enObj: any, hiObj: any, path: string = '') {
    for (const key of Object.keys(enObj)) {
      expect(hiObj, `missing key at ${path}.${key}`).toHaveProperty(key);
      const enVal = enObj[key];
      const hiVal = hiObj[key];
      if (typeof enVal === 'string') {
        expect(hiVal, `empty string at ${path}.${key}`).toBeTruthy();
      } else if (Array.isArray(enVal)) {
        expect(Array.isArray(hiVal), `not array at ${path}.${key}`).toBe(true);
        expect(hiVal.length, `array length mismatch at ${path}.${key}`).toBe(enVal.length);
      } else if (typeof enVal === 'object') {
        checkKeys(enVal, hiVal, `${path}.${key}`);
      }
    }
  }
  checkKeys(en, hi);
});
```

### Ghost error logic test (TR2)

Test the pure `ghostError` function with all 6 kinds in both languages. Assert non-empty line, explanation, and button.

```ts
// tests/ui/R33.ghost-errors.test.ts
import { test, expect } from 'vitest';
import { ghostError, type GhostErrorKind } from '../../src/ui/ghost-errors';
import { en } from '../../src/ui/i18n/en';
import { hi } from '../../src/ui/i18n/hi';

const kinds: GhostErrorKind[] = ['micBlocked', 'soundOff', 'nobodyJoined', 'offlineFirstLoad', 'noWebAudio', 'noWebGL'];

test.each(kinds)('R33: ghostError returns non-empty strings for %s in English', (kind) => {
  const result = ghostError(en, kind);
  expect(result.line).toBeTruthy();
  expect(result.explanation).toBeTruthy();
  expect(result.button).toBeTruthy();
});

test.each(kinds)('R33: ghostError returns non-empty strings for %s in Hindi', (kind) => {
  const result = ghostError(hi, kind);
  expect(result.line).toBeTruthy();
  expect(result.explanation).toBeTruthy();
  expect(result.button).toBeTruthy();
});
```

### Settings logic test (TR3)

Test the pure `loadSettings` function with different localStorage values and `prefersReducedMotion`.

```ts
// tests/ui/R37.settings.test.ts
import { test, expect } from 'vitest';
import { loadSettings } from '../../src/ui/settings';

test('R37: default settings', () => {
  const get = () => null;
  const settings = loadSettings(get, false);
  expect(settings.language).toBe('en');
  expect(settings.sound).toBe(true);
  expect(settings.calm).toBe(false);
});

test('R37: saved language is loaded', () => {
  const get = (k: string) => k === 'hush.language' ? 'hi' : null;
  const settings = loadSettings(get, false);
  expect(settings.language).toBe('hi');
});

test('R37: unknown language falls back to en', () => {
  const get = (k: string) => k === 'hush.language' ? 'unknown' : null;
  const settings = loadSettings(get, false);
  expect(settings.language).toBe('en');
});

test('R37: calm mode is on when prefersReducedMotion is true', () => {
  const get = () => null;
  const settings = loadSettings(get, true);
  expect(settings.calm).toBe(true);
});
```

## Open questions

1. **Should the Ghost lines in R33 be in i18n strings, or hardcoded in English only?**  
   → Put them in i18n strings so Hindi users see Hindi errors.

2. **Should the explainer cards animate (slide in, fade)?**  
   → Yes, but respect calm mode. Use a CSS animation that is disabled by `body.calm`.

3. **Where should the Settings button appear on the Title screen?**  
   → Top-right corner as a small button, or as a link below the main buttons. Use "⚙️ Settings" or just the emoji.

## Implementation notes

- Keep the prototype's look and feel (dark background, green glow, Cinzel for headings, Inter for body), but write fresh code.
- Do not copy-paste from `spikes/feel.html`. Use it as a visual reference only.
- Use `preact/hooks` (`useState`, `useEffect`) for state management within components.
- The `navigate` function is passed down from `<App />` to child screens. It just calls `setScreen(newScreen)`.
- Fonts are already installed, just import them at the top of `main.tsx` or `theme.css`.
