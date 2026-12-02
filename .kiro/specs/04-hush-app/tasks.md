# Tasks: 04-hush-app

Each task is numbered and specifies the files it touches and the requirement it covers. Do not implement any task.

**Audio start reliability (Dec 3, 2026):** resumeAudio() must be called synchronously inside the click handler for Play alone (and Be the Ghost / Join in multiplayer), not in a useEffect after navigation. Browsers that require audio to start inside user activation (iPhone Safari) will hang on the loading screen if audio starts late. Fix: call resumeAudio() at the start of the click handler before navigate(). Add a fallback "Tap to wake the Ghost" button on PlayAlone (and GhostScreen/PlayerScreen) if the AudioContext is still 'suspended' 1500 ms after mount (never hang, always give the user a way to continue).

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


## 37. Replace emoji with inline SVG icon set ✅

**Files:** `src/ui/icons.ts`, `src/ui/Title.tsx`, `src/ui/PlayWithFriends.tsx`, `src/ui/HushOverlay.tsx`, `src/ui/Actions.tsx`, `src/ui/HowToPlay.tsx`, `src/ui/HowItWorks.tsx`, `src/ui/ChallengeScreen.tsx`, `src/ui/GhostScreen.tsx`, `src/ui/PlayerScreen.tsx`, `src/ui/PlayAlone.tsx`, `src/ui/theme.css`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`  
**Requirement:** FR11 (consistent icon set), FR6 (branding), FR8 (accessibility)

Emoji used as UI art (🫵 🛡️ 📜 🕯️ 📦 🤫 👻 🚪 ⚙️ 🎭 🤐 🔮 🔁 📡 👁 🏆 🌑 ✨ ✅ 🧩 🗳️ 🧠 ☾ ✶ ☉ ✦) look cheap and differ per phone. Replace **every emoji used as UI art** with inline SVG icons built with Preact's `h()`, single-stroke style, `currentColor`, matching haunted-ui steering.

**What to change:**

1. **Create `src/ui/icons.ts`:** Export icon functions (each returns a Preact VNode built with `h('svg', { ... }, h('path', { d: '...' }))`):
   - `SettingsIcon`: gear/cog (⚙️ replacement in Title)
   - `GhostIcon`: simple ghost shape (👻 replacement for Be the Ghost button in PlayWithFriends, slide 1 in HowToPlay)
   - `HushIcon`: finger-to-lips/silence gesture (🤫 replacement for Join button in PlayWithFriends, slide 2 in HowToPlay)
   - `AccuseIcon`: pointing hand (🫵 replacement in Actions, i18n strings)
   - `DefendIcon`: shield (🛡️ replacement in Actions, i18n strings)
   - `ShareIcon`: scroll/document (📜 replacement in Actions, i18n strings)
   - `FakeIcon`: theatrical mask (🎭 replacement in i18n strings)
   - `CandleIcon`: candle flame (🕯️ replacement in GhostScreen, PlayerScreen, PlayAlone loading states)
   - `PackageIcon`: box/frame (📦 replacement in HowItWorks card 1, i18n strings)
   - `DoorIcon`: door (🚪 replacement in ChallengeScreen KnocksPlay)
   - `BlackoutIcon`: dark circle or eclipse (🌑 replacement in i18n event labels)
   - `TruthIcon`: sparkle or star (✨ replacement in i18n event labels)
   - `DoubleIcon`: crystal ball or orb (🔮 replacement in i18n event labels)
   - `SilenceIcon`: closed mouth or zipper (🤐 replacement in i18n event labels)
   - `LockIcon`: padlock (🔑 replacement in HowItWorks card 4, used by spec 06 task 33)
   - `CheckIcon`: checkmark (✅ replacement in HowItWorks card 2)
   - `RepeatIcon`: circular arrows (🔁 replacement in HowItWorks card 3)
   - `SignalIcon`: broadcast waves (📡 replacement in HowItWorks card 5)
   - `PuzzleIcon`: puzzle piece (🧩 replacement in HowToPlay slide 3)
   - `VoteIcon`: ballot box (🗳️ replacement in HowToPlay slide 4)
   - `MoonIcon`: crescent moon (☾ replacement in ChallengeScreen runes)
   - `StarIcon`: 4-point star (✶ replacement in ChallengeScreen runes)
   - `SunIcon`: sun/circle with rays (☉ replacement in ChallengeScreen runes)
   - `SparkleIcon`: small 4-point sparkle (✦ replacement in ChallengeScreen runes)
   
   Each icon: `viewBox="0 0 24 24"`, `width={props.size ?? 20}`, `height={props.size ?? 20}`, `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, `aria-hidden="true"`. Use simple, recognizable paths (reference: Lucide or Feather icon style).

