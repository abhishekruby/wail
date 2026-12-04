# 13 · Rituals: Design

**Status:** Dec 4, 2026. Visual and interaction design for the three parts: Break the Seal (HoldToSee), Tricky Clues (phrase pools + journal), and Rituals (6 challenges).

## Part A: The Ghost's Letter

### Visual Flow

1. **Initial state:** Dim layer (`--panel` with 88% opacity), sealed envelope in the centre (cream parchment, gold edge `--brass`, red wax seal with planchette mark `--blood`), text below: "Tap the seal three times" (Cormorant Garamond 500, 17px, `--muted`).

2. **First tap:** 
   - Seal cracks stage 1 (small crack line appears, SVG path)
   - Knock sound (low, wood knock)
   - Vibrate(50)

3. **Second tap:** 
   - Seal cracks stage 2 (crack extends, more lines)
   - Knock sound
   - Vibrate(50)

4. **Third tap:**
   - Seal breaks completely (cracks cover the seal, pieces separate slightly)
   - Knock sound
   - Vibrate(100)
   - Envelope flap opens (top edge rotates up, 300 ms animation)
   - Gold-edged card slides up from envelope (scale 0.95 → 1.0, translateY from -20px → 0, 400 ms, ease-out)
   
5. **Card appearance:**
   - Card: cream parchment background (`--cream`), gold border (2px solid `--brass`), border-radius 8px
   - Header: "The Ghost whispers…" (IM Fell English SC, 14px, `--muted`, letter-spacing 0.08em, all caps)
   - Content area below header

