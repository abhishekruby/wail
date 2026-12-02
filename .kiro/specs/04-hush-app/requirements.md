# Requirements: 04-hush-app

Spec name: **04-hush-app**  
Scope: `src/main.tsx`, `src/ui/` (excluding `src/ui/table/`), `index.html`, `vite.config.ts`  
Source of truth: Sections "Screens" and "Languages, accessibility, speed" and requirements R33, R34, R37 in `docs/planning/12-hush-game-design.md`, plus `.kiro/steering/haunted-ui.md`. Design reference (prototype, not product code): `spikes/feel.html`, `spikes/feel.ts`.

## Purpose

Build the HUSH app shell and foundation: screen routing, internationalization (English and Hindi), Ghost-voiced error handling, the "How does the Ghost talk?" explainer, settings, and an installable offline PWA. This spec provides the structure on which Play alone (spec 06-play-alone) and multiplayer (spec 08-multiplayer) will build.

## Functional requirements

### FR1: App shell and routing

**FR1.1:** The app SHALL provide screen routing without a router library. Each screen is a Preact component with a unique identifier.

**FR1.2:** The app SHALL render these screens:
- **Title:** HUSH logo, tagline, Play alone button, Play with friends button, How to play link, How does the Ghost talk? link, settings (sound, calm mode, language)
- **How to play:** 4 short slides explaining the game, skippable
- **Settings:** toggle sound on/off, toggle calm mode, select language (English or Hindi)
- **Play with friends (placeholder):** message saying "Being built. Tap Play alone to try the full game with bots." and a Back button
- **Play alone (placeholder):** message saying "Play alone screen. Spec 06-play-alone fills this." and a Back button
- **How does the Ghost talk? (explainer):** 5 short animated cards explaining the sound protocol

**FR1.3:** Navigation SHALL be explicit: tapping a button changes the active screen. No URL-based routing.

**FR1.4:** The active screen SHALL be shown with `opacity: 1; visibility: visible`. Inactive screens SHALL have `opacity: 0; visibility: hidden`.

### FR2: Internationalization (R37)

**FR2.1:** The app SHALL offer English and Hindi.

**FR2.2:** All user-facing strings SHALL live in `src/ui/i18n/en.ts` and `src/ui/i18n/hi.ts`.

**FR2.3:** An exported `Strings` type SHALL define the structure with string fields, readonly arrays of objects with emoji/title/text, and error objects with line/explanation/button fields. Both `en` and `hi` SHALL be typed as `Strings`.

**FR2.4:** The two files SHALL export an object with identical keys. A missing key in one file or a key with an empty string SHALL fail the TypeScript type check.

**FR2.5:** Hindi SHALL be written in natural, short, everyday Devanagari Hindi, not machine-translated English.

**FR2.6:** The language SHALL be chosen on the Title screen via a dropdown or button group.

**FR2.7:** The chosen language SHALL be saved to `localStorage` under the key `hush.language` and loaded on app start.

**FR2.8:** If no language is saved, the app SHALL default to English.

**FR2.9:** Switching the language SHALL immediately update all visible text without reloading the page.

### FR3: Ghost-voiced errors (R33)

**FR3.1:** The app SHALL provide a reusable `GhostError` component that takes: a Ghost line (short, playful), an explanation (plain text), and a button label.

**FR3.2:** The component SHALL display:
- The Ghost line in the display font (Cinzel), large size, green color (`--green`), with a subtle glow
- The explanation below it in body text
- Exactly one button for the next action

**FR3.3:** The app SHALL include Ghost-voiced error messages for these cases (English lines provided, Hindi SHALL be natural everyday Devanagari):

- **Microphone blocked:**  
  Line: "It's rude to ignore a ghost."  
  Explanation: "Tap Allow microphone so I can hear you."  
  Button: "Try again"

- **Sound off or muted:**  
  Line: "I refuse to whisper into silence."  
  Explanation: "Turn your volume up."  
  Button: "Got it"

- **Nobody joined (multiplayer):**  
  Line: "Even the dead have friends. You don't, yet."  
  Explanation: "Ask everyone to tap Join, then hold their phone near the Ghost."  
  Button: "Back"

- **Offline first load:**  
  Line: "I need the internet exactly once."  
  Explanation: "Load this page online one time. After that, airplane mode works."  
  Button: "Reload"