2. **Update `src/ui/Title.tsx`:** Replace ⚙️ emoji text with `<SettingsIcon size={20} />` in settings button.

3. **Update `src/ui/PlayWithFriends.tsx`:** Replace 👻 and 🤫 emoji text in buttons with `<GhostIcon size={20} />` and `<HushIcon size={20} />`.

4. **Update `src/ui/HushOverlay.tsx`:** Remove 🤫 emoji from title if present; center content (`.hush-content { display: flex; flex-direction: column; align-items: center; gap: 16px; max-width: 400px; }`).

5. **Update `src/ui/Actions.tsx`:** Replace 🫵 🛡️ 📜 🎭 emoji text with icons: `<AccuseIcon />`, `<DefendIcon />`, `<ShareIcon />`, `<FakeIcon />`. Use `.chip { display: flex; align-items: center; gap: 6px; }` so icon sits before text.

6. **Update `src/ui/HowToPlay.tsx`:** Replace slide emoji with icons: 👻 → `<GhostIcon size={72} />`, 🤫 → `<HushIcon size={72} />`, 🧩 → `<PuzzleIcon size={72} />`, 🗳️ → `<VoteIcon size={72} />`.

7. **Update `src/ui/HowItWorks.tsx`:** Replace explainer card emoji with icons: 📦 → `<PackageIcon size={72} />`, ✅ → `<CheckIcon size={72} />`, 🔁 → `<RepeatIcon size={72} />`, 🔑 → `<LockIcon size={72} />`, 📡 → `<SignalIcon size={72} />`.

8. **Update `src/ui/ChallengeScreen.tsx`:** Replace 🚪 emoji in `KnocksPlay` with `<DoorIcon size={96} />`. Replace runes array `['☾', '✶', '☉', '✦']` with icons: `[MoonIcon, StarIcon, SunIcon, SparkleIcon]` (render with `{h(runes[i], { size: 72 })}`). Leave 👻 emoji in `CatchPlay` (the spirits are part of gameplay, not UI art).

9. **Update `src/ui/GhostScreen.tsx`:** Replace 🕯️ emoji in loading candle with `<CandleIcon size={24} />` and in candle-num with `<CandleIcon size={16} />`.

10. **Update `src/ui/PlayerScreen.tsx`:** Replace 🕯️ emoji in loading candle and waiting candle with `<CandleIcon size={24} />`.

11. **Update `src/ui/PlayAlone.tsx`:** Replace 🕯️ emoji in loading candle with `<CandleIcon size={24} />`.

12. **Update `src/ui/i18n/en.ts` and `src/ui/i18n/hi.ts`:** 
    - Remove emoji from all action strings: `sayAccuse`, `sayDefend`, `sayShare`, `sayFake` (icons render in Actions component now)
    - Remove emoji from all event labels: `eventBlackout`, `eventTruth`, `eventDouble`, `eventSilence`
    - Remove emoji from all explainer card titles in `explainerCards` array
    - Remove emoji from all HowToPlay slide titles in `howToPlaySlides` array

13. **Update `src/ui/theme.css`:** Adjust `.chip` and button icon alignment if needed. Add `.hush-content` centering rule if missing.

**Files touched:**
- `src/ui/icons.ts`: created (24 icons)
- `src/ui/Title.tsx`: settings button emoji → SettingsIcon
- `src/ui/PlayWithFriends.tsx`: button emoji → GhostIcon, HushIcon
- `src/ui/HushOverlay.tsx`: center content (CSS)
- `src/ui/Actions.tsx`: chip emoji → icons
- `src/ui/HowToPlay.tsx`: all 4 slide emoji → icons
- `src/ui/HowItWorks.tsx`: all 5 card emoji → icons
- `src/ui/ChallengeScreen.tsx`: door emoji → DoorIcon, runes → icons
- `src/ui/GhostScreen.tsx`: candle emoji → CandleIcon (2 places)
- `src/ui/PlayerScreen.tsx`: candle emoji → CandleIcon (2 places)
- `src/ui/PlayAlone.tsx`: candle emoji → CandleIcon
- `src/ui/i18n/en.ts`: remove emoji from action strings, event labels, explainer cards, HowToPlay slides
- `src/ui/i18n/hi.ts`: remove emoji from action strings, event labels, explainer cards, HowToPlay slides
- `src/ui/theme.css`: `.hush-content` rule, icon alignment

