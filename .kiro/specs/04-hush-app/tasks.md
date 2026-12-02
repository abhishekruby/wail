# Tasks: 04-hush-app

Each task is numbered and specifies the files it touches and the requirement it covers. Do not implement any task.

---

## 1. Set up theme and global styles ✅

**Files:** `src/ui/theme.css`  
**Requirement:** FR6 (HUSH branding and look), FR8 (accessibility)

Create `src/ui/theme.css` with:
- CSS custom properties: `--bg`, `--green`, `--green-dim`, `--text`, `--muted`, `--candle`, `--red`, `--panel`, `--line`, `--display`, `--font`
- Global body styles: `background: var(--bg); color: var(--text); font: 16px/1.45 var(--font);`
- Calm mode rule: `body.calm *, body.calm *::before, body.calm *::after { animation: none !important; transition: none !important; }`
- `@media (prefers-reduced-motion: reduce)` rule: same as calm mode
- Safe area insets for notched devices: `padding: env(safe-area-inset-*)`

---

## 2. Update index.html with HUSH branding and icon links ✅

**Files:** `index.html`  
**Requirement:** FR6 (branding, relative paths)

Update `index.html`:
- Change `<title>` to "HUSH"
- Change theme-color meta to `#050605`
- Add favicon links with relative paths:
  - `<link rel="icon" type="image/svg+xml" href="icons/favicon.svg">`
  - `<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">`
  - `<link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon.png">`
- Keep `<div id="app"></div>` and the script tag
- Do NOT add a manifest link (vite-plugin-pwa injects it)

---

## 3. Configure vite-plugin-pwa with generated manifest ✅

**Files:** `vite.config.ts`  
**Requirement:** FR7 (offline PWA), FR6 (relative paths)

Update `vite.config.ts`:
- Import `VitePWA` from `'vite-plugin-pwa'` (already installed, do NOT run npm)
- Add `VitePWA({ ... })` to plugins array with:
  - `registerType: 'autoUpdate'`
  - `injectRegister: 'auto'`
  - `manifest`: object with name "HUSH", short_name "HUSH", description, `start_url: './'`, `scope: './'`, display "standalone", background_color and theme_color `#050605`
  - `manifest.icons`: array with:
    - `icons/icon-192.png` (192x192, purpose "any")
    - `icons/icon-512.png` (512x512, purpose "any")
    - `icons/icon.svg` (sizes "512x512", purpose "maskable")
  - `workbox.globPatterns: ['**/*.{svg,woff2,woff,png,wasm,js,css,html}']`
- Keep existing `build.rollupOptions.input` for `spikes/kill-test.html`

---

## 4. Create i18n Strings type and English strings ✅

**Files:** `src/ui/i18n/en.ts`  
**Requirement:** FR2 (internationalization)

Create `src/ui/i18n/en.ts` with:
- Exported `Strings` interface defining all fields (string, readonly arrays of objects, error objects)
- Exported `en` constant typed as `Strings` with keys:
  - `title`, `tagline`, `leadText`, `playAlone`, `playWithFriends`, `howToPlay`, `howDoesItWork`, `settings`, `next`, `back`, `start`, `skip`, `gotIt`, `sound`, `calmMode`, `language`, `multiplayerComingSoon`
  - `howToPlaySlides`: array of 4 objects with `emoji`, `title`, `text`
  - `explainerCards`: array of 5 objects with `emoji`, `title`, `text` (frames, whitening/CRC, repeats, per-player keys, why sound)
  - 6 error objects: `errorMicBlocked`, `errorSoundOff`, `errorNobodyJoined`, `errorOfflineFirstLoad`, `errorNoWebAudio`, `errorNoWebGL`, each with `line`, `explanation`, `button`
- Use the playful Ghost lines from FR3.3 for errors

---

## 5. Create Hindi strings with natural translations ✅

**Files:** `src/ui/i18n/hi.ts`  
**Requirement:** FR2 (internationalization)

