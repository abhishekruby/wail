# Spirit Board Visual Redesign — Design

**Version:** 1.0  
**Date:** December 3, 2026

## Overview

This redesign transforms HUSH from a neon-green tech app into a **haunted spirit board experience**. The look is an aged wooden talking board by candlelight: carved lettering, brass fixtures, cream parchment, ox-blood danger, and pale ghost-light. The Ghost's broadcast screen becomes the centerpiece, where a planchette glides across letters while frames decode.

## Design Principles

1. **Atmosphere over minimalism:** Every screen should feel like sitting at a spirit board in a dim room. Wood grain, brass accents, candle flicker, engraved text.
2. **The broadcast is the wow moment:** The planchette moving across letters/numbers as the Ghost speaks is the visual signature of HUSH.
3. **Accessibility non-negotiable:** WCAG AA contrast, calm mode disables motion, screen reader labels unchanged.
4. **CSS and SVG only:** No image files. All motifs (alphabet arc, planchette, sun/moon) are inline SVG or CSS.
5. **Performance maintained:** 60 FPS target on mid-range Android. Frame-rate fallback and low-power mode stay.

## Color Palette

Replace the current near-black + neon green with warm, haunted tones:

| Token | Hex | Usage |
| --- | --- | --- |
| `--bg` | #1a110b | Deep walnut, main background |
| `--bg-2` | #24170f | Secondary background, darker panels |
| `--wood` | #3a2616 | Carved wood elements, secondary surfaces |
| `--brass` | #b08a4a | Brass fixtures, borders, buttons |
| `--brass-hi` | #d9b26a | Brass highlights, bevels, light edges |
| `--cream` | #f1e4c6 | Main text, parchment background |
| `--muted` | #b9a888 | Secondary text, muted labels |
| `--blood` | #8e2a23 | Danger, Possessed, errors |
| `--blood-hi` | #c4473b | Danger highlights, error accents |
| `--spirit` | #a8dcc8 | Pale ghost-light, Ghost's voice, glow (used sparingly) |
| `--panel` | rgba(36,23,15,0.88) | Semi-transparent panels, overlays |
| `--line` | rgba(217,178,106,0.28) | Subtle borders, dividers |