**Strings:** No new strings. Removed emoji prefixes from existing strings.

**Tests:** None (icons are visual; no logic to test).

**Done when:**
- Every emoji listed in the task description is replaced with an icon
- All replaced icons render as inline SVG with `currentColor` stroke
- No emoji remain in UI code or i18n strings as UI art (bot chat lines may still use emoji; UI elements do not)
- HUSH overlay content is centered
- TypeScript strict passes

### 37b. Fix hand-drawn icons with Lucide reference paths ✅

**Files:** `src/ui/icons.ts`, `src/ui/Title.tsx`, `src/ui/theme.css`  
**Requirement:** FR11 (consistent icon set), FR6 (branding)

Browser review (Dec 3): hand-drawn icon paths in `src/ui/icons.ts` are not recognisable (candle looks like a pen, accuse like a hammer, fake like an ice cream, settings like an asterisk, puzzle is broken, ghost and hush are tiny blobs).

**What to change:**

1. **Replace all icon paths in `src/ui/icons.ts` with Lucide reference SVG paths from `docs/assets/lucide/`:**
   - Add comment at top of file: `// Icon paths from Lucide (lucide.dev), ISC licence, see docs/assets/lucide/LICENSE`
   - Mapping (Lucide SVG filename → HUSH icon function name):
     - `hand.svg` → `AccuseIcon`
     - `shield.svg` → `DefendIcon`
     - `scroll-text.svg` → `ShareIcon`
     - `drama.svg` → `FakeIcon`
     - `flame.svg` → `CandleIcon`
     - `ghost.svg` → `GhostIcon`
     - `package.svg` → `PackageIcon`
     - `door-closed.svg` → `DoorIcon`
     - `eclipse.svg` → `BlackoutIcon`
     - `sparkles.svg` → `TruthIcon`
     - `orbit.svg` → `DoubleIcon`
     - `volume-x.svg` → `SilenceIcon`
     - `lock.svg` → `LockIcon`
     - `lock-open.svg` → `UnlockIcon` (new, add it)
     - `check.svg` → `CheckIcon`
     - `moon.svg` → `MoonIcon`
     - `sun.svg` → `SunIcon`
     - `star.svg` → `StarIcon`
     - `puzzle.svg` → `PuzzleIcon`
     - `repeat.svg` → `RepeatIcon`
     - `audio-waveform.svg` → `SignalIcon`
     - `vote.svg` → `VoteIcon`
     - `settings.svg` → `SettingsIcon`
     - `eye.svg` → `EyeIcon` (new, add it)
     - `trophy.svg` → `TrophyIcon` (new, add it)
     - `key-round.svg` → `KeyIcon` (new, add it)
     - `brain.svg` → `BrainIcon` (new, add it)
   - For `HushIcon`: use `volume-x.svg` OR keep a finger-to-lips shape only if it reads clearly (try Lucide first; if volume-x looks wrong for "hush", hand-draw a clear finger-to-lips that is at least 16 px wide)
   - Copy the `<path d="...">` from each Lucide SVG exactly, preserving all path commands
   - Keep all existing icon props: `size`, `className`, `style`, `aria-hidden`
   - **Fix size prop:** currently ignored. Ensure `width={props.size ?? 20}` and `height={props.size ?? 20}` are applied to the `<svg>` element

2. **Fix icon-only button color in `src/ui/Title.tsx`:**
   - `.settings-btn` currently has `color: rgb(0,0,0)`, making the currentColor icon invisible on dark background
   - Add inline style or class: `style={{ color: 'var(--text)' }}` or add `.settings-btn { color: var(--text); }` to `src/ui/theme.css`
   - Apply same fix to language button (`.language-btn`) if it is also affected

3. **Fix icon size in green buttons in `src/ui/theme.css`:**
   - Icons inside `.btn` buttons are too small next to text
   - Add rule: `.btn svg { width: 18px; height: 18px; vertical-align: middle; }`

**Files touched:**
- `src/ui/icons.ts`: replace all paths with Lucide reference paths, add 4 new icons (Unlock, Eye, Trophy, Key, Brain), fix size prop
- `src/ui/Title.tsx`: fix settings button color (and language button if needed)
- `src/ui/theme.css`: fix icon size in green buttons