- **Browser without Web Audio:**  
  Line: "This browser cannot hear ghosts."  
  Explanation: "Open HUSH in Chrome or Safari."  
  Button: "Back"

- **Browser without WebGL:**  
  Line: "Your device can't see my table. I'll draw it in chalk."  
  Explanation: "The game works the same, just flatter."  
  Button: "Continue"

**FR3.4:** Each error case SHALL be tested: render the component, assert the line and button are present, assert only one button exists.

### FR4: "How does the Ghost talk?" explainer (R34)

**FR4.1:** The explainer SHALL consist of 5 short cards, each with a title, a one- or two-sentence explanation, and an optional illustration (emoji or simple SVG).

**FR4.2:** The cards SHALL explain:
1. **Frames:** The Ghost's message is split into small chunks, each 12 to 128 bytes.
2. **Whitening and CRC:** Each chunk is scrambled and checked so errors are caught, never shown.
3. **Broadcast repeats:** The Ghost speaks the same message 3 times with different salts, so if one repeat fails, another gets through.
4. **One key per player (multiplayer only):** Each phone makes its own secret key; the Ghost encrypts each player's part separately, so one public scream carries a private message for each phone.
5. **Why sound?** No internet, no server, no account. Just sound. It works in airplane mode.

**FR4.3:** The user SHALL be able to swipe or tap Next to advance, and swipe or tap Back to go to the previous card.

**FR4.4:** A Skip or Close button SHALL return to the Title screen.

**FR4.5:** The explainer SHALL be linked from the Title screen with the label "How does the Ghost talk?"

### FR5: Settings

**FR5.1:** The app SHALL provide a settings overlay or screen with:
- **Sound toggle:** on/off
- **Calm mode toggle:** on/off
- **Language selector:** English | Hindi

**FR5.2:** Each setting SHALL be saved to `localStorage` under a key prefixed with `hush.` and loaded on app start.

**FR5.3:** Calm mode SHALL:
- Remove or disable all CSS animations and transitions when `prefers-reduced-motion: reduce` is detected OR when the user explicitly enables calm mode
- Apply the CSS class `calm` to the `<body>` element, which disables animations via `body.calm * { animation: none !important; }`
- Be a first-class feature: every animated component must respect it

**FR5.4:** Sound toggle SHALL control whether sound effects play. It does NOT affect the Ghost's modem voice (that is part of the game).

### FR6: HUSH branding and look

**FR6.1:** The page title SHALL be "HUSH".

**FR6.2:** The theme color meta tag SHALL be `#050605` (dark background).

**FR6.3:** Icons SHALL use relative paths (e.g., `icons/icon-192.png`) so they work under the `/wail/` base path.

**FR6.4:** index.html SHALL reference favicon.svg as the icon, favicon-32.png as fallback, and apple-touch-icon.png for iOS.

**FR6.5:** No URL in the app SHALL start with `/` (absolute path). All paths SHALL be relative (e.g., `./`, `icons/icon-192.png`) to work with `--base=/wail/` on GitHub Pages.

**FR6.6:** Fonts SHALL be `@fontsource/cinzel` (display font, weights 400 and 700) and `@fontsource/inter` (body font, weights 400, 600, and 700), imported in `src/main.tsx` or a global CSS file.

**FR6.7:** The app SHALL define CSS custom properties in `src/ui/theme.css`:
```css
--bg: #050605;
--green: #7cff9e;
--green-dim: #56a86e;
--text: #eef7f0;
--muted: #a3afa6;
--candle: #ffb347;
--red: #ff5c5c;
--panel: rgba(8, 11, 9, 0.82);
--line: rgba(255, 255, 255, 0.12);
--display: 'Cinzel', Georgia, serif;
--font: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
```

**FR6.8:** The body background SHALL be `var(--bg)`, and all text colors SHALL use the tokens above, never hardcoded hex values.

### FR7: Offline PWA

**FR7.1:** The app SHALL generate the web manifest via `vite-plugin-pwa` (already installed) with:
- `registerType: 'prompt'`
- `injectRegister: false`
- `manifest` object with:
  - `name`: "HUSH"
  - `short_name`: "HUSH"
  - `description`: "A ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound: no internet, no app, no accounts."
  - `start_url`: "./"
  - `scope`: "./"
  - `display`: "standalone"
  - `background_color`: "#050605"
  - `theme_color`: "#050605"
  - `icons`: array with:
    - `icons/icon-192.png` (192x192, purpose "any")
    - `icons/icon-512.png` (512x512, purpose "any")
    - `icons/icon.svg` (sizes "512x512", purpose "maskable")