6. **Letter-by-letter reveal (~1.2 s):**
   - If role: show "HUMAN" or "POSSESSED" in large IM Fell English SC (42px, `--brass` for HUMAN, `--blood` for POSSESSED), letter-spacing 0.1em, each letter appears with a 100 ms delay. Below it, the subtitle appears word by word (Cormorant Garamond 500, 20px, #1a110b ink).
   - If clue: show the eerie phrasing in IM Fell English italic (24px, `--spirit`), letter by letter, then the plain wording below in Cormorant Garamond 500, 17px, #1a110b, word by word.
   - Ghost line (if clues are empty): IM Fell English italic, 24px, `--spirit`, letter by letter. E.g., "The night hides your words" (blackout) or "The mist thickens" (lost).
   - Key names (player names, "Possessed") are wrapped in `<span class="key-name">` and styled: Possessed = IM Fell English SC, `--blood`; player names = IM Fell English SC, `--brass`.

7. **After reveal completes:** A brass button appears at the bottom of the card: "I will remember" (Cormorant Garamond 700, 17px, brass plate style from spirit-board.md). No timeout shorter than 30 s (effectively: stays until tapped).

8. **On "I will remember" tap:** Card fades out, envelope fades out, dim layer fades out (300 ms), then `onDone()` is called.

### Calm Mode

- No crack animations (cracks appear instantly on each tap).
- No envelope opening animation (flap opens instantly).
- No card slide animation (card appears instantly).
- No letter-by-letter (text appears instantly).
- Still requires three taps, card stays until "I will remember" tapped.

### CSS Fix for Desktop

The bug is that `position: fixed` elements can be trapped by ancestors with `transform`, `filter`, or `contain`, creating a containing block.

**Solution:** Render the envelope and card as a portal to `document.body` using Preact's `createPortal`. The portal bypasses the ancestor's containing block and ensures the envelope is centred over the entire viewport.

### Pointer Events

Use pointer events (`onPointerDown`, not `onClick`) to handle both mouse and touch consistently. No pointer capture needed (each tap is independent, not a hold gesture).

## Part B: Tricky and Eerie Clues

### Phrase Pools

Each clue kind has a pool of at least 5 phrasings in English and Hindi. The formatter picks one based on a seed (game seed XOR round number), and remembers the last index used in that game (stored in replay memory from spec 12) to avoid repeating.

**Example pools (English):**

- **human:** "Ravi's shadow is his own", "A pure heart beats beside you: Mia", "The light touches Lena", "Sam walks in truth", "The Ghost whispers: Arjun is not mine"
- **one-of (2):** "One of Mia and Sam belongs to me", "Either Ravi or Lena is mine", "Among Mia, Sam: one heart beats for me", "One shadow falls: Mia or Lena"
- **one-of (3):** "One of Mia, Sam and Lena is mine", "Among Ravi, Arjun and Sam, the Ghost claims one", "One shadow among three: Mia, Lena, Sam"
- **next-to:** "A cold hand rests beside Ravi", "The Possessed sits at Mia's side", "One of Lena's neighbors is mine", "Death brushes against Sam"
- **same-side:** "Mia and Sam stand together", "Ravi and Lena share a fate", "The same thread binds Mia, Arjun"
- **apart (new):** "Mia and Sam stand on opposite sides", "One of Ravi, Lena is mine, not both", "Either Mia or Sam, never both"
- **far-from (new):** "The Possessed does not sit beside Ravi", "No shadow touches Mia", "Death avoids Lena's side"

Hindi pools: parallel translations with the same structure (placeholder for now: Kiro will generate them in tasks).

### Clue Panel Journal

The clue panel shows every clue the player received, grouped by round. Each round is a collapsible section (default: current round open, past rounds collapsed). Each clue line includes:

- Round label: "Round 1" (Cormorant Garamond 600, 15px, `--muted`).
- Eerie phrasing (IM Fell English italic, 20px, `--spirit`).
- Plain wording below it (Cormorant Garamond 500, 15px, `--muted`).
- Name chips (inline): each name mentioned in the clue is a small brass chip (22px height, `--brass` border, Cormorant Garamond 600, 14px, #1a110b text). Tapping a chip cycles its mark:
  - **Trusted:** green checkmark icon (✓) overlays the chip (top-right corner, 10px, `#4a7c59`).
  - **Suspect:** red X icon (✗) overlays the chip (top-right corner, 10px, `--blood`).
  - **Unknown:** no icon.

The marks are stored in component state (not persisted; reset each game).

### New Clue Kinds: Encoding

The compact clue box is 2 bytes per clue (16-bit big-endian). Existing encoding (R33 from spec 05):

- Bits 15-14: kind (00 = human, 01 = one-of, 10 = next-to, 11 = same-side)
- Bits 13-11: free or used for count in one-of
- Bits 10-0: seats (3 bits each, up to 3 seats)

**New encoding:**

- **apart:** bits 15-14 = 11 (same-side), bits 13-11 = 001 (sub-kind 1), bits 10-8 = seat a (0-7), bits 7-5 = seat b (0-7), bits 4-0 = unused (zero).
- **far-from:** bits 15-14 = 10 (next-to), bits 13-11 = 001 (sub-kind 1), bits 10-8 = seat a (0-7), bits 7-0 = unused (zero).

**Old encodings unchanged:**

- human: 00 | 000 | aaa | 00000000
- one-of (2): 01 | 010 | aaa | bbbbb000
- one-of (3): 01 | 011 | aaa | bbbcc000
- next-to (sub-kind 0): 10 | 000 | aaa | 00000000
- same-side (sub-kind 0): 11 | 000 | aaa | bbb00000

Decoding checks bits 13-11 to distinguish sub-kinds.

### isClueTrue for New Kinds

```ts
case 'apart':
  // True if exactly one of a and b is Possessed
  const aPossessed = roles[clue.a] === 'Possessed';
  const bPossessed = roles[clue.b] === 'Possessed';
  return aPossessed !== bPossessed; // XOR

case 'far-from':
  // True if neither neighbor of a is Possessed
  const n = roles.length;
  const left = (clue.a + n - 1) % n;
  const right = (clue.a + 1) % n;
  return roles[left] !== 'Possessed' && roles[right] !== 'Possessed';
```

### Bot Reasoning

Bots apply clues in `Bots.apply(bot, clue, weight)`:

```ts
case 'apart':
  // Raise suspicion of both by half weight (one is Possessed, we don't know which)
  sus[clue.a] += w / 2;
  sus[clue.b] += w / 2;
  break;

case 'far-from':
  // Lower suspicion of both neighbors (neither is Possessed)
  const left = (clue.a + n - 1) % n;
  const right = (clue.a + 1) % n;
  sus[left] = Math.max(0, sus[left] - w);
  sus[right] = Math.max(0, sus[right] - w);
  break;
```

## Part C: Rituals

### Common Layout

Every ritual screen has:

1. **Intro card (1.5 s):**
   - Wood panel background (`--wood`), brass border (2px solid `--brass`), border-radius 12px.
   - Icon at top (SVG, 64px, `--brass` or `--spirit`): a rune for Spell, a candle for Flame, a sigil for Trace, a candle trio for Lying, a wisp for Wisps, a door for Knocks, a rune arc for Song.
   - Ritual name below icon (IM Fell English SC, 32px, `--cream`, letter-spacing 0.08em).
   - One-line rule (Cormorant Garamond 500, 20px, `--muted`).
   - Fade in with scale 0.95 → 1.0 over 300 ms, hold 1.5 s, fade out.
2. **Ready + Countdown (from existing ChallengeScreen):** "Ready" button, then 3-2-1 with tick sounds.
3. **Play area:** Full screen (minus header), wood background, brass elements, spirit glow particles (small pale dots drifting slowly, calm mode: none).
4. **Result card (1.5 s):**
   - On success: "The seal breaks!" (IM Fell English italic, 36px, `--spirit`), vibrate(200), low whoosh sound, pale glow burst.
   - On failure: "The Ghost laughs" (IM Fell English italic, 36px, `--blood`), vibrate(100), low cackle sound, brief red flash.
   - Near-miss line below (Cormorant Garamond 500, 18px, `--muted`), if applicable.
   - Fade in, hold 1.5 s, fade out, then `onResult(won)`.

### 1. Spell the Name

**Intro:** Icon = a rune (letter-like shape), rule = "Spell what the Ghost showed."

**Play:**

- The planchette (heart-shaped pointer, wood fill, brass stroke, 48px wide) appears above an arc of 26 letters (A-Z, IM Fell English SC, 20px, `--cream`, arranged in a 160° arc, radius 240px from centre).
- For N letters (3 on night 1, 4 on night 3, 5 on night 5+), the planchette snaps to each letter in sequence, holds 600 ms, then moves to the next (instant snap in calm mode, ease-in-out tween otherwise). Each letter glows (`--spirit` text-shadow) while the planchette points to it, then fades to `--muted` after the planchette leaves.
- After the sequence ends, the planchette disappears and the letters return to `--cream`. The player taps the letters in order. Each tap plays a low tone (C4, E4, G4, C5 cycling), and the letter glows briefly.
- If the player taps a wrong letter, the ritual ends immediately with failure.
- If the player completes the sequence correctly, success.
- 10 s timeout (failure if not done).

**Near-miss:** "So close: N of M correct" if the player got the first N letters right but tapped a wrong one at N+1.

**Data:**
```ts
type SpellData = {
  word: string; // e.g., 'VEIL'
  letters: number[]; // indices 0-25 for A-Z
};
```

**Generator:**
```ts
const SPELL_WORDS = ['VEIL', 'MIST', 'BONE', 'HUSH', 'OMEN', 'GRAVE', 'DUSK', 'ECHO', 'LOST', 'WAIL'];

function generateSpell(night: number, rng: RNG): SpellData {
  const length = night <= 2 ? 3 : night <= 4 ? 4 : 5;
  const word = SPELL_WORDS[Math.floor(rng() * SPELL_WORDS.length)]!;
  const letters = word.slice(0, length).split('').map(c => c.charCodeAt(0) - 65);
  return { word, letters };
}

function checkSpell(data: SpellData, input: number[]): boolean {
  if (input.length !== data.letters.length) return false;
  for (let i = 0; i < data.letters.length; i++) {
    if (input[i] !== data.letters[i]) return false;
  }
  return true;
}

function checkSpellNearMiss(data: SpellData, input: number[]): number {
  let correct = 0;
  for (let i = 0; i < Math.min(input.length, data.letters.length); i++) {
    if (input[i] === data.letters[i]) correct++;
    else break; // only count prefix
  }
  return correct;
}
```

### 2. Steady the Flame

**Intro:** Icon = candle flame, rule = "Hold the flame steady for 5 seconds."

**Play:**

- A candle (tall brass holder, 80px height, flame at top 24px tall, `--candle` glow) appears at a random position.
- The flame drifts slowly in a Perlin noise pattern (or simple sine wave: `x += sin(t) * 2`, `y += cos(t * 0.7) * 2` per frame).
- Every 1 to 2 s (randomized), a "gust" event jerks the flame 60-120px in a random direction over 200 ms, then it resumes drifting. More gusts on higher nights (2 gusts on night 1, 4 on night 3, 6 on night 5+).
- A brass ring (stroke, no fill, 80px diameter) appears around the flame when the pointer is within 40px of the flame's centre. The ring fills clockwise as a progress arc (0% to 100% over 5 s) while the pointer stays on the flame. If the pointer leaves, the arc drains at 2× speed.
- Win if the arc reaches 100% before the 10 s timeout.

**Near-miss:** "So close: N of 5 seconds" if the arc reached at least 80% (4 s).

**Data:**
```ts
type FlameData = {
  gusts: number; // number of gusts (2, 4, or 6)
};
```

**Generator:**
```ts
function generateFlame(night: number, rng: RNG): FlameData {
  const gusts = night <= 2 ? 2 : night <= 4 ? 4 : 6;
  return { gusts };
}

function checkFlame(onTimeMs: number): boolean {
  return onTimeMs >= 4800; // allow 200 ms margin
}

function checkFlameNearMiss(onTimeMs: number): number {
  return Math.floor(onTimeMs / 1000); // seconds held
}
```

### 3. Trace the Sigil

**Intro:** Icon = sigil path (spiral), rule = "Trace the sigil before it fades."

**Play:**

- A faint path (stroke: 3px, `--line`, dashed or solid, depending on night) appears: spiral (night 1-2), zigzag (night 3-4), or loop (night 5+). The path is a sequence of 8-12 points connected by lines, with a "start" marker (small brass circle) and an "end" marker (small spirit glow circle).
- The player drags from start to end. As the pointer moves, a thicker ink line (`--spirit`, 4px stroke) follows it.
- The path fades out over 7 s (opacity 1.0 → 0.0).
- After 7 s or when the player reaches the end marker, check: for each path segment (line from point A to point B), calculate the minimum distance from the ink line to the segment. If the total coverage is >= 85%, win.

**Near-miss:** "So close: N% traced" if 70% <= coverage < 85%.

**Data:**
```ts
type SigilData = {
  path: Array<{ x: number; y: number }>; // points in screen coordinates (0-1 normalized)
  tolerance: number; // max distance in px for a traced point to count
};
```

**Generator:**
```ts
function generateSigil(night: number, rng: RNG): SigilData {
  const tolerance = night <= 2 ? 30 : night <= 4 ? 20 : 15;
  const shape = night <= 2 ? 'spiral' : night <= 4 ? 'zigzag' : 'loop';
  const path = makePath(shape, rng); // helper generates normalized points
  return { path, tolerance };
}

function checkSigil(traced: Array<{ x: number; y: number }>, data: SigilData): number {
  // Calculate what % of the target path is covered by traced points within tolerance
  let covered = 0;
  for (let i = 0; i < data.path.length - 1; i++) {
    const a = data.path[i]!;
    const b = data.path[i + 1]!;
    // Check if any traced point is within tolerance of the segment a-b
    for (const p of traced) {
      const dist = distanceToSegment(p, a, b);
      if (dist <= data.tolerance) {
        covered++;
        break; // segment is covered
      }
    }
  }
  return Math.floor((covered / (data.path.length - 1)) * 100);
}
```

### 4. The Lying Candle

**Intro:** Icon = three candles, rule = "Find the candle that lies."

**Play:**

- 5 to 7 candles (night 1-2: 5, night 3-4: 6, night 5+: 7) appear in a horizontal row. Each flickers at 1 Hz (on 400 ms, off 400 ms, repeat), except one "liar" candle which flickers at 0.8 Hz (on 500 ms, off 500 ms) or 1.3 Hz (on 300 ms, off 300 ms).
- The player taps one candle. If it's the liar, win. Otherwise, fail.
- 8 s timeout.

**Near-miss:** None (binary).

**Data:**
```ts
type LyingCandleData = {
  count: number; // 5, 6, or 7
  liar: number; // index 0..count-1
};
```

**Generator:**
```ts
function generateLyingCandle(night: number, rng: RNG): LyingCandleData {
  const count = night <= 2 ? 5 : night <= 4 ? 6 : 7;
  const liar = Math.floor(rng() * count);
  return { count, liar };
}

function checkLyingCandle(data: LyingCandleData, tapped: number): boolean {
  return tapped === data.liar;
}
```

### 5. Banish the Wisps

**Intro:** Icon = wisp (pale circle with glow), rule = "Banish the pale wisps only."

**Play:**

- Pale wisps (`--spirit`, 32px diameter, soft glow) and red wisps (`--blood`, 32px diameter, no glow) drift in from the edges of the screen at random times (spawn every 400-800 ms). Each drifts in a straight line across the screen at 60 px/s and despawns when it leaves the opposite edge.
- The player taps each wisp. Tapping a pale wisp scores +1 (vibrate(20), tick sound). Tapping a red wisp ends the ritual with failure immediately.
- Win if the player taps N pale wisps with no red wisps tapped in 8 s. N = 4 (night 1-2), 6 (night 3-4), 8 (night 5+).

**Near-miss:** "So close: N of M pale, K red struck" if the player tapped at least M-1 pale but also tapped a red, or ran out of time.

**Data:**
```ts
type WispsData = {
  pale: number; // 4, 6, or 8
  red: number; // number of red wisps to spawn (always equals pale + 2)
};
```

**Generator:**
```ts
function generateWisps(night: number, rng: RNG): WispsData {
  const pale = night <= 2 ? 4 : night <= 4 ? 6 : 8;
  const red = pale + 2; // slightly more red than pale for challenge
  return { pale, red };
}

function checkWisps(paleTapped: number, redTapped: number, data: WispsData): boolean {
  return paleTapped >= data.pale && redTapped === 0;
}

function checkWispsNearMiss(paleTapped: number, redTapped: number, data: WispsData): { pale: number; red: number } {
  return { pale: paleTapped, red: redTapped };
}
```

### 6. Keep Count and Song (Restyled)

**Count the knocks:**

- Replace the door icon with a brass plate (120×80px, `--brass` background, bevelled edges, inset shadow).
- As each knock plays, a tally mark (vertical line, 3px wide, `--cream`) appears on the plate, engraved style (inset shadow).
- After the knocks end, the plate shows the total count in IM Fell English SC (32px, #1a110b engraved text).
- Three choices appear below as brass chips (same style as before): [count - 1, count, count + 1], shuffled.

**Song:**

- Replace the rune buttons with an arc of 4 runes (moon, star, sun, sparkle) arranged in a 90° arc.
- The planchette points to each rune in sequence (same as Spell), then disappears.
- The player taps the runes in order. Each tap glows the rune with `--spirit` and plays its tone.

## Accessibility

- All rituals work with keyboard (tab to focus elements, space/enter to tap, arrow keys to move in Trace).
- All motion respects calm mode.
- All sounds respect the sound setting.
- All vibrations respect the device's vibration setting.
- Screen reader labels for every interactive element.

## Part D: The Verdict

### Visual Flow

After all players have voted (or time runs out), the game transitions to the **vote tally screen** before the reveal.

1. **Vote tally screen:**
   - Wood panel background (`--wood`), centred card (max-width 600px).
   - Header: "The votes are cast" (IM Fell English SC, 28px, `--cream`, letter-spacing 0.08em).
   - Each vote appears one by one (~0.9 s each):
     - A brass arrow (SVG, 32px wide, `--brass` stroke, pointing right) fades in from voter's side to target's side of the card.
     - A tally line appears below the header: "Mia → Sam" (Cormorant Garamond 500, 20px, `--cream`).
     - The name plates (brass rectangles, IM Fell English SC, 14px, #1a110b text) on the sides of the card update with running counts: e.g., "Sam: 2", "Ravi: 1".
     - Tick sound and vibrate(30) for each vote reveal.
   - After all votes are revealed, the tally holds for 1.5 s.
   - Final line appears at the bottom: "The table has chosen… Sam" (IM Fell English italic, 24px, `--spirit`), drumroll or heartbeat sound (3 beats, low, 300 ms each).
   - If tied, show "The Ghost breaks the tie" (IM Fell English italic, 24px, `--spirit`) for 1.5 s, then "The table has chosen… Sam".
   - Tally stays visible until the player taps 'Continue' (brass button, Cormorant Garamond 700, 17px, appears at bottom after the final line is shown).

2. **Reveal screen (HUMAN/POSSESSED):**
   - Existing dim + heartbeat + big text reveal, but now:
     - After the reveal is shown (HUMAN or POSSESSED), wait at least 2 s, then show 'Continue' button (brass plate style).
     - The reveal stays until the player taps 'Continue'.

3. **Challenge result screen:**
   - After a challenge ends (success or failure), the result card shows (from Part C), but now:
     - Wait at least 2 s, then show 'Continue' button (brass plate style).
     - The result stays until the player taps 'Continue'.

4. **Status messages (e.g., "Your clue will be foggy"):**
   - Any status message that currently auto-skips now waits at least 2 s, then shows 'Continue' button.
   - The message stays until the player taps 'Continue'.

### Calm Mode

- Vote arrows fade in instantly (no animation).
- Final line appears instantly (no drumroll sound in calm mode).
- Continue button appears after minimum wait (2 s), no longer.

### Controller Events

The play-alone controller emits a new event type:

```ts
type ControllerEvent =
  | { kind: 'votes-tally'; votes: Array<{ from: number; to: number }> }
  | ... // existing events
```

The UI listens for `'votes-tally'`, displays the tally screen, and calls `controller.acknowledge()` when the player taps 'Continue'.

The existing `'reveal'` and `'challenge-result'` events now also wait for `acknowledge()` before proceeding.

### Implementation Strategy

- Add `acknowledge()` calls in the controller after emitting `'votes-tally'`, `'reveal'`, and `'challenge-result'`.
- Update the UI components (PlayAlone.tsx, RevealScreen.tsx, ChallengeScreen.tsx) to show a 'Continue' button after the minimum wait (2 s), and call `controller.acknowledge()` when tapped.
- Update the R26 test helpers (`tests/app/play-alone-helpers.test.ts`) to auto-acknowledge these new wait points in tests.

## Implementation Notes

- The night number is stored in sessionStorage (`hush.night`, integer, starts at 1, increments after each game, survives remount).
- `pickRitual(night, lastTwo, rng)` lives in `src/game/challenges.ts` and is shared by PlayAlone and PlayerScreen.
- Each ritual's generator and checker is a pure function in `src/game/challenges.ts`, with property tests.
- The ChallengeScreen component receives `{ kind, data, night }` and renders the appropriate ritual UI in `src/ui/ChallengeScreen.tsx`.
- The intro card, countdown, and result card are shared components in ChallengeScreen; each ritual is a subcomponent (SpellPlay, FlamePlay, etc.).