Create `src/ui/i18n/hi.ts` with:
- Import `Strings` type from `./en`
- Export `hi` constant typed as `Strings`
- Same structure as `en`, all keys identical
- Write natural, short, everyday Devanagari Hindi for all strings (not machine-translated)
- Use the same emoji in `howToPlaySlides` and `explainerCards`
- Translate Ghost error lines, explanations, and buttons to natural Hindi

---

## 6. Create i18n context and hook ✅

**Files:** `src/ui/i18n/use-i18n.ts`  
**Requirement:** FR2 (internationalization)

Create `src/ui/i18n/use-i18n.ts` with:
- `I18nContext` using `createContext` from `preact`
- `I18nProvider` component that:
  - Loads the saved language from `localStorage.getItem('hush.language')`, defaulting to 'en'
  - Provides `{ lang: 'en' | 'hi', t: Strings, setLang: (l: 'en' | 'hi') => void }`
  - `setLang` saves to localStorage with key `hush.language`
- `useI18n()` hook that calls `useContext(I18nContext)`

---

## 7. Create ghost-errors pure logic module ✅

**Files:** `src/ui/ghost-errors.ts`  
**Requirement:** FR3 (Ghost-voiced errors, R33), TR2

Create `src/ui/ghost-errors.ts` with:
- Import `Strings` type from `./i18n/en`
- Export `GhostErrorKind` type: `'micBlocked' | 'soundOff' | 'nobodyJoined' | 'offlineFirstLoad' | 'noWebAudio' | 'noWebGL'`
- Export pure function `ghostError(t: Strings, kind: GhostErrorKind): { line: string; explanation: string; button: string }` that returns the matching error object from `t`

---

## 8. Create settings pure logic module ✅

**Files:** `src/ui/settings.ts`  
**Requirement:** FR5 (settings), TR3

Create `src/ui/settings.ts` with:
- Export `Settings` interface: `{ sound: boolean; calm: boolean; language: 'en' | 'hi' }`
- Export pure function `loadSettings(get: (k: string) => string | null, prefersReducedMotion: boolean): Settings` that:
  - Returns `sound: true` unless `get('hush.sound')` is 'off'
  - Returns `calm: true` if `get('hush.calm')` is 'on' OR `prefersReducedMotion` is true
  - Returns `language: 'hi'` if `get('hush.language')` is 'hi', otherwise 'en'
- Export pure function `isCalm(settings: Settings): boolean` that returns `settings.calm`

---

## 9. Create App component with routing ✅

**Files:** `src/ui/App.tsx`  
**Requirement:** FR1 (app shell and routing)

Create `src/ui/App.tsx` with:
- State: `const [screen, setScreen] = useState<Screen>('title')` where `Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer'`
- Render all screen components, each wrapped in a `<div class="layer">` with CSS class `on` when `screen === 'currentScreen'`
- Pass `navigate={(s: Screen) => setScreen(s)}` to each screen as a prop
- Wrap in `<I18nProvider>` from `use-i18n.ts`

---

## 10. Update main.tsx to render App and import fonts ✅

**Files:** `src/main.tsx`  
**Requirement:** FR6 (fonts)

Update `src/main.tsx`:
- Import `'@fontsource/cinzel/400.css'`, `'@fontsource/cinzel/700.css'`, `'@fontsource/inter/400.css'`, `'@fontsource/inter/600.css'`, `'@fontsource/inter/700.css'`
- Import `'./ui/theme.css'`
- Import `App` from `'./ui/App'`
- Replace placeholder with `render(<App />, document.getElementById('app')!)`

---

## 11. Create Title screen ✅

**Files:** `src/ui/Title.tsx`  
**Requirement:** FR1 (app shell)

Create `src/ui/Title.tsx` with:
- Logo (`<h1 class="logo">{t.title}</h1>`)
- Tagline (`<p class="tagline">{t.tagline}</p>`)
- Lead text (`<p class="lead">{t.leadText}</p>`)
- Two main buttons: Play alone, Play with friends (each calls `navigate('alone')` or `navigate('friends')`)
- Two links: How to play, How does the Ghost talk? (each calls `navigate('howto')` or `navigate('explainer')`)
- Settings button (top-right corner, calls `navigate('settings')`)