**FR7.2:** No hand-written `public/manifest.json` SHALL exist. The plugin generates and injects the manifest link.

**FR7.3:** The service worker SHALL cache the built app files so it works in airplane mode after the first load.

**FR7.4:** The service worker SHALL use `globPatterns: ['**/*.{svg,woff2,woff,png,wasm,js,css,html}']` to include all asset types.

**FR7.5:** `index.html` SHALL NOT include a manual `<link rel="manifest">` tag; the plugin injects it automatically.

**FR7.6:** The app SHALL use vite-plugin-pwa with `registerType: 'prompt'` to control when updates take effect. When the service worker detects a new version, the `onNeedRefresh` callback SHALL check if a game is active using `isGameActive()`. If no game is running, the app SHALL call `updateSW(true)` immediately to activate the new service worker and reload. If a game is running, the app SHALL poll `isGameActive()` every 1 second and call `updateSW(true)` once the game ends. The app SHALL check for updates every 60 minutes using the `onRegisteredSW` callback, calling `registration.update()` (not `updateSW(true)`). `skipWaiting` and `clientsClaim` SHALL NOT be used in the workbox config to prevent mid-game reloads.

### FR8: Accessibility

**FR8.1:** All interactive elements SHALL have a minimum tap target size of 48 CSS pixels (width and height).

**FR8.2:** Text SHALL meet WCAG AA contrast requirements: 4.5:1 for body text, 3:1 for large text (18px or larger).

**FR8.3:** Focus rings SHALL be visible on all interactive elements: `outline: 3px solid var(--candle); outline-offset: 3px;`.

**FR8.4:** Buttons SHALL have an `:active` state that scales them to `transform: scale(0.97)`.

**FR8.5:** Calm mode and `@media (prefers-reduced-motion: reduce)` SHALL disable all animations and transitions.

**FR8.6:** Screen reader labels (`aria-label`, `role`, `aria-live`) SHALL be provided on key UI elements (screen announcements, status messages).

### FR9: Polish after play-test

**FR9.1:** The brand name "HUSH" SHALL stay as "HUSH" in all languages, never translated.

**FR9.2:** `document.documentElement.lang` SHALL be set to the chosen language and updated whenever the language changes.

**FR9.3:** Hindi text SHALL have `letter-spacing: 0` and `text-transform: none` applied via `:lang(hi)` selectors in CSS. Letter-spacing breaks Devanagari letters apart.

**FR9.4:** Settings toggles SHALL be implemented as `<button role="switch" aria-checked>` or native checkboxes with visible labels, ensuring 48 px minimum tap targets and screen reader accessibility.

**FR9.5:** A language toggle (EN | हिं) SHALL appear on the Title screen, top-left, opposite the settings gear, with `aria-label="Language"` or the Hindi equivalent.

**FR9.6:** The PWA precache SHALL include only `woff2` fonts, not `woff`, in workbox `globPatterns`.

### FR10: Live explainer (R34)

**FR10.1:** The explainer Frames card (index 0) SHALL include a "Hear the Ghost" button that demonstrates the sound protocol with a live modem round-trip.

**FR10.2:** When tapped, the button SHALL:
1. Turn a short word ("boo" in English, "भूत" in Hindi) into a real frame using `splitPayload` and `resaltFrame` from `src/protocol` and `src/pipeline`
2. Encode the frame with `GgwaveModem`
3. Play the waveform through Web Audio if the Sound setting is on
4. Draw the waveform on a small `<canvas>` (animated unless calm mode is on)
5. Show the frame bytes as hex with salt, header, and CRC-16 labelled
6. Feed the samples into a second `GgwaveModem` in 1024-sample chunks
7. Decode, reassemble, and show "Decoded: boo ✓ CRC-16 ok, CRC-32 ok"

**FR10.3:** The non-DOM logic SHALL live in `src/app/explainer-demo.ts` as a pure function: `word → { samples, sampleRate, frameHex, decoded }`.

**FR10.4:** A test `tests/app/R34.explainer-demo.test.ts` SHALL round-trip "boo" and "भूत" through the real modem and assert exact recovery.

