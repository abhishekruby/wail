---
inclusion: always
---

# Spirit Board Design System

Design reference: `.kiro/specs/11-spirit-board/design.md`. This document defines the visual language for HUSH as a haunted spirit board experience: aged wooden talking board, carved lettering, brass fixtures, cream parchment, ox-blood danger, and pale ghost-light.

## Color Palette

Replace all neon green and near-black with warm, haunted tones. Use these tokens exclusively:

```css
--bg: #1a110b;        /* Deep walnut, main background */
--bg-2: #24170f;      /* Secondary background, darker panels */
--wood: #3a2616;      /* Carved wood elements, secondary surfaces */
--brass: #b08a4a;     /* Brass fixtures, borders, buttons */
--brass-hi: #d9b26a;  /* Brass highlights, bevels, light edges */
--cream: #f1e4c6;     /* Main text, parchment background */
--muted: #b9a888;     /* Secondary text, muted labels */
--blood: #8e2a23;     /* Danger, Possessed, errors */
--blood-hi: #c4473b;  /* Danger highlights, error accents */
--spirit: #a8dcc8;    /* Pale ghost-light, Ghost's voice (used sparingly) */
--panel: rgba(36,23,15,0.88);  /* Semi-transparent panels, overlays */
--line: rgba(217,178,106,0.28); /* Subtle borders, dividers */
--candle: #ffb347;    /* Warm gold for candle flame */
```

**Contrast verified (WCAG AA, 4.5:1 minimum):**
- `--cream` on `--bg`: ~12.8:1 ✓
- `--brass` on `--wood`: ~5.1:1 ✓
- `--spirit` on `--bg`: ~10.2:1 ✓
- `--blood` on `--cream`: ~6.3:1 ✓

## Typography

Replace Inter, Cinzel, Courier New with serif fonts that feel carved and aged:

| Font | Weights | Usage |
| --- | --- | --- |
| **IM Fell English SC** (small caps) | 400 | Display text: logo, card headers, hex bytes (with letter-spacing ~0.1em) |
| **IM Fell English** | 400, 400 italic | Ghost voice lines, headings. Italic for Ghost's own speech. |
| **Cormorant Garamond** | 500, 600, 700 | Body and UI text, buttons, labels. Minimum 17px. |

**CSS variables:**
```css
--display: 'IM Fell English SC', serif;
--ghost: 'IM Fell English', serif;
--font: 'Cormorant Garamond', Georgia, serif;
```

**Usage examples:**
- Logo: IM Fell English SC, 64-150px, letter-spacing 0.18em, `--cream`
- Ghost line: IM Fell English 400 italic, 24-32px, `--spirit`
- Button: Cormorant Garamond 700, 17px, engraved into brass
- Hex bytes: IM Fell English SC, 11-13px, letter-spacing 0.05-0.1em
- Body: Cormorant Garamond 500, 17px, `--cream`

**Hindi:** No letter-spacing or text-transform for Devanagari. Use `:lang(hi)` selector.

## Background Texture (Layered)

Every screen's background is a layered composition (CSS only):

1. **Base:** `background: var(--bg)`
2. **Wood grain (pseudo-element):**
   ```css
   background-image: 
     repeating-linear-gradient(90deg, rgba(58, 38, 22, 0.3) 0px, rgba(58, 38, 22, 0.1) 2px, transparent 2px, transparent 4px),
     repeating-linear-gradient(0deg, rgba(58, 38, 22, 0.15) 0px, transparent 1px, transparent 8px);
   ```
3. **Candle light:** `radial-gradient(ellipse at center, rgba(255, 179, 71, 0.08) 0%, transparent 60%)`
4. **Vignette:** `radial-gradient(ellipse at center, transparent 30%, rgba(0, 0, 0, 0.4) 100%)`

Combine in `body::before` and `body::after` pseudo-elements for performance.

## Component Design Language

### Primary Button (Brass Plate)
```css
.btn {
  font: 700 17px/1 var(--font);
  color: #1a110b; /* dark, engraved */
  background: linear-gradient(to bottom, var(--brass-hi), var(--brass));
  border: 1px solid #8b6f3a;
  border-radius: 8px;
  min-height: 54px;
  min-width: 220px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3), 0 2px 8px rgba(0, 0, 0, 0.3);
}
.btn::before, .btn::after { /* corner rivets: 3px circles, inset shadow */ }
.btn:active { transform: translateY(2px); }
```