CSS classes to match design reference in `spikes/feel.html`.

---

## 12. Create How to play screen ✅

**Files:** `src/ui/HowToPlay.tsx`  
**Requirement:** FR1 (app shell)

Create `src/ui/HowToPlay.tsx` with:
- State: `const [index, setIndex] = useState(0)`
- Render slide at `t.howToPlaySlides[index]` with emoji, title, text
- Dots indicator showing which slide is active
- Next button: advances index, navigates to 'title' on last slide
- Skip button: navigates to 'title' immediately

---

## 13. Create Settings screen ✅

**Files:** `src/ui/Settings.tsx`  
**Requirement:** FR5 (settings)

Create `src/ui/Settings.tsx` with:
- Three controls:
  - Sound toggle (saves to `localStorage` with key `hush.sound`)
  - Calm mode toggle (saves to `localStorage` with key `hush.calm`, applies `body.calm` class)
  - Language selector (dropdown or buttons for 'en' and 'hi', calls `setLang` from `useI18n()`)
- Each control reads from localStorage on mount (use `loadSettings` function for initial state)
- Calm mode toggle also checks `matchMedia('(prefers-reduced-motion: reduce)')`
- Back button: navigates to 'title'

---

## 14. Create How does the Ghost talk? explainer ✅

**Files:** `src/ui/HowItWorks.tsx`  
**Requirement:** FR4 (explainer, R34)

Create `src/ui/HowItWorks.tsx` with:
- State: `const [index, setIndex] = useState(0)`
- Render card at `t.explainerCards[index]` with emoji, title, text
- Dots indicator
- Back button (if index > 0): `setIndex(index - 1)`
- Next button: advances index, navigates to 'title' on last card
- Skip button: navigates to 'title' immediately

---

## 15. Create PlayWithFriends placeholder ✅

**Files:** `src/ui/PlayWithFriends.tsx`  
**Requirement:** FR1 (app shell)

Create `src/ui/PlayWithFriends.tsx` with:
- Heading: `{t.playWithFriends}`
- Paragraph: `{t.multiplayerComingSoon}`
- Back button: navigates to 'title'

---

## 16. Create PlayAlone placeholder ✅

**Files:** `src/ui/PlayAlone.tsx`  
**Requirement:** FR1 (app shell)

Create `src/ui/PlayAlone.tsx` with:
- Heading: `{t.playAlone}`
- Paragraph: "Play alone screen. Spec 06-play-alone fills this."
- Back button: navigates to 'title'

---

## 17. Create GhostError component ✅

**Files:** `src/ui/GhostError.tsx`  
**Requirement:** FR3 (Ghost-voiced errors, R33)

Create `src/ui/GhostError.tsx` with:
- Props: `{ line: string; explanation: string; buttonLabel: string; onAction: () => void }`
- Render:
  - `<p class="ghost-line">{line}</p>`
  - `<p class="explanation">{explanation}</p>`
  - `<button onClick={onAction}>{buttonLabel}</button>`
- CSS: ghost-line uses display font, large size, green color with glow (see design.md)

---

## 18. Add screen routing CSS ✅

**Files:** `src/ui/theme.css`  
**Requirement:** FR1 (screen routing)

Add CSS for `.layer` class:
- `position: fixed; inset: 0; z-index: 5;`
- `opacity: 0; visibility: hidden;`
- `transition: opacity 0.6s ease, visibility 0s linear 0.6s;`
- When `.layer.on`: `opacity: 1; visibility: visible; transition: opacity 0.6s ease;`

---

## 19. Add button and interactive element styles ✅

**Files:** `src/ui/theme.css`  
**Requirement:** FR8 (accessibility)

