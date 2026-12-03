# Spirit Board Visual Redesign — Requirements

**Version:** 1.0  
**Date:** December 3, 2026  
**Status:** Ready for implementation

## Context

A real playtest said HUSH looks like a neon-green tech app, not a ghost game. The current design uses near-black backgrounds (#050605), mint green accents (#7cff9e), and generic fonts (Inter, Cinzel). The Ghost's broadcast screen looks like a debugger with hex cards and a black spectrogram box.

## Goal

Transform HUSH into a **haunted spirit board experience**: aged wooden talking board, carved lettering, brass, cream parchment, ox-blood accents. Every screen should feel like sitting at a spirit board by candlelight. The broadcast screen (HushOverlay) is the wow moment where the planchette glides across letters while the Ghost speaks.

## User Impact

- **Judges and first-time players:** The look now matches the ghost game promise. The 30-second impression through Play alone is atmospheric and memorable.
- **Existing players:** Visual redesign only. All gameplay, flow, events, challenges, i18n keys, and tests remain unchanged.
- **Accessibility:** WCAG AA contrast maintained, calm mode behaviors preserved, screen reader labels unchanged.

## Requirements (EARS notation)

| ID | Requirement |
| --- | --- |
| **VR01** | WHEN any screen is rendered, THE SYSTEM SHALL use the Spirit Board palette exclusively: no pure black (#000000), no neon green (#7cff9e), no mint accents anywhere in product CSS. |
| **VR02** | THE SYSTEM SHALL define CSS custom properties for the Spirit Board palette: `--bg` #1a110b (deep walnut), `--bg-2` #24170f, `--wood` #3a2616, `--brass` #b08a4a, `--brass-hi` #d9b26a, `--cream` #f1e4c6 (main text), `--muted` #b9a888, `--blood` #8e2a23, `--blood-hi` #c4473b, `--spirit` #a8dcc8 (pale ghost-light, used sparingly for Ghost voice and glow), `--panel` rgba(36,23,15,0.88), `--line` rgba(217,178,106,0.28). |
| **VR03** | WHEN rendering any background, THE SYSTEM SHALL layer: walnut base (`--bg`), CSS-only wood grain (repeating-linear-gradient), warm candle radial light from center, and soft vignette, in that order. |
| **VR04** | THE SYSTEM SHALL remove all `@import` statements for Inter, Cinzel, and Courier New from `src/ui/theme.css` and SHALL add `@import` for IM Fell English SC (@fontsource/im-fell-english-sc), IM Fell English (@fontsource/im-fell-english) including italic, and Cormorant Garamond (@fontsource/cormorant-garamond) weights 500, 600, 700. |
| **VR05** | THE SYSTEM SHALL use IM Fell English SC for display text (logo, card headers, hex bytes), IM Fell English for Ghost voice lines and headings (with italic for Ghost's own speech), and Cormorant Garamond 500/600/700 at minimum 17px for body and UI text. Hex bytes SHALL be shown in IM Fell English SC with letter-spacing. |
| **VR06** | WHEN rendering a primary button, THE SYSTEM SHALL style it as a brass plate: bevelled gradient (#d9b26a to #b08a4a), engraved dark text (#1a110b), tiny corner rivets via pseudo-elements (2px circles, inset shadow), and press-down transform on active state. |
| **VR07** | WHEN rendering a secondary button, THE SYSTEM SHALL style it with brass outline (1-2px solid `--brass`), transparent or wood background, and cream text. |
| **VR08** | WHEN rendering a panel or card, THE SYSTEM SHALL use dark wood background (`--panel` or `--wood`) with brass border (1px solid `--brass` or `--brass-hi`), and optional corner decorations. |
| **VR09** | WHEN rendering a clue, THE SYSTEM SHALL style it as a cream parchment note: `--cream` background, slightly aged texture (subtle noise or gradient), ink-dark text (#1a110b), and torn or aged edges (border-radius + box-shadow or CSS clip-path). |
| **VR10** | WHEN rendering a seat name tag in the 3D table or 2D fallback, THE SYSTEM SHALL style it as a small brass nameplate: brass background, engraved text, bevelled effect. |
| **VR11** | WHEN rendering a chat message from the player, THE SYSTEM SHALL style it as a parchment slip (cream background, ink text); WHEN rendering a chat message from a bot, THE SYSTEM SHALL style it as a wood slip (`--wood` background, cream text); WHEN rendering a chat message from the Ghost, THE SYSTEM SHALL use IM Fell English italic font and `--spirit` color. |
| **VR12** | THE Title screen SHALL show HUSH carved into a wooden board header with the arc alphabet (A-Z in an arc) behind it, YES in top-left with a sun motif, NO in top-right with a moon motif, GOOD BYE centered at the bottom, and a heart-shaped planchette with a round window that drifts slowly (stationary in calm mode). All motifs SHALL be drawn in inline SVG or CSS; no image files; never use the word "Ouija". The candle SHALL remain. Links SHALL be styled as engraved text (brass or muted color, underlined or not). |
| **VR13** | THE HushOverlay (broadcast) screen SHALL replace the debugger look with the spirit board as the centrepiece. WHILE the Ghost speaks, the planchette SHALL glide to the letters/numbers corresponding to each frame's bytes as frames decode (using existing frame-heard events, one glide per frame). Frame chips SHALL become small candle icons that light up per frame. The spectrogram SHALL remain but smaller and in a brass-framed "spirit window" (rounded rect, brass border, label "Spirit Window" or similar). Sealed boxes SHALL become wax-sealed envelopes, each with a name, hex in small engraved text, and a wax seal that breaks when opened. "Message complete. CRC-32 ✓" SHALL become "The message is whole · CRC-32 ✓". The entire broadcast view MUST fit on 390×844 without scrolling. |
| **VR14** | THE board motifs (arc alphabet, 1-9 0 row, YES/NO, sun/moon, GOOD BYE, planchette) SHALL be reusable as inline SVG components or CSS-drawn elements, defined once and imported where needed (e.g., Title, HushOverlay). |
| **VR15** | THE 3D table scene (src/ui/table/scene.ts, effects.ts, textures.ts) SHALL replace green ghost glow (#7cff9e) with pale spirit light (#a8dcc8), replace green candle light with warm candle gold (#ffb347 or similar), and add a faint carved-alphabet ring texture on the table top (canvas texture in textures.ts). Frame-rate fallback and low-power mode SHALL remain unchanged. |
| **VR16** | WHEN rendering motion (candle flicker, planchette glide, dust motes), THE SYSTEM SHALL disable all such animations when calm mode is on OR when prefers-reduced-motion is set. |
| **VR17** | THE SYSTEM SHALL ensure all screens are phone-first: 390×844 and 360×740 with no horizontal scroll, tap targets at least 44px, safe areas respected. WCAG AA contrast SHALL be verified for `--cream` on `--bg`, `--brass` on `--wood`, and `--spirit` on `--bg`. |
| **VR18** | WHEN this redesign is complete, THE SYSTEM SHALL have zero occurrences of '#050605', 'Inter', 'Cinzel', or 'Courier' in `src/ui/` or `src/ui/table/` files (checked via grep). `npm test` and `vite build` SHALL pass without error. |
| **VR19** | THE SYSTEM SHALL apply the Spirit Board language to all screens and components: HowToPlay, HowItWorks, Settings, PlayWithFriends (candle circle on wood), GhostScreen, PlayerScreen, PlayAlone HUD, StepBar (brass steps), Chat, CluePanel, Actions (brass buttons), ChallengeScreen, HoldToSee (parchment seal), RevealScreen, EndScreen (parchment results, brass badges), GhostError, toasts, loading screen, offline badge (brass chip), language toggle (brass chip). |
| **VR20** | IF new user-facing strings are added for the Spirit Board theme (e.g., "Spirit Window", "The message is whole"), THEN they SHALL be added to both `src/ui/i18n/en.ts` and `src/ui/i18n/hi.ts` with appropriate Hindi translations. Existing i18n keys and translations SHALL remain unchanged unless the string itself changes. |

## Acceptance Criteria

1. **Visual inspection:**
   - Open the app in a browser. Title screen shows wooden board with arc alphabet, planchette, YES/NO/sun/moon, GOOD BYE.
   - Buttons are brass plates with engraved text and rivets.
   - Panels and cards are dark wood with brass borders.
   - Clues are cream parchment notes.
   - Chat bubbles: parchment (you), wood (bots), italic spirit color (Ghost).
   - 3D table has warm candle light, pale spirit glow, faint alphabet ring texture.

2. **Broadcast (HushOverlay) inspection:**
   - Play alone or start a multiplayer game.
   - During a Ghost broadcast, the planchette glides to letters/numbers per frame.
   - Frame chips are candle icons that light up.
   - Spectrogram is small and brass-framed, labeled.
   - Sealed boxes are wax-sealed envelopes with names and hex.
   - "The message is whole · CRC-32 ✓" appears on completion.
   - Everything fits on 390×844 without scrolling.

3. **Code checks (automated):**
   ```bash
   grep -r '#050605' src/ui/ src/ui/table/     # returns nothing
   grep -r 'Inter' src/ui/ src/ui/table/        # returns nothing (except in comments)
   grep -r 'Cinzel' src/ui/ src/ui/table/       # returns nothing
   grep -r 'Courier' src/ui/ src/ui/table/      # returns nothing
   npm test                                      # all tests pass
   vite build                                    # production build succeeds
   ```

4. **Accessibility:**
   - Contrast of `--cream` (#f1e4c6) on `--bg` (#1a110b) is at least 4.5:1 (AA).
   - Contrast of `--brass` (#b08a4a) on `--wood` (#3a2616) is at least 4.5:1 (AA).
   - Contrast of `--spirit` (#a8dcc8) on `--bg` (#1a110b) is at least 4.5:1 (AA).
   - Calm mode disables planchette drift, candle flicker, dust motes.
   - Screen reader labels unchanged.

5. **Behavior unchanged:**
   - All game rules, challenge logic, clue generation, bot decisions, XP, badges work exactly as before.
   - All existing i18n keys resolve correctly in English and Hindi.
   - Frame decoding, CRC checks, encryption, broadcast repeats unchanged.

## Out of Scope

- Gameplay changes, new features, or new game modes.
- Changes to `src/game/`, `src/app/`, `src/protocol/`, `src/modem/`, `src/audio/` (unchanged).
- New font files (IM Fell English SC, IM Fell English, Cormorant Garamond are already self-hosted via @fontsource).
- Image files or external SVG assets (all motifs must be inline SVG or CSS).
- The word "Ouija" anywhere (use "spirit board" or "talking board").

## Dependencies

- @fontsource/im-fell-english-sc (already installed)
- @fontsource/im-fell-english (already installed)
- @fontsource/cormorant-garamond (already installed)
- Existing Web APIs: Canvas 2D (for table texture), CSS custom properties, Preact rendering.

## Notes

- The steering file `.kiro/steering/haunted-ui.md` will be created/updated first (task 1) to document the Spirit Board design system for all future work.
- The HushOverlay is the most complex task (task 10-16): planchette glide, candle chips, brass-framed spectrogram, wax-sealed envelopes. Budget 30-40% of effort here.
- 3D table changes (task 17-19) are simpler: swap colors, add texture. The scene structure stays the same.
- Testing (task 20) is critical: grep checks, build check, contrast checks, calm mode verification.