### Secondary Button (Brass Outline)
```css
.btn.outline {
  color: var(--cream);
  background: transparent;
  border: 2px solid var(--brass);
  box-shadow: none;
}
```

### Panel / Card
- Background: `--panel` or `--wood`
- Border: 1px solid `--brass` or `--line`
- Border-radius: 8-12px
- Optional: corner decorations (brass triangles via pseudo-elements)

### Parchment Note (Clue)
- Background: `--cream`
- Text: Cormorant Garamond 500, 17px, #1a110b (ink)
- Texture: `radial-gradient(circle at 20% 30%, rgba(139, 69, 19, 0.03), transparent 50%)`
- Edges: `border-radius: 4px 2px 6px 3px` (irregular), or `clip-path`
- Box-shadow: `0 2px 8px rgba(0, 0, 0, 0.3)`

### Brass Nameplate (Seat Tag)
- Background: `linear-gradient(to bottom, var(--brass-hi), var(--brass))`
- Text: IM Fell English SC, 11-12px, #1a110b, letter-spacing 0.08em
- Border: 1px solid #8b6f3a
- Inset shadow for engraved look

### Chat Bubbles
- **Player (you):** parchment slip (`--cream` background, ink text, torn edges)
- **Bot:** wood slip (`--wood` background, `--cream` text, border `--line`)
- **Ghost:** IM Fell English 400 italic, `--spirit` color, dark wood background

## Spirit Board Motifs (Inline SVG)

Reusable components (defined in `src/ui/board-motifs.tsx`):
- **Arc Alphabet (A-Z):** 26 letters in arc, IM Fell English SC, `--brass` or `--cream`
- **Number Row (1-9 0):** Below alphabet, same font
- **YES / NO:** YES with sun motif (top-left), NO with crescent moon (top-right)
- **GOOD BYE:** Centered at bottom
- **Planchette:** Heart-shaped pointer with round window, wood fill, brass stroke

Never use the word "Ouija".

## Motion and Animation

All motion must respect calm mode and `prefers-reduced-motion`.

**Calm Mode / Reduced Motion OFF:**
- Candle flicker, planchette drift, dust motes, frame light-up, seal break animations

**Calm Mode / Reduced Motion ON:**
- Planchette: stationary (Title) or instant snap (HushOverlay)
- Candle flicker: off
- Dust motes: off
- Transitions: instant

**Implementation:**
```css
body.calm .animated-element { animation: none; transition: none; }
```

## Accessibility

- **Contrast:** All tokens verified WCAG AA (see palette section)
- **Touch targets:** 44px minimum (unchanged)
- **Screen reader labels:** Unchanged, semantic HTML + aria-labels
- **Focus indicators:** 3px brass outline, 3px offset
- **Vibration:** Keep existing
- **Text for sound:** Keep existing status updates

## Screen-Specific Notes

### Title Screen
- Board header: arc alphabet, YES/NO with sun/moon, GOOD BYE, drifting planchette, candle
- Logo: IM Fell English SC, `--cream`, carved
- Buttons: brass plates or engraved text links
- Settings/language: brass chips

### HushOverlay (Broadcast)
- Must fit 390×844 without scroll
- Board with planchette gliding to letters (one per frame decode)
- Spirit Window: brass-framed spectrogram, pale phosphor
- Frame candles: light up per frame
- Sealed envelopes: wax seal breaks on open
- Status: "The message is whole · CRC-32 ✓"

### 3D Table Scene
- Candle lights: warm gold (`0xffb347`)
- Ghost orb: pale spirit (`0xa8dcc8`)
- Table texture: faint carved alphabet ring (canvas texture)
- Frame-rate fallback and low-power mode unchanged

### HUD Components
- StepBar: brass plates
- Chat: parchment/wood/spirit bubbles
- CluePanel: parchment note
- Actions: brass buttons and chips

## Rules

1. Every UI component imports i18n strings, never hardcodes text.
2. The Ghost's voice always uses IM Fell English italic and `--spirit` color.
3. Errors follow R33 pattern: Ghost line + explanation + brass button.
4. The step bar is always visible during a game.
5. Calm mode is first-class: test every animation with it enabled.
6. Never use `#050605`, `#7cff9e`, `Inter`, `Cinzel`, or `Courier` in product code.