Add CSS for buttons and interactive elements:
- `.btn`: pill-shaped, 48px min-height, green background, font-weight 700, cursor pointer
- `:active` state: `transform: scale(0.97)`
- `:focus-visible`: `outline: 3px solid var(--candle); outline-offset: 3px;`
- `:disabled`: `opacity: 0.4`
- Minimum tap target: 48px width and height

---

## 20. Add typography and layout styles ✅

**Files:** `src/ui/theme.css`  
**Requirement:** FR6 (branding), FR8 (accessibility)

Add CSS for:
- `.logo`: Cinzel 700, large size (clamp(64px, 22vw, 150px)), green color, text-shadow glow
- `.tagline`: Cinzel 400, 15px, letter-spacing 0.28em, uppercase, green
- `.lead`: 18px, max-width 30ch
- `.ghost-line`: Cinzel 700, clamp(24px, 6vw, 32px), green with glow
- Contrast: ensure WCAG AA (4.5:1 for body, 3:1 for large text)

---

## 21. Add slide and card styles ✅

**Files:** `src/ui/theme.css`  
**Requirement:** FR1 (How to play), FR4 (explainer)

Add CSS for:
- `.slide`, `.card`: flex column, centered, gap 12px
- `.emoji`: large font-size (72px), drop-shadow glow
- `.dots`: flex row, gap 8px; each dot is a circle, 9px, background #2c3a30, active dot is green
- Animation: slide-in (`@keyframes rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }`)
- Respect calm mode: `body.calm .slide, body.calm .card { animation: none; }`

---

## 22. Add placeholder screen styles ✅

**Files:** `src/ui/theme.css`  
**Requirement:** FR1 (placeholders)

Add CSS for:
- `.placeholder`: centered text, flex column, gap 16px, padding 24px

---

## 23. Add settings screen styles ✅

**Files:** `src/ui/theme.css`  
**Requirement:** FR5 (settings)

Add CSS for:
- `.settings`: flex column, gap 16px, centered
- Toggle switches: custom styled checkbox with a sliding indicator
- Select dropdown: custom styled or native `<select>` with consistent font and color

---

## 24. Write i18n key parity test ✅

**Files:** `tests/ui/R37.i18n-keys.prop.test.ts`  
**Requirement:** TR1 (i18n key parity, R37)

Create property test using `fast-check` that:
- Asserts every key in `en` exists in `hi` with matching structure (deep check)
- Checks that all string fields are non-empty
- Checks that all arrays have equal lengths
- Fails if a key is missing or if structure mismatches

Use recursive key checking as shown in design.md test strategy.

---

## 25. Write ghost-errors logic test ✅

**Files:** `tests/ui/R33.ghost-errors.test.ts`  
**Requirement:** TR2 (Ghost error logic, R33)

Create unit tests:
- Test all 6 `GhostErrorKind` values in both English and Hindi
- For each, call `ghostError(t, kind)` and assert returned object has non-empty `line`, `explanation`, `button`
- Use `test.each` pattern as shown in design.md test strategy

---

## 26. Write settings logic test ✅

**Files:** `tests/ui/R37.settings.test.ts`  
**Requirement:** TR3 (settings logic, R37)

Create unit tests for `loadSettings` function:
- Test default settings (no saved values, prefersReducedMotion false): language 'en', sound true, calm false
- Test saved language 'hi' is loaded
- Test unknown language value falls back to 'en'
- Test calm mode is on when prefersReducedMotion is true
- All tests run in Node without DOM

---

## 27. Run typecheck and ensure no errors

**Files:** All TypeScript files  
**Requirement:** NFR3 (TypeScript strict)

Run `npm run typecheck` and ensure no errors. Fix any type errors in components, i18n, or tests.

---

## 28. Test PWA manifest and service worker (manual, done by reviewer)

**Manual check by reviewer:**
- Build the app: `npm run build`
- Serve the built app: `npm run preview`
- Open in Chrome, check DevTools > Application > Manifest (should show HUSH manifest with relative icon paths)
- Check DevTools > Application > Service Workers (should show registered worker)
- Reload the page, then go offline (airplane mode or DevTools network offline), reload again
- Assert the app still loads and shows the Title screen

