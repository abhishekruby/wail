---
inclusion: fileMatch
fileMatchPattern: ["src/ui/**"]
---

# Haunted UI: the HUSH look

Design reference: `spikes/feel.html`, `spikes/feel.ts`, `spikes/hush-scene.ts`. These are **prototypes only**, not product code. Kiro builds the real UI in `src/` from this spec and the game design doc.

## Visual design

### Color tokens (CSS custom properties)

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
```

Use these tokens everywhere. Never hardcode hex colors in UI code.

### Typography

- **Display font (titles, Ghost voice, big moments):** Cinzel (weights: 400, 700)
- **Body font (UI, chat, buttons):** Inter (weights: 400, 600, 700)
- Self-hosted via `@fontsource/cinzel` and `@fontsource/inter` (works offline)
- Body text: 16 px minimum
- Buttons: 17 px, font-weight 700

### Three.js scene

A **first-person seat at a candlelit séance table**. You look across at hooded figures with glowing eyes (the other players). Design reference: `spikes/hush-scene.ts`.

- **Built in code with three.js 0.170** (no downloaded models, works offline)
- Candles flicker and cast light on the table; a ghost orb pulses with the modem's voice level
- Bloom post-processing kept **subtle**: glowing candles and orb, never hurting text readability
- **Low-power mode (optional, R38):** if frame rate stays below 40 FPS for 3 seconds, disable bloom and reduce particles; tell the user once
- Calm mode and `prefers-reduced-motion`: no camera sway, no dust animation, no breathing effects

### Layout and structure

- Fixed viewport with `env(safe-area-inset-*)` for notches
- Three.js canvas fills the screen as background (`position: fixed; inset: 0; z-index: 0`)
- UI layers on top: HUD (step bar, status, chat, actions) at high z-index; modals and overlays above that
- **Responsive:** portrait phones get a narrower table so every seat fits; text scales with `clamp()` for legibility on all screens

## UI principles

### The Ghost is the narrator and guide

Every screen shows **one short Ghost line** explaining what happens next. The **step bar** (Role → Clue → Talk → Vote) always shows where you are in the round. First-time players learn by playing, not by reading a manual.

Examples:
- "Lights off. Phones up. Nobody laughs."
- "One of you is not alone tonight."
- "Win my challenge and I give you two clues."

The Ghost's voice uses the **display font (Cinzel)**, large size, and the green color (`--green`), optionally with a subtle text-shadow glow. Never inline the Ghost's words: they come from `src/ui/i18n/`.

### Errors are Ghost-voiced (R33)

When something goes wrong or a screen is empty:
- Mic blocked → "I cannot hear you. Turn on your microphone."
- Sound off → "I need sound to speak. Turn up your volume."
- Nobody joined → "The room is empty. Tap Join on every phone."
- Offline first load → "You need the internet once. After that, airplane mode works."

Each error gets **one short, playful Ghost line**, a plain explanation, and **one button** for the next step. No error codes, no stack traces.

### Accessibility (always enforced)

- **48 px minimum tap targets** (buttons, chips, name tags, interactive elements)
- **WCAG AA contrast** between text and background (4.5:1 for body, 3:1 for large text)
- Visible **focus ring** (3 px solid `--candle`, 3 px offset) on every interactive element
- **Calm mode** (user toggle + `prefers-reduced-motion`): no flashing, no shaking, no glitch jump-scare, no rapid animation
- **Vibration** on every significant event (role revealed, clue arrives, vote cast, reveal)
- Every sound event also appears as **text**: the Ghost's words on screen, status messages, chat
- Screen-reader labels (`aria-label`, `aria-live="polite"` or `"assertive"`) on key UI changes

### Internationalization (R37)

- **English and Hindi** supported at launch
- Every user-facing string lives in `src/ui/i18n/en.ts` and `src/ui/i18n/hi.ts`, **never inline in JSX**
- Language chosen on title screen, remembered in `localStorage`
- A Kiro hook keeps the two string files in sync (every key in one must exist in the other)

## Component and styling rules

- Plain CSS in `.css` files or `<style>` tags, **no CSS framework**
- CSS custom properties for colors, spacing, and responsive font sizes
- Use `clamp(min, preferred, max)` for fluid typography
- **No inline styles in JSX** except for dynamic transforms (e.g., `style.left` for name tags following 3D positions)
- Buttons: rounded (`border-radius: 999px` for pill shape), clear hover/active states (`transform: scale(0.97)` on active)
- Modals and overlays: backdrop blur (`backdrop-filter: blur(6px)`) where supported, radial gradient dim background
- Animations: `@keyframes` for reusable effects (breathe, float, rise, pulse, pop, shake, glitch); always respect calm mode

## Existing assets

- Fonts: already set up via `@fontsource`
- Three.js scene: reference in `spikes/hush-scene.ts`, rebuild it in `src/ui/table/`
- Icons: emoji work for now (👻🤫🫵🛡️📜🎭🕯️); SVG icons optional later

## Rules

1. Every UI component imports i18n strings, never hardcodes text.
2. The Ghost's voice (status messages, narration) always uses the display font and green color.
3. Errors follow the R33 pattern: Ghost line + explanation + one button.
4. The step bar is always visible during a game, showing the current step highlighted.
5. Calm mode is a first-class feature: test every animation and transition with it enabled.
6. Never trust that three.js or Web Audio will work: wrap in try-catch, show a Ghost-voiced error if setup fails.