**Contrast checks (WCAG AA, 4.5:1 minimum for body text):**
- `--cream` (#f1e4c6) on `--bg` (#1a110b): ~12.8:1 ✓
- `--brass` (#b08a4a) on `--wood` (#3a2616): ~5.1:1 ✓
- `--spirit` (#a8dcc8) on `--bg` (#1a110b): ~10.2:1 ✓
- `--blood` (#8e2a23) on `--cream` (#f1e4c6): ~6.3:1 ✓

## Typography

Replace Inter, Cinzel, Courier New with serif fonts that feel carved and aged:

| Font | Weights | Usage |
| --- | --- | --- |
| **IM Fell English SC** (small caps) | 400 | Display text: logo, card headers, hex bytes (with letter-spacing ~0.1em) |
| **IM Fell English** | 400, 400 italic | Ghost voice lines, headings. Italic for Ghost's own speech. |
| **Cormorant Garamond** | 500, 600, 700 | Body and UI text, buttons, labels. Minimum 17px. |

**Usage examples:**
- Logo: IM Fell English SC, 64-150px, letter-spacing 0.18em
- Ghost line: IM Fell English 400 italic, 24-32px, `--spirit` color
- Button: Cormorant Garamond 700, 17px, engraved into brass
- Hex bytes: IM Fell English SC, 11-13px, letter-spacing 0.05-0.1em
- Body: Cormorant Garamond 500, 17px, `--cream`

**Hindi:** No letter-spacing or text-transform for Devanagari. Already handled via `:lang(hi)` selector.

## Background Texture (Layered)

Every screen's background is a layered composition (CSS only):

1. **Base:** `background: var(--bg)` (#1a110b)
2. **Wood grain:** 
   ```css
   background-image: 
     repeating-linear-gradient(
       90deg, 
       rgba(58, 38, 22, 0.3) 0px, 
       rgba(58, 38, 22, 0.1) 2px, 
       transparent 2px, 
       transparent 4px
     ),
     repeating-linear-gradient(
       0deg, 
       rgba(58, 38, 22, 0.15) 0px, 
       transparent 1px, 
       transparent 8px
     );
   ```
3. **Candle light:** `radial-gradient(ellipse at center, rgba(255, 179, 71, 0.08) 0%, transparent 60%)`
4. **Vignette:** `radial-gradient(ellipse at center, transparent 30%, rgba(0, 0, 0, 0.4) 100%)`

Combine in `body::before` or `body::after` pseudo-elements for performance.

## Component Design Language

### Primary Button (Brass Plate)
- Background: linear-gradient(to bottom, `--brass-hi`, `--brass`), bevelled (inset shadow on top, light on bottom)
- Text: Cormorant Garamond 700, 17px, #1a110b (dark, engraved)
- Corner rivets: `::before` and `::after` pseudo-elements, 3px circles, positioned at corners, inset shadow
- Active state: `transform: translateY(2px)` (press-down)
- Min height: 54px; min width: 220px; border-radius: 6-8px (not pill-shaped)

### Secondary Button (Brass Outline)
- Background: transparent or `rgba(58, 38, 22, 0.3)`
- Border: 2px solid `--brass`
- Text: Cormorant Garamond 600, 15-17px, `--cream`
- Hover: border-color `--brass-hi`, slight glow
- Active: scale(0.98)

### Panel / Card
- Background: `--panel` or `--wood`
- Border: 1px solid `--brass` or `--line`
- Border-radius: 8-12px
- Optional: corner decorations (small brass triangles or circles via pseudo-elements)
- Padding: 16-24px

### Parchment Note (Clue)
- Background: `--cream`
- Text: Cormorant Garamond 500, 17px, #1a110b (ink)
- Texture: `background-image: radial-gradient(circle at 20% 30%, rgba(139, 69, 19, 0.03), transparent 50%)` (subtle age spots)
- Edges: `border-radius: 4px 2px 6px 3px` (irregular), or `clip-path` for torn edges
- Box-shadow: `0 2px 8px rgba(0, 0, 0, 0.3)`

### Brass Nameplate (Seat Tag)
- Background: linear-gradient(to bottom, `--brass-hi`, `--brass`)
- Text: IM Fell English SC, 11-12px, #1a110b, letter-spacing 0.08em
- Border: 1px solid #8b6f3a (darker brass)
- Border-radius: 4px
- Inset shadow for engraved look

### Chat Bubbles
- **Player (you):** parchment slip (cream background, ink text, torn edges)
- **Bot:** wood slip (`--wood` background, `--cream` text, border `--line`)
- **Ghost:** IM Fell English 400 italic, `--spirit` color, no background or dark wood background

## Spirit Board Motifs (Inline SVG)

Reusable SVG components for the board elements. Never use the word "Ouija".

### Arc Alphabet (A-Z)
- 26 letters arranged in an arc, top of the board.
- Font: IM Fell English SC, 16-20px, `--brass` or `--cream`.
- SVG `<text>` elements on a `<path>` (arc).
- Letters evenly spaced, curve radius ~200-250px.

### Number Row (1-9 0)
- Below the alphabet arc, centered.
- Same font and color as alphabet.

### YES / NO
- **YES:** top-left corner, with a sun motif (circle with rays, SVG `<circle>` + `<line>` rays).
- **NO:** top-right corner, with a crescent moon motif (SVG `<path>` crescent).
- Text: IM Fell English SC, 18-22px, `--brass`.

### GOOD BYE
- Centered at the bottom of the board.
- IM Fell English SC, 16-18px, `--brass`.

### Planchette (Heart-shaped Pointer)
- Heart-shaped outline with a round window in the center.
- SVG `<path>` for heart, `<circle>` for window (cut-out).
- Size: ~40-60px wide.
- Fill: semi-transparent wood (`rgba(58, 38, 22, 0.8)`), stroke: `--brass`, stroke-width: 2px.
- Window: transparent center, brass ring.
- **Motion:** drifts slowly (translate + rotate, 10-15s duration, ease-in-out infinite). Stationary in calm mode.

### SVG Organization
- Define once in `src/ui/board-motifs.tsx` or similar.
- Export as Preact components: `<ArcAlphabet />`, `<Planchette />`, `<SunMotif />`, `<MoonMotif />`, etc.
- Import and use in Title.tsx, HushOverlay.tsx.

## Screen-Specific Designs

### Title Screen
- Background: layered wood texture + candle light + vignette.
- **Board header:** 
  - Arc alphabet behind the logo.
  - YES + sun in top-left, NO + moon in top-right.
  - GOOD BYE at the bottom.
  - Planchette drifts near the center (calm mode: stationary).
  - HUSH logo carved into the board (IM Fell English SC, large, `--cream` with shadow for depth).
  - Candle remains (centered below logo, existing flicker animation).
- **Buttons:** 
  - "Play alone" and "Play with friends" as brass plates (primary style).
  - "How to play", "How does the Ghost talk?" as engraved text links (Cormorant Garamond 600, 15px, `--brass` or `--muted`, underlined).
- **Settings and language toggles:** brass chips (top-right and top-left), existing position and size.
- **Offline badge:** brass chip, `--brass` border, `--spirit` or `--brass` text.

### HushOverlay (Broadcast Screen) — The Centerpiece

This is the most complex screen. Must fit 390×844 without scrolling.

**Layout (top to bottom):**

1. **Title:** "HUSH" or "The Ghost speaks..." (IM Fell English SC, 24px, `--cream`, centered).
2. **Spirit Board:**
   - Arc alphabet (A-Z) across the top third.
   - Number row (1-9 0) below alphabet.
   - YES (sun) and NO (moon) in corners.
   - GOOD BYE at the bottom.
   - **Planchette:** starts at center or below center. As each frame decodes, glides to the letter/number corresponding to the first byte of that frame (or a representative byte). Use `transform: translate(x, y)` with `transition: transform 0.6s ease-in-out`. One glide per frame, using existing frame-heard events.
3. **Spirit Window (Spectrogram):**
   - Smaller than current (120-160px wide × 80-100px tall).
   - Brass frame: 2-3px solid `--brass`, border-radius 8px.
   - Label above or inside: "Spirit Window" (IM Fell English SC, 10-11px, `--brass`).
   - Canvas inside, same scrolling spectrogram code (1000-7000 Hz band, green phosphor).
   - Position: below the board, centered or slightly to the side.
4. **Frame Candles (Frame Chips):**
   - Each frame is a small candle icon (SVG or CSS, ~20-24px tall).
   - Unlit: dark wax, no flame.
   - Lit (frame decoded): flame appears, warm glow.
   - Arranged in a row or grid, max 3 rows if many frames.
   - Label: "Frames" (IM Fell English SC, 10px, `--muted`).
5. **Sealed Envelopes (Per-player Boxes):**
   - Each player's box becomes a wax-sealed envelope (parchment color, brass seal).
   - Name: Cormorant Garamond 600, 14px, #1a110b (ink on parchment).
   - Hex: IM Fell English SC, 10-11px, letter-spacing 0.1em, `--muted` (small, below name).
   - Wax seal: SVG circle, `--blood` fill, with a simple icon or letter embossed (optional).
   - **Closed:** seal intact, opaque.
   - **Opened:** seal breaks (animated crack via CSS clip-path or SVG path change), envelope opens (rotate or translate flap), contents revealed.
   - Arranged in a horizontal row or stacked grid, 2-3 per row.
6. **Status Line:**
   - Bottom: "Listening..." / "The message is whole · CRC-32 ✓"
   - Font: Cormorant Garamond 600, 15px, `--cream` or `--spirit`.
   - Centered.

**Interaction:**
- Planchette glides on each frame decode (listen to same events that update `frameStatus` array).
- Frame candles light up per frame.
- Sealed envelopes open only for the human player (boxOpened prop).
- Curse button (Possessed only): brass outline button, bottom-right, "Curse" (Cormorant Garamond 700, 15px). On tap, vibrate, change subtitle, play tones (existing logic).

**Spacing and fit:**
- Title: 40px
- Board (alphabet + planchette): 180-220px
- Spirit window: 100-120px
- Frame candles: 60-80px
- Envelopes: 100-140px
- Status: 30px
- Gaps: 10-16px between sections
- **Total:** ~520-650px. Fits on 844px height with safe areas.

**Fallback for small screens (360×740):**
- Reduce board size (smaller font, tighter spacing).
- Spirit window 80×60px.
- Envelopes stacked in 2 rows, smaller.
- Frame candles in 2-3 rows.

### HowToPlay, HowItWorks
- Same layered wood background.
- Slides: parchment cards with brass borders.
- Icons: replace flat icons with hand-drawn SVG or themed icons (candle, board, Ghost eyes).
- Buttons: brass plates.
- Skip: brass outline button (top-right).

### Settings
- Panel: dark wood (`--panel`), brass border.
- Toggles: brass knobs on wood tracks.
- Dropdowns: brass-outlined select, cream text.
- Labels: Cormorant Garamond 600, 16px, `--cream`.

### PlayWithFriends (Candle Circle)
- Ghost's screen: candles arranged in a circle (existing SVG or 2D canvas).
- Each candle: warm gold flame (not green).
- Background: wood texture + candle light.
- "Be the Ghost" / "Join": brass plate buttons.
- Instructions: Cormorant Garamond 500, 17px, `--cream`.

### GhostScreen, PlayerScreen
- Same HUD elements: StepBar, Chat, CluePanel, Actions, all with brass/wood/parchment styling.

### StepBar
- Each step: brass plate (inactive) or brass-hi plate (active).
- Text: Cormorant Garamond 700, 13-14px, #1a110b (engraved).
- Connector lines: `--line` or `--brass` dotted line.

### CluePanel
- Parchment note design (see above).
- Pinned during Talk and Vote phases.
- Cursed clue: `--blood` text, italic, "The Ghost's words were cursed."

### Chat
- Messages: 
  - Player (you): cream parchment slip, ink text.
  - Bot: wood slip, cream text, border `--line`.
  - Ghost: IM Fell English italic, `--spirit`, optional dark wood background.
- Max 3-4 messages visible, scrollable.

### Actions (Vote Arrows, Quick Chat, Defend, Curse)
- Vote arrows: brass outline buttons with arrow icon, name below.
- Quick chat: brass chips, icons + short text.
- Defend: brass plate button, "Defend" (Cormorant Garamond 700).
- Curse: brass outline button (Possessed only), `--blood` or `--blood-hi` glow when active.

### ChallengeScreen
- Background: dim wood (same as other overlays).
- Challenge title: IM Fell English, 26-28px, `--cream`.
- Instructions: Cormorant Garamond 500, 18px, `--cream`.
- Ready button: brass plate.
- Countdown: IM Fell English SC, 64-80px, `--brass`, centered.
- Challenge UI (song notes, knock icons, catch spirits): themed SVG icons (musical notes as brass, knocks as wood knots, spirits as pale ghost lights).

### HoldToSee
- Seal button: brass plate or parchment note with wax seal icon.
- Label: "Hold to see your role" / "Hold to see your clue" (Cormorant Garamond 600, 17px, `--cream`).
- Revealed content: 
  - Role: "HUMAN" (green → `--spirit`) or "POSSESSED" (`--blood`), IM Fell English SC, 48px.
  - Subtitle: Cormorant Garamond 500 italic, 17px, `--muted`.
  - Clue: parchment note, Cormorant Garamond 500, 18px, ink text.

### RevealScreen
- Cinematic reveal: dim all, spotlight on accused.
- Verdict: "HUMAN" (`--spirit`) or "POSSESSED" (`--blood`), IM Fell English SC, 56px.
- Subtitle: Cormorant Garamond 500 italic, 18px, `--muted`.
- Jump-scare (Possessed caught, calm mode off): red flash (`--blood`), glitch effect, scream sound (unchanged).

### EndScreen
- Background: dim wood.
- Winner: IM Fell English SC, 40-48px, `--spirit` (humans) or `--blood` (Possessed).
- Subtitle: Cormorant Garamond 500, 18px, `--cream`.
- Role list: parchment cards, name + role, brass borders.
- XP bar: brass outline, cream fill, level number in IM Fell English SC.
- Badges: brass circles or shields, icon + name, brass borders.
- Play again button: brass plate.
- Teaser: Cormorant Garamond 500 italic, 16px, `--muted`.

### GhostError
- Background: dim wood.
- Ghost line: IM Fell English italic, 24-28px, `--spirit`.
- Explanation: Cormorant Garamond 500, 17px, `--cream`.
- Action button: brass plate.

### Toasts, Loading, Offline Badge
- Toast: dark wood panel, brass border, cream text, brief (2-3s).
- Loading: "Preparing the room..." (Cormorant Garamond 600, 17px, `--cream`), candle flicker animation.
- Offline badge: brass chip, "Offline ready" (Cormorant Garamond 600, 13px, `--spirit`).

## 3D Table Scene Changes

The table scene (src/ui/table/scene.ts, effects.ts, textures.ts) gets color and texture updates only. Structure and logic unchanged.

### Color Swaps
- **Green ghost glow (#7cff9e):** replace with pale spirit light (#a8dcc8) wherever the orb or ghost effects use green.
- **Green candle flames:** replace with warm candle gold (#ffb347 or similar). Candle light point lights: change color to `new THREE.Color(0xffb347)`.
- **Green eyes (hooded figures):** replace with `--spirit` (#a8dcc8) or keep gold.

### Table Texture
- Add a faint carved-alphabet ring texture on the table top.
- In `textures.ts`, create a new canvas texture:
  - Draw the arc alphabet (A-Z) in a ring, centered on the table, using IM Fell English SC font.
  - Color: very subtle, `rgba(217, 178, 106, 0.1)` (brass-hi with low opacity).
  - Render to canvas, return as `THREE.CanvasTexture`.
  - Assign to table mesh material as a secondary map (blend with existing wood texture).
  - Alternatively, use a normalMap or bumpMap for engraved effect.

### Lighting
- Candle point lights: warm gold (`0xffb347`), intensity unchanged.
- Orb (ghost): pale spirit light (`0xa8dcc8`), intensity reduced slightly (less harsh).
- Ambient and directional lights: adjust if needed to match new palette (cooler tones, less blue).

### Effects (Bloom, Dust, Smoke)
- Bloom: existing, but tuned for gold/spirit colors instead of green.
- Dust particles: keep, slight color shift to warm (gold or cream tint).
- Smoke puffs: existing, no change needed (gray/white smoke).

### Performance
- Frame-rate fallback and low-power mode unchanged.
- Alphabet texture is baked once at init, no runtime cost.

## Motion and Animation

All motion must respect calm mode and prefers-reduced-motion.

### Calm Mode / Reduced Motion OFF:
- Candle flicker (existing): keep.
- Planchette drift (Title): slow translate + rotate, 10-15s, ease-in-out infinite.
- Planchette glide (HushOverlay): snap to letter on frame decode, smooth transition 0.6s.
- Dust motes (3D table): existing, keep.
- Frame candle light-up: fade-in flame, 0.3s.
- Envelope seal break: crack animation via clip-path or SVG, 0.4s.

### Calm Mode / Reduced Motion ON:
- Planchette: stationary (Title), no glide animation (HushOverlay, just snap to position instantly).
- Candle flicker: off (static flame sprite).
- Dust motes: off.
- Frame candles: instant light (no fade-in).
- Envelope: instant open (no crack animation).

**Implementation:**
- Check `calm` prop or `prefers-reduced-motion` media query.
- Use CSS `transition: none` or `animation: none` when calm.
- In JS (3D table, planchette glide), skip tween/animation loops.

## Accessibility

- **Contrast:** All verified above (WCAG AA).
- **Touch targets:** All buttons and interactive elements 44px minimum (unchanged from current).
- **Screen reader labels:** Unchanged. Semantic HTML, aria-labels where needed.
- **Focus indicators:** Brass outline (`--brass`) or gold outline (`--candle`), 3px, offset 3px. Same as current but with new colors.
- **Vibration:** Keep existing vibrate calls (Hush, Curse, challenge start).
- **Text for sound events:** Keep existing (subtitle lines, status updates).

## Responsive Design

- **Phone-first:** 390×844 and 360×740 tested.
- **Laptop:** 1280×720 and up. Board and elements scale up slightly, more breathing room.
- **Portrait only:** Assume portrait for phones. Landscape on laptop is fine (board scales to fit).
- **Safe areas:** Respect notches and home indicators via `env(safe-area-inset-*)`.

## Implementation Notes

1. **Start with theme.css:** Replace all color tokens, font imports, background layers. Test on Title screen.
2. **SVG motifs next:** Create board-motifs.tsx with alphabet, planchette, sun/moon, GOOD BYE. Test on Title.
3. **Buttons and components:** Update button styles (brass plate, brass outline), panels, parchment notes. Test on Settings, HowToPlay.
4. **HushOverlay:** Most complex. Break into sub-tasks (board layout, planchette glide, spirit window, frame candles, envelopes). Test on Play alone broadcast.
5. **Other screens:** Apply brass/wood/parchment to all remaining screens (Chat, StepBar, CluePanel, Actions, ChallengeScreen, HoldToSee, RevealScreen, EndScreen, GhostError, etc.).
6. **3D table:** Swap colors, add texture. Test in Play alone.
7. **Final pass:** Grep for old colors and fonts, contrast checks, calm mode test, build check.

## Success Metrics

- Playtest feedback: "This feels like a ghost game, not a tech app."
- Judges: First 30 seconds (Play alone on laptop) feel atmospheric and memorable.
- No visual or build regressions.
- Accessibility maintained.