**Strings:** None.

**Tests:** None (icons are visual; size prop fix is verified by inspection).

**Done when:**
- Every icon path is copied from the matching Lucide SVG in `docs/assets/lucide/`
- Comment at top of `icons.ts` credits Lucide with ISC licence
- Size prop works: icons render at the specified size (not always 24 px)
- Settings and language buttons have `color: var(--text)` so icons are visible
- Icons inside `.btn` green buttons render at 18 px and align with text
- 4 new icons (Unlock, Eye, Trophy, Key, Brain) are exported and available for use
- TypeScript strict passes

---

## 38. Add CSS-only title screen animation and low drone sound ✅

**Follow-up layout fix (Dec 3):**
✅ Title candle flame overlaps "How does the Ghost talk?" link: candle has margin-top 28px so it never covers text.

**Files:** `src/ui/Title.tsx`, `src/ui/theme.css`, `src/ui/sound.ts`  
**Requirement:** FR12 (title feels alive), FR5 (sound setting), FR8 (calm mode)

Today the title screen is static. Add life with CSS where possible, and a subtle ambient sound after the first interaction.

**What to change:**

1. **CSS animations in `src/ui/theme.css` (all respect calm mode and prefers-reduced-motion):**
   - `.logo` already has `breathe` animation (opacity pulse); keep it
   - Add `.candle-flame` class with `flicker` animation: `@keyframes flicker { 0%, 100% { opacity: 1; transform: scaleY(1) translateY(0); } 25% { opacity: 0.92; transform: scaleY(1.08) translateY(-1px); } 50% { opacity: 0.88; transform: scaleY(0.95) translateY(1px); } 75% { opacity: 0.95; transform: scaleY(1.02) translateY(-0.5px); } }`, duration 2.4 s, ease-in-out, infinite
   - Add `.fog` class with `drift` animation: `@keyframes drift { 0% { transform: translateX(0); opacity: 0.08; } 50% { transform: translateX(10px); opacity: 0.12; } 100% { transform: translateX(0); opacity: 0.08; } }`, duration 12 s, ease-in-out, infinite
   - Add `.ghost-eyes` class with `blink` animation: `@keyframes blink { 0%, 90%, 100% { opacity: 0; } 92%, 98% { opacity: 0.6; } }`, duration 8 s, ease-in-out, infinite, random delay per pair
   - Calm mode and prefers-reduced-motion: all three stop (already covered by global calm mode rule)

2. **Update `src/ui/Title.tsx`:**
   - Add decorative elements (CSS pseudo-elements or inline elements):
     - `.candle-flame`: small flickering dot or shape (position absolute, near the logo or at the bottom)
     - `.fog`: semi-transparent radial gradient layer (position absolute, full width, bottom 0, low z-index)
     - `.ghost-eyes`: two small circles (3 px wide each, 12 px apart, positioned randomly in the dark area, opacity starts at 0, blinks occasionally)
   - On first user interaction (any tap or click on the title screen), if sound is enabled, fade in a low ambient drone:
     - Call `lowDrone()` helper (see below), which uses the shared AudioContext from `getAudioCtx()` in `src/ui/sound.ts`
     - Store the drone controller in component state
     - Check settings: if sound is off or calm mode is on, skip the drone entirely
   - **Stop the drone in TWO places:**
     1. Inside each `navigate()` call (before changing screen)
     2. When `App` component's screen prop is not 'title' (useEffect with screen dependency or prop check)
     - Reason: Title component stays mounted when another screen shows (App toggles layer classes), so useEffect cleanup never runs until unmount
   - Use `useState` and `useEffect` to track first interaction and manage audio lifecycle

3. **Add `lowDrone()` helper to `src/ui/sound.ts`:**
   - Export `lowDrone(): { start: () => void; stop: () => void }` that:
     - **Uses the shared AudioContext from `getAudioCtx()`** (iOS limits contexts; never create a new AudioContext here)
     - If `getAudioCtx()` returns null, `start()` and `stop()` are no-ops
     - Creates two OscillatorNodes (55 Hz, 82.5 Hz, both sine waves), a GainNode (initial gain 0)
     - Connects oscillators → gain → masterGain (from the shared context)
     - `start()`: starts oscillators, ramps gain from 0 to 0.03 over 2 seconds
     - `stop()`: ramps gain from current to 0 over 1 second, then stops and disconnects oscillators
     - Returns the two functions
   - **Respects the Sound setting and calm mode:** caller (Title.tsx) checks settings before calling `start()`