---

## 29. Accessibility audit (manual, done by reviewer)

**Manual check by reviewer:**
- Run Lighthouse accessibility audit in Chrome DevTools
- Assert WCAG AA contrast on all text
- Assert focus rings are visible on all interactive elements
- Assert minimum tap target size (48px)
- Test keyboard navigation (Tab through buttons, Enter to activate)
- Test with screen reader (VoiceOver on macOS or TalkBack on Android)

---

## Summary

29 tasks total. Tasks 1–27 are implementation and automated tests. Tasks 28–29 are manual checks done by the reviewer, not by the agent.

Dependencies:
- Tasks 4–8 (i18n and pure logic) must be done before tasks 9–17 (screens that use them)
- Task 1 (theme.css) must be done before tasks 18–23 (CSS for specific screens)
- Task 3 (vite-plugin-pwa) must be done before task 28 (manual PWA test)
- Tasks 24–26 are tests that depend on their corresponding implementation tasks

Do not implement any task. This document is the plan.

## 30. Fix: Keep "HUSH" brand name in all languages ✅

**Files:** `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`  
**Requirement:** FR2 (internationalization), FR9 (polish after play-test)

The title "HUSH" SHALL stay as "HUSH" in every language. Remove `title` from the `Strings` interface and both string files, or set `hi.title = "HUSH"`. The brand name is not translated.

---

## 31. Fix: Hindi typography in theme.css ✅

**Files:** `src/ui/theme.css`, `src/main.tsx` or `src/ui/App.tsx`  
**Requirement:** FR2 (internationalization), FR9 (polish after play-test)

Set `document.documentElement.lang` to the chosen language whenever it changes. In `theme.css`, under `:lang(hi)`, apply `letter-spacing: 0` and `text-transform: none` to `.tagline`, headings, and buttons. Letter-spacing breaks Devanagari letters apart.

---

## 32. Fix: Make settings toggles accessible ✅

**Files:** `src/ui/Settings.tsx`  
**Requirement:** FR8 (accessibility), FR9 (polish after play-test)

Each toggle SHALL be a `<button role="switch" aria-checked>` or a native checkbox with its visible label. Ensure 48 px minimum tap targets. Currently toggles are invisible to screen readers.

---

## 33. Add language toggle on Title screen ✅

**Files:** `src/ui/Title.tsx`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`  
**Requirement:** FR2.6 (language on title screen), FR9 (polish after play-test)

Add a small EN | हिं toggle on the Title screen (top-left, opposite the settings gear). It SHALL call `setLang` from `useI18n()`. Add `aria-label="Language"` (or the Hindi equivalent).

---

## 34. Reduce precache size: drop woff fonts ✅

**Files:** `vite.config.ts`  
**Requirement:** FR7 (offline PWA), FR9 (polish after play-test)

In `vite.config.ts` workbox `globPatterns`, drop `"woff"` and keep only `woff2`. Old-format font copies should not be cached.

---

## 35. Add "Hear the Ghost" live demo on explainer ✅

**Files:** `src/ui/HowItWorks.tsx`, `src/app/explainer-demo.ts`, `tests/app/R34.explainer-demo.test.ts`, `src/ui/theme.css`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`  
**Requirement:** FR10 (live explainer, R34)

On the explainer Frames card (index 0), add a "Hear the Ghost" button. When tapped:
1. Turn a short word ("boo" in English, "भूत" in Hindi) into a real frame using `src/protocol` and `src/pipeline` (same path as `examples/hello-sound.test.ts`: `splitPayload`, `resaltFrame`)
2. Encode with `GgwaveModem`
3. Play the waveform through Web Audio (respect the Sound setting: if sound is off, skip playback but still draw and decode)
4. Draw the whole waveform on canvas with min/max per pixel column (canvas CSS width × devicePixelRatio), with candle-coloured playhead moving via requestAnimationFrame + AudioContext.currentTime while audio plays (only when sound is on and calm mode is off); calm mode draws once without playhead
5. Show structured frames with label (Frame 1 · manifest, Frame 2 · data), salt/body/CRC-16 in three theme colours (candle/green-dim/red), one-line legend, readable at 375 px with no horizontal scroll
6. Feed the samples into a second `GgwaveModem`, decode and reassemble
7. Show "Decoded: boo ✓" if successful