### FR11: Consistent icon set

**FR11.1:** Emoji used as UI art (⚙️ 👻 🤫 🕯️ 🚪 ☾ ✶ ☉ ✦ 🫵 🛡️ 📜 🎭 🧩 🗳️ 📦 ✅ 🔁 🔑 📡 🌑 ✨ 🔮 🤐 in Title, PlayWithFriends, HowToPlay, HowItWorks, ChallengeScreen, GhostScreen, PlayerScreen, PlayAlone, Actions, and all event labels in en.ts/hi.ts) SHALL be replaced with inline SVG icons built with Preact's `h()`.

**FR11.2:** Each icon SHALL be a function returning a Preact VNode with:
- `viewBox="0 0 24 24"`
- `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`
- `aria-hidden="true"`
- `width` and `height` props (default 20 px)
- Single-stroke style, simple recognizable paths (Lucide or Feather icon style)

**FR11.3:** Icons SHALL be exported from `src/ui/icons.ts` with names: `SettingsIcon`, `GhostIcon`, `HushIcon`, `AccuseIcon`, `DefendIcon`, `ShareIcon`, `FakeIcon`, `CandleIcon`, `PackageIcon`, `DoorIcon`, `BlackoutIcon`, `TruthIcon`, `DoubleIcon`, `SilenceIcon`, `LockIcon`, `CheckIcon`, `RepeatIcon`, `SignalIcon`, `PuzzleIcon`, `VoteIcon`, `MoonIcon`, `StarIcon`, `SunIcon`, `SparkleIcon`.

**FR11.4:** Emoji SHALL be removed from i18n strings where icons replace them (action buttons, event labels, all HowToPlay slide titles, all HowItWorks card titles).

**FR11.5:** The HUSH overlay content SHALL be centered with `.hush-content { display: flex; flex-direction: column; align-items: center; gap: 16px; max-width: 400px; }`.

### FR12: Title screen feels alive

**FR12.1:** The title screen SHALL add CSS-only animations (all respect calm mode and prefers-reduced-motion):
- Flickering candle flame (`.candle-flame` with `flicker` animation, 2.4 s)
- Drifting fog (`.fog` with `drift` animation, 12 s)
- Occasional ghost eyes blinking in the dark (`.ghost-eyes` with `blink` animation, 8 s)

**FR12.2:** After the first user interaction on the title screen, if sound is enabled and calm mode is off, a low ambient drone SHALL fade in (two Web Audio oscillators at 55 Hz and 82.5 Hz, volume 0.03, fade in over 2 seconds).

**FR12.3:** The drone SHALL stop (fade out over 1 second) when navigating away from the title screen OR when the Title component is no longer the active screen.

**FR12.4:** The drone SHALL NOT play if sound is off or calm mode is on.

**FR12.5:** The drone helper `lowDrone(): { start: () => void; stop: () => void }` SHALL be exported from `src/ui/sound.ts` and SHALL use the shared AudioContext from `getAudioCtx()` (iOS limits AudioContexts; never create a new one).

**FR12.6:** The Title component SHALL stop the drone in TWO places: (1) inside each `navigate()` call before changing screen, and (2) when the screen prop indicates it is no longer active, because the Title component stays mounted when other screens show (App toggles CSS layer classes, so useEffect cleanup does not run).

### FR13: Offline-ready badge

**FR13.1:** When the service worker has cached the app, the title screen SHALL show a small pill badge "✓ Works offline" (Hindi: "✓ ऑफ़लाइन काम करता है").

**FR13.2:** The badge SHALL appear after `main.tsx` dispatches a `'hush:offline-ready'` custom window event.

**FR13.3:** The event SHALL be dispatched in two cases:
1. In the `registerSW` `onOfflineReady()` callback (first cache complete)
2. On page load, if `'serviceWorker' in navigator && navigator.serviceWorker.controller` is already set (service worker is controlling the page), with a guard for `'serviceWorker' in navigator` before accessing `navigator.serviceWorker`

**FR13.4:** The badge SHALL be a pill-shaped element with background `rgba(124, 255, 158, 0.15)`, border `1px solid var(--green-dim)`, padding `6px 12px`, border-radius `999px`, font `600 13px`, color `var(--green)`.