4. **CSS structure (in `src/ui/theme.css`):**
   - `.candle-flame`: small circle or teardrop, `background: radial-gradient(circle, var(--candle), transparent)`, width 8 px, height 12 px, position absolute near logo, animated with `flicker`
   - `.fog`: `background: radial-gradient(ellipse at center, rgba(255,255,255,0.03), transparent 70%)`, position absolute bottom 0, width 100%, height 40%, animated with `drift`
   - `.ghost-eyes`: two circles, width 3 px, height 3 px, `background: var(--muted)`, `border-radius: 50%`, position absolute (random top/left in a safe zone), animated with `blink`, staggered animation-delay per pair

**Files touched:**
- `src/ui/theme.css`: candle-flame, fog, ghost-eyes classes and animations
- `src/ui/Title.tsx`: add decorative elements, first-interaction logic, lowDrone on tap, stop drone on navigate AND when screen !== 'title'
- `src/ui/sound.ts`: lowDrone() helper using shared AudioContext

**Strings:** None (purely visual and ambient).

**Tests:** None (visual and audio behavior; no logic to unit-test).

**Done when:**
- Title screen shows flickering candle, drifting fog, occasional ghost eyes (all respect calm mode and prefers-reduced-motion)
- After first tap on title screen, if sound is on and calm mode is off, a low drone fades in
- Drone stops when navigating away OR when Title is no longer the active screen
- Drone uses the shared AudioContext from `getAudioCtx()`, never creates its own AudioContext
- Drone does not play if sound is off or calm mode is on
- All animations stop in calm mode
- TypeScript strict passes

---

## 39. Show offline-ready badge on title when service worker caches app ✅

**Files:** `src/main.tsx`, `src/ui/Title.tsx`, `src/ui/theme.css`, `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`, `src/ui/offline-badge.ts`, `tests/ui/FR13.offline-badge.test.ts`  
**Requirement:** FR13 (offline badge), FR7 (PWA)

After the service worker has cached the app, the user should see confirmation that it works offline.

**What to change:**

1. **Update `src/main.tsx`:**
   - In the existing `registerSW` call, add `onOfflineReady()` callback
   - In the callback, dispatch a custom window event: `window.dispatchEvent(new CustomEvent('hush:offline-ready'))`
   - On page load, before registering the service worker, check if a service worker is already controlling the page:
     - **Guard:** `if ('serviceWorker' in navigator && navigator.serviceWorker.controller) { window.dispatchEvent(new CustomEvent('hush:offline-ready')); }`
     - Reason: `navigator.serviceWorker` may be undefined in some browsers or contexts

2. **Create `src/ui/offline-badge.ts`:**
   - Export pure function `shouldShowOfflineBadge(swController: boolean): boolean` that returns `swController`
   - This is the testable logic (pure: given a boolean, return a boolean)

3. **Update `src/ui/Title.tsx`:**
   - Add state: `const [offlineReady, setOfflineReady] = useState(false)`
   - In `useEffect`, listen for `'hush:offline-ready'` event: `window.addEventListener('hush:offline-ready', () => setOfflineReady(true))`
   - Render a small pill badge at the bottom of the title content when `offlineReady` is true:
     - `<div class="offline-badge">{t.worksOffline}</div>`
     - CSS: small pill, background rgba(124, 255, 158, 0.15), border 1px solid var(--green-dim), padding 6px 12px, border-radius 999px, font 600 13px, color var(--green), margin-top 12px
   - Clean up event listener in useEffect return

4. **Add CSS in `src/ui/theme.css`:**
   - `.offline-badge`: pill-shaped, green accent, small font, centered below buttons

5. **Add strings to `src/ui/i18n/en.ts` and `src/ui/i18n/hi.ts`:**
   - `worksOffline: "✓ Works offline"` (English)
   - `worksOffline: "✓ ऑफ़लाइन काम करता है"` (Hindi)

6. **Write test `tests/ui/FR13.offline-badge.test.ts`:**
   - Test `shouldShowOfflineBadge(true)` returns true
   - Test `shouldShowOfflineBadge(false)` returns false