The non-DOM logic SHALL live in `src/app/explainer-demo.ts` (pure: word → {samples, sampleRate, frames: DemoFrame[], decoded}). Write a test `tests/app/R34.explainer-demo.test.ts` that round-trips "boo" and "भूत" through the real modem and checks structured frames (at least 2 frames, labels manifest then data, salt 2 hex chars, crc16 two bytes as hex).

Completed: waveform drawing with playhead animation, structured frame display with colour-coded bytes, test assertions updated to check frames field instead of frameHex, i18n strings added for frame labels.

**Additional fix (Dec 2):** Canvas width feedback loop fixed (was 33,554,432 px). Root cause: `.slide` with `align-items:center` and only `max-width` caused `.demo-section` to shrink to canvas size. Fixed:
1. `.slide { width: min(360px, 100%); }` and `.demo-section { align-self: stretch; width: 100%; min-width: 0; }`
2. `drawWaveform` uses `Math.round(Math.min(canvas.parentElement.clientWidth, 360))` independent of canvas size; sets canvas dimensions only if changed; uses `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` instead of `ctx.scale` to prevent accumulation
3. Playhead calculation uses same width logic
4. `.frame-bytes { font: 13px/1.5 ui-monospace, monospace; overflow-wrap: anywhere; word-break: break-all; text-align: left; }` and `.frame-list { width: 100%; min-width: 0 }`
5. Frame legend colorized: `.frame-salt { color: var(--candle) }`, `.frame-body { color: var(--text) }`, `.frame-crc { color: var(--green) }`, matching words in legend with colored spans

Rules:
- Only touch the files this task names
- TypeScript strict, no `any` without a comment
- `a[i]!` for in-range reads
- fast-check options go as the second argument of `fc.assert`; use `fc.asyncProperty` with `await` for async
- Import from the file that defines a symbol; `export type` for types
- Never import from `spikes/`
- No new dependency
- No scratch files, do not run commands

---

## 36. Fix: PWA update flow to prevent stale cache after deploy ✅

**Files:** `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, `src/ui/game-active.ts`, `src/ui/PlayAlone.tsx`, `src/ui/GhostScreen.tsx`, `src/ui/PlayerScreen.tsx`, `.kiro/specs/04-hush-app/requirements.md`, `.kiro/specs/04-hush-app/tasks.md`  
**Requirement:** FR7.6 (offline PWA update flow)

After a deploy, browsers that visited before see the OLD app from the service worker cache on the first load and only see the new version after a second reload. Fix with vite-plugin-pwa's own update flow:

1. `vite.config.ts`: keep `registerType: 'autoUpdate'`, set `injectRegister: false`, and add `workbox: { ...existing, clientsClaim: true, skipWaiting: true, cleanupOutdatedCaches: true }`.
2. `src/main.tsx`: import `{ registerSW }` from `'virtual:pwa-register'` and call `registerSW({ immediate: true })` so a new service worker takes over and the page reloads itself once when an update is found; also call the returned update function every 60 minutes while the page is open. Do not reload while a game is running: export a small flag from `src/ui/game-active.ts` (`setGameActive(boolean)`, `isGameActive()`) set by PlayAlone, GhostScreen and PlayerScreen on mount/unmount; when an update is ready during a game, wait until the game screen unmounts, then reload.
3. `tsconfig.json`: add `'vite-plugin-pwa/client'` to `compilerOptions.types` so the virtual module type-checks.
4. Add this as FR7.6 in `.kiro/specs/04-hush-app/requirements.md` and as a new numbered task (done) in its `tasks.md`.

---