**FR13.5:** A pure function `shouldShowOfflineBadge(swController: boolean): boolean` SHALL be exported from `src/ui/offline-badge.ts` and tested in `tests/ui/FR13.offline-badge.test.ts`.

### FR14: Share metadata

**FR14.1:** `index.html` SHALL include a meta description: "A ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound: no internet, no app, no accounts."

**FR14.2:** `index.html` SHALL include Open Graph tags:
- `og:title`: "HUSH"
- `og:description`: same as meta description
- `og:image`: "https://abhishekruby.github.io/wail/og.png"
- `og:url`: "https://abhishekruby.github.io/wail/"
- `og:type`: "website"

**FR14.3:** `index.html` SHALL include Twitter Card tags:
- `twitter:card`: "summary_large_image"
- `twitter:title`: "HUSH"
- `twitter:description`: same as meta description
- `twitter:image`: "https://abhishekruby.github.io/wail/og.png"

**FR14.4:** The PWA manifest in `vite.config.ts` SHALL include the same description as the meta description.

**FR14.5:** The og.png image (1200x630) SHALL be created outside Kiro and is not part of this spec.

## Non-functional requirements

### NFR1: Layer rules

The app shell and UI components SHALL obey the layer rules in `.kiro/steering/structure.md`:
- `src/ui/` MAY import from `src/app/`, `src/game/`, `src/pipeline/`, `src/protocol/`, `src/modem/`, and `src/audio/`
- `src/ui/` SHALL NOT contain game logic; that belongs in `src/game/` and `src/app/`

### NFR2: No inline styles

**NFR2.1:** JSX components SHALL NOT use inline styles except for dynamic transforms (e.g., positioning a name tag based on 3D coordinates).

**NFR2.2:** All static styles SHALL live in `.css` files or `<style>` blocks.

### NFR3: TypeScript strict

All code SHALL pass `tsc` with no errors under strict mode.

### NFR4: Performance

The app SHALL target 60 FPS on mid-range Android devices. If the frame rate drops below 40 FPS for 3 seconds, the app MAY switch to low-power mode (future work, not in this spec).

## Test requirements

### TR1: i18n key parity (R37)

**TR1.1:** A property test `tests/ui/R37.i18n-keys.prop.test.ts` SHALL assert that every key in `en.ts` exists in `hi.ts` with identical structure (deep key parity).

**TR1.2:** The test SHALL use `fast-check` to verify:
- Every string field in `en` has a non-empty string in `hi`
- Every array in `en` has an equal-length array in `hi`
- No key is missing in either file

### TR2: Ghost error logic

**TR2.1:** A pure function `ghostError(t: Strings, kind: GhostErrorKind): { line: string; explanation: string; button: string }` SHALL be exported from `src/ui/ghost-errors.ts`.

**TR2.2:** A unit test `tests/ui/R33.ghost-errors.test.ts` SHALL assert that for all 6 error kinds in both languages, the function returns non-empty line, explanation, and button strings.

**TR2.3:** The test SHALL run in Node (vitest, no jsdom, no @testing-library).

### TR3: Settings logic

**TR3.1:** A pure function `loadSettings(get: (k: string) => string | null, prefersReducedMotion: boolean): Settings` SHALL be exported from `src/ui/settings.ts`.

**TR3.2:** A unit test `tests/ui/R37.settings.test.ts` SHALL assert:
- Default language is 'en'
- Saved language 'hi' is loaded
- Unknown language value falls back to 'en'
- Calm mode is on when `prefersReducedMotion` is true

**TR3.3:** The test SHALL run in Node without DOM dependencies.

## Out of scope

- Play alone game logic (spec 06-play-alone)
- Multiplayer join and broadcast (spec 08-multiplayer)
- The 3D candlelit table (`src/ui/table/`, future spec)
- Bots, challenges, clues, voting (spec 06-play-alone)
- Sound effects and audio playback (future spec)

## Notes

- The design reference in `spikes/feel.html` and `spikes/feel.ts` is a prototype. Write fresh production code in `src/ui/`.
- Use Preact 11 and plain CSS. No UI framework, no CSS framework.
- Fonts are already installed (`@fontsource/cinzel` and `@fontsource/inter`), just import them.
- Icons in `public/icons/` are already present. Use them in the web manifest.
- The service worker is the only part where a plugin (`vite-plugin-pwa`) is allowed.