**Files touched:**
- `src/main.tsx`: dispatch event on offline ready and on load if already controlled (with navigator.serviceWorker guard)
- `src/ui/offline-badge.ts`: created (pure logic)
- `src/ui/Title.tsx`: listen for event, render badge
- `src/ui/theme.css`: offline-badge style
- `src/ui/i18n/en.ts`: worksOffline string
- `src/ui/i18n/hi.ts`: worksOffline string
- `tests/ui/FR13.offline-badge.test.ts`: created (tests pure function)

**Strings:**
- `worksOffline` (English): "✓ Works offline"
- `worksOffline` (Hindi): "✓ ऑफ़लाइन काम करता है"

**Tests:**
- `tests/ui/FR13.offline-badge.test.ts`: pure function logic (2 cases)

**Done when:**
- When the service worker has cached the app (first visit or after update), the title screen shows a small green pill "✓ Works offline" (Hindi: "✓ ऑफ़लाइन काम करता है")
- Badge only shows after the event fires (not on every render)
- `navigator.serviceWorker` is guarded with `'serviceWorker' in navigator` before access
- Pure logic function is tested
- TypeScript strict passes

---

## 40. Add meta tags and Open Graph for sharing ✅

**Files:** `index.html`, `vite.config.ts`  
**Requirement:** FR14 (share metadata), FR6 (branding)

Add meta description, Open Graph tags, and Twitter Card tags so the app looks good when shared on social media.

**What to change:**

1. **Update `index.html`:**
   - Add `<meta name="description" content="A ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound: no internet, no app, no accounts.">` in `<head>`
   - Add Open Graph tags:
     - `<meta property="og:title" content="HUSH">`
     - `<meta property="og:description" content="A ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound: no internet, no app, no accounts.">`
     - `<meta property="og:image" content="https://abhishekruby.github.io/wail/og.png">`
     - `<meta property="og:url" content="https://abhishekruby.github.io/wail/">`
     - `<meta property="og:type" content="website">`
   - Add Twitter Card tags:
     - `<meta name="twitter:card" content="summary_large_image">`
     - `<meta name="twitter:title" content="HUSH">`
     - `<meta name="twitter:description" content="A ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound: no internet, no app, no accounts.">`
     - `<meta name="twitter:image" content="https://abhishekruby.github.io/wail/og.png">`
   - All tags go in `<head>` after `<meta name="theme-color">` and before `<title>`

2. **Update `vite.config.ts`:**
   - In the `VitePWA` manifest object, add or update `description` field: `"A ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound: no internet, no app, no accounts."`
   - Ensure it matches the meta description exactly

**Files touched:**
- `index.html`: add meta description, Open Graph tags, Twitter Card tags
- `vite.config.ts`: add description to PWA manifest

**Strings:** None (descriptions are static, not i18n).

**Tests:** None (manual check: view source, validate og:image URL exists after og.png is added outside Kiro).

**Done when:**
- `index.html` has meta description, Open Graph tags (og:title, og:description, og:image, og:url, og:type), and Twitter Card tags (twitter:card, twitter:title, twitter:description, twitter:image)
- PWA manifest in `vite.config.ts` has the same description
- All URLs use `https://abhishekruby.github.io/wail/` as the base
- og:image is `https://abhishekruby.github.io/wail/og.png` (image creation is not part of this task)
- TypeScript strict passes

---


---

## Play-test fixes for task 38 (Dec 3, 2026)

Browser play-test of spec 06 tasks 32-33 and spec 04 task 38 (headless Chrome with WebGL) found that the Title candle was a 6 px dot under the links and the fog and eyes were invisible.

Fixed: made a real candle (wax body about 14x40 px with gradient `#f5e6d3` to `#dcc3a8`, wick 2px black, flickering flame with a warm radial glow about 120 px wide with drop-shadow filters using `var(--candle)`) centered under the links; raised the fog opacity (about 0.18-0.25 with two layers drifting at different speeds, one with a green tint); the ghost eyes pair now blinks about every 6-10 s at a visible size (6 px each, soft green glow with box-shadow). Calm mode and reduced motion: static candle (no flicker animation), fog stops drifting, eyes stop blinking.

**Files touched:**
- `src/ui/theme.css`: real candle with wax body, wick, flame with glow; fog opacity 0.18-0.25 with two layers; ghost eyes 6px with green glow
- `src/ui/Title.tsx`: add `<span></span>` wick element inside `.candle-flame`
