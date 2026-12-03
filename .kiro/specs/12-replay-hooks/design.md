# Design: Replay hooks for Play alone

**Version:** 1.0  
**Date:** 2026-12-03  
**Depends on:** requirements.md

## Architecture

### Layer placement (follows `structure.md`)

- **`src/game/`** (pure, no DOM, no Web Audio):
  - `greeting.ts`: `ghostGreeting(memory, names, rng, lang)` pure function (R40)
  - `near-miss.ts`: `nearMiss(votes, roles, myVote, myRole, names, t)` pure function (R43)
  - `ranks.ts`: `rankName(xp)` pure function (R45)
  - `memory.ts`: types for `Memory`, `loadMemory()`, `saveMemory()`, `updateMemory()` (R39, R44)

- **`src/app/play-alone.ts`** (controller, pure logic, no DOM):
  - Accept optional `forcedEvent` or `night` in `PlayAloneOptions` (R48)
  - Emit a new `greeting` event at the start with the Ghost's greeting line (R41)
  - Pass final votes, roles, and human's vote in the `end` event for near-miss calculation (R43)

- **`src/ui/`**:
  - `Title.tsx`: load memory, call `ghostGreeting`, show the greeting, show score (R40, R46)
  - `PlayAlone.tsx`: handle `greeting` event, show the greeting as a status or toast (R41); track session-scoped `night` counter (R48)
  - `RevealScreen.tsx`: add cinematic (heartbeat, pulse, vibration, flip, sting) (R42)
  - `EndScreen.tsx`: call `nearMiss`, show the line, show score, add "Next night" countdown button (R43, R46, R47); update memory on mount (R44)
  - `i18n/en.ts`, `i18n/hi.ts`: add all new strings (R49)

### Data flow

```
Title.tsx loads memory → calls ghostGreeting → shows greeting on screen
         ↓
User taps Play alone
         ↓
PlayAlone.tsx: night counter (session var), pass forcedEvent to controller
         ↓
Controller: emit greeting event → emit end event with votes and roles
         ↓
EndScreen.tsx: call nearMiss → show line, update memory → show countdown
         ↓
Countdown hits 0 → PlayAlone.tsx restarts with night++
```

## Pure functions

### `src/game/memory.ts`

```typescript
export interface Memory {
  nights: number;
  lastWinner: 'living' | 'possessed' | null;
  lastRole: 'Living' | 'Possessed' | null;
  lastVotedFor: number | null; // seat voted for (-1 = abstain, null = was banished)
  lastPossessed: number | null; // seat of the Possessed
  lastFooled: boolean; // true if voted for Living or did not vote for Possessed
  streak: number; // win streak for the same side
  humanWins: number;
  ghostWins: number;
  lastGreeting: string; // last greeting shown (avoid repeats)
}

export function loadMemory(get: (k: string) => string | null): Memory {
  try {
    const raw = get('hush.memory.v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      // Validate required fields
      if (
        typeof parsed.nights === 'number' &&
        typeof parsed.humanWins === 'number' &&
        typeof parsed.ghostWins === 'number'
      ) {
        return { ...defaultMemory(), ...parsed };
      }
    }
  } catch {
    // Parse failed, return default
  }
  return defaultMemory();
}

export function saveMemory(memory: Memory, set: (k: string, v: string) => void): void {
  try {
    set('hush.memory.v1', JSON.stringify(memory));
  } catch {
    // localStorage full or private mode, ignore
  }
}

export function updateMemory(
  memory: Memory,
  winner: 'living' | 'possessed',
  myRole: 'Living' | 'Possessed',
  myVote: number | null,
  possessedSeat: number,
  greeting: string
): Memory {
  const myVotedFor = myVote ?? -1; // -1 = abstain
  const fooled = myRole === 'Living' && (myVotedFor === -1 || myVote !== possessedSeat);
  const sameSideWon =
    (winner === 'living' && myRole === 'Living') ||
    (winner === 'possessed' && myRole === 'Possessed');

  return {
    nights: memory.nights + 1,
    lastWinner: winner,
    lastRole: myRole,
    lastVotedFor: myVotedFor,
    lastPossessed: possessedSeat,
    lastFooled: fooled,
    streak: sameSideWon ? memory.streak + 1 : 0,
    humanWins: memory.humanWins + (winner === 'living' ? 1 : 0),
    ghostWins: memory.ghostWins + (winner === 'possessed' ? 1 : 0),
    lastGreeting: greeting,
  };
}

function defaultMemory(): Memory {
  return {
    nights: 0,
    lastWinner: null,
    lastRole: null,
    lastVotedFor: null,
    lastPossessed: null,
    lastFooled: false,
    streak: 0,
    humanWins: 0,
    ghostWins: 0,
    lastGreeting: '',
  };
}
```

### `src/game/greeting.ts`

```typescript
import type { Memory } from './memory.js';
import type { RNG } from './types.js';

export function ghostGreeting(
  memory: Memory,
  names: string[],
  rng: RNG,
  lang: 'en' | 'hi'
): string {
  const templates = greetingTemplates(lang);

  let pool: string[];
  if (memory.nights === 0) {
    pool = templates.firstVisit;
  } else if (memory.streak >= 3) {
    pool = templates.longStreak;
  } else if (memory.lastRole === 'Possessed') {
    pool = templates.afterPossessed;
  } else if (memory.lastWinner === 'living') {
    pool = templates.afterWinning;
  } else {
    pool = templates.afterLosing;
  }

  // Pick a line that's not the last greeting
  let picked: string;
  let attempts = 0;
  do {
    const idx = Math.floor(rng() * pool.length);
    picked = pool[idx]!;
    attempts++;
  } while (picked === memory.lastGreeting && attempts < 10);

  return picked;
}

function greetingTemplates(lang: 'en' | 'hi'): {
  firstVisit: string[];
  afterWinning: string[];
  afterLosing: string[];
  afterPossessed: string[];
  longStreak: string[];
} {
  if (lang === 'hi') {
    return {
      firstVisit: [
        'तुम नए हो। देखते हैं तुम कितनी देर टिकते हो।',
        'एक और आत्मा आई है। स्वागत है।',
        'पहली रात। ये आख़िरी नहीं होगी।',
      ],
      afterWinning: [
        'तुम फिर आए हो। किस्मत लाए हो या दिमाग़?',
        'पिछली बार जीते थे। अब देखते हैं।',
        'फिर से यहाँ? साहस है।',
      ],
      afterLosing: [
        'हारने के बाद लौट आए। बहादुर हो।',
        'पिछली रात तुम हारे थे। फिर से कोशिश करो।',
        'मैं जीता था। तुम फिर आए हो?',
      ],
      afterPossessed: [
        'पिछली बार तुम भूत थे। अब?',
        'तुमने सबको मूर्ख बनाया था। आज देखते हैं।',
        'भूत से इंसान। अच्छा बदलाव।',
      ],
      longStreak: [
        'तीसरी बार। तुम नहीं थकते?',
        'तुम मुझसे डरते नहीं। अच्छा है।',
        'तुम्हारी लकीर लंबी है। देखते हैं।',
      ],
    };
  }

  return {
    firstVisit: [
      'You are new. Let us see how long you last.',
      'Another soul arrives. Welcome.',
      'First night. It will not be the last.',
    ],
    afterWinning: [
      'You came back. Was it luck or wit?',
      'You won last time. We shall see.',
      'Here again? Brave.',
    ],
    afterLosing: [
      'You lost and yet you return. Brave.',
      'Last night you lost. Try again.',
      'I won. You came back?',
    ],
    afterPossessed: [
      'Last time you were the Possessed. And now?',
      'You fooled them all. Let us see today.',
      'Possessed to Human. A change.',
    ],
    longStreak: [
      'Third time. You do not tire?',
      'You do not fear me. Good.',
      'Your streak is long. We shall see.',
    ],
  };
}
```

### `src/game/near-miss.ts`

```typescript
import type { Role } from './types.js';
import type { Strings } from '../ui/i18n/en.js';

export function nearMiss(
  votes: Map<number, number>, // seat → vote count
  roles: Role[],
  myVote: number | null, // seat I voted for (-1 = abstain, null = was banished)
  myRole: 'Living' | 'Possessed',
  names: string[],
  t: Strings
): string | null {
  const possessedSeat = roles.findIndex((r) => r === 'Possessed');
  if (possessedSeat === -1) return null;

  const possessedVotes = votes.get(possessedSeat) ?? 0;
  const maxVotes = Math.max(...Array.from(votes.values()));
  const tied = Array.from(votes.entries()).filter(([_, count]) => count === maxVotes);

  // If Possessed was tied for most votes but not chosen
  if (tied.length > 1 && tied.some(([seat]) => seat === possessedSeat)) {
    return t.nearMissTied(names[possessedSeat]!);
  }

  // If Possessed had one vote less than the banished player
  if (possessedVotes === maxVotes - 1 && possessedVotes > 0) {
    return t.nearMissOneVote(names[possessedSeat]!);
  }

  // If I voted correctly but others didn't
  if (myRole === 'Living' && myVote === possessedSeat && possessedVotes < maxVotes) {
    return t.nearMissSawThrough(names[possessedSeat]!);
  }

  // If I was fooled (voted for a Living or abstained)
  if (myRole === 'Living' && myVote !== null && myVote !== -1 && myVote !== possessedSeat) {
    const votedRole = roles[myVote];
    if (votedRole === 'Living') {
      return t.nearMissFooled(names[possessedSeat]!);
    }
  }

  return null;
}
```

### `src/game/ranks.ts`

```typescript
export function rankName(xp: number, lang: 'en' | 'hi'): string {
  if (lang === 'hi') {
    if (xp < 300) return 'संदेही'; // Skeptic
    if (xp < 600) return 'खोजी'; // Seeker
    if (xp < 900) return 'माध्यम'; // Medium
    if (xp < 1200) return 'आत्मा-पाठक'; // Spirit-reader
    return 'भूत-निकाल'; // Exorcist
  }

  if (xp < 300) return 'Skeptic';
  if (xp < 600) return 'Seeker';
  if (xp < 900) return 'Medium';
  if (xp < 1200) return 'Spirit-reader';
  return 'Exorcist';
}
```

## Controller changes (`src/app/play-alone.ts`)

### New options

```typescript
export interface PlayAloneOptions {
  rng: RNG;
  wait: (ms: number) => Promise<void>;
  fast: boolean;
  forceRole?: 'human' | 'possessed';
  forcedEvent?: Event | null; // R48: force first event
  night?: number; // R48: night number for guaranteed twist
}
```

### New event

```typescript
export interface PlayAloneEvents {
  // ... existing events
  'greeting': { line: string }; // R41
  'end': {
    winner: 'living' | 'possessed';
    stats: GameResult;
    roundClues: RoundClueRecord[];
    votes: Map<number, number>; // seat → vote count (R43)
    myVote: number | null; // seat I voted for or -1 if abstain (R43)
    possessedSeat: number; // (R43)
  };
}
```

### Logic changes

In `start()`, after roles are assigned:
1. Load memory (or accept it as a param if passed from UI).
2. Call `ghostGreeting(memory, names, rng, lang)` where `lang` comes from settings.
3. Emit `greeting` event with the line.
4. If `night` is provided, map it to a forced event: night 1 → null, night 2 → `'blackout'`, night 3 → `'double'`, night 4 → `'silence'`, night 5+ → call `pickEvent` as usual.

In the round loop, use the forced event for round 1 if `forcedEvent` is set.

In `votingPhase()`, track the human's vote (or -1 if they abstained).

In the `end` event, include `votes`, `myVote`, and `possessedSeat`.

## UI changes

### `src/ui/Title.tsx`

On mount:
1. Load memory with `loadMemory((k) => localStorage.getItem(k))`.
2. Generate a placeholder `names` array (5 bot names from `BOT_NAMES`).
3. Call `ghostGreeting(memory, names, seededRNG(Date.now()), lang)`.
4. Show the greeting as a Ghost line above the buttons.
5. Show the score: `t.ghostScoreLine(memory.humanWins, memory.ghostWins, memory.streak)` (small, below the logo).

### `src/ui/PlayAlone.tsx`

Track a session-scoped `night` counter (module-level variable, initialized to 1 on first import, incremented on each new game within the same tab session).

Pass `night` to the controller as `night: currentNight`.

On `greeting` event, show the line as a status message or a brief toast at the top.

### `src/ui/RevealScreen.tsx` (R42)

On mount, run the cinematic:
1. Check calm mode and `prefers-reduced-motion`.
2. If calm: wait 1 s, vibrate once (100 ms), show verdict, play sting, done.
3. If not calm:
   - Start a speeding heartbeat (synthesized low-pitched thump at 0.9 Hz, then 1.2 Hz, then 1.5 Hz, pitch rising).
   - Screen pulse: oscillate brightness or scale (CSS animation or inline style).
   - Vibrate pattern: 100 ms, 50 ms gap, 100 ms, 50 ms gap, 100 ms.
   - After 2.5 s, flip name plate (CSS transform or class toggle) and show verdict.
   - Play sting (existing `sting` function).
4. User may tap anywhere to skip to verdict immediately.

Minimum duration: 3 s (as per the existing wait in `play-alone.ts`).

### `src/ui/EndScreen.tsx` (R43, R44, R46, R47)

On mount:
1. Call `nearMiss(votes, roles, myVote, myRole, names, t)` (votes and myVote come from the `end` event).
2. If the result is not null, show it as a line below the roles list.
3. Load memory (or accept it as a prop if passed from PlayAlone).
4. Call `updateMemory(memory, winner, myRole, myVote, possessedSeat, greetingShown)` where `greetingShown` is the greeting from the `greeting` event (pass it down through state).
5. Save the updated memory with `saveMemory`.
6. Show the score: `t.ghostScoreLine(memory.humanWins, memory.ghostWins, memory.streak)` below the XP bar.
7. Replace the "Level N" text with `rankName(xp, lang)`.
8. The primary button is "Next night" with a 5 s countdown ring (CSS animation: `@keyframes countdown` on a pseudo-element, `animation-duration: 5s`, `animation-fill-mode: forwards`).
9. On countdown end, call `onPlayAgain()` which triggers a new Play alone session.
10. If user taps anywhere else or taps "Back to title", cancel the countdown (remove the class, change button text to "Play again").

### `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts` (R49)

Add:
- Greeting templates (moved to `src/game/greeting.ts`, but strings stay here if that's the convention; actually, the templates are in the pure function, so they can be in `greeting.ts`).
- Near-miss lines: `nearMissTied`, `nearMissOneVote`, `nearMissSawThrough`, `nearMissFooled`.
- Ghost score line: `ghostScoreLine(humanWins, ghostWins, streak)`.
- Event announcements: `eventAnnouncedBlackout`, `eventAnnouncedDouble`, `eventAnnouncedSilence`.
- "Next night" button text, rank names (already done in `rankName` function, but keys needed: `rankSkeptic`, `rankSeeker`, `rankMedium`, `rankSpiritReader`, `rankExorcist`).

Actually, the `greeting.ts` function returns English or Hindi strings directly based on `lang`, so the templates are in the pure function. The i18n file only needs keys for near-miss, score, and announcements.

## CSS changes

Add classes and animations:
- `.ghost-greeting` on title screen (display font, green, medium size).
- `.ghost-score-small` on title screen (muted color, small size).
- `.near-miss-line` on end screen (muted color, italic).
- `.ghost-score` on end screen (below XP bar).
- `.countdown-ring` on "Next night" button (pseudo-element with `@keyframes countdown`).
- `.reveal-pulse` animation for RevealScreen (brightness or scale oscillation).

All use CSS tokens from `haunted-ui.md` (R50).

## Tests

### Unit tests

- `tests/game/memory.test.ts`: `loadMemory` with valid, missing, and corrupt data; `updateMemory` with example games.
- `tests/game/near-miss.test.ts`: `nearMiss` with example votes (tied, one vote away, saw through, fooled, no near-miss).
- `tests/game/ranks.test.ts`: `rankName` for each threshold.
- `tests/app/play-alone-night.test.ts`: controller with `night` 1–5, verify correct events.

### Property tests

- `tests/game/greeting.prop.test.ts`: `ghostGreeting` never returns the same line twice in a row (run with many memories, check `picked !== memory.lastGreeting`).

### Integration test

- `tests/ui/end-screen-countdown.test.ts` (optional, Vitest + happy-dom): mount EndScreen, verify countdown starts, mock timer, verify callback fires at 5 s.

### Grep test

- `tests/ui/no-hardcoded-colors.test.ts`: `grep -rn 'color: #' src/ui/` excludes the new files, or the new files only use `var(--...)`.

## Edge cases

1. **Memory corrupt:** `loadMemory` defaults gracefully (R39).
2. **No localStorage:** `saveMemory` catches and ignores (R44).
3. **User taps during countdown:** cancel the countdown, change button text (R47).
4. **Same greeting picked twice by chance:** `ghostGreeting` retries up to 10 times (R40).
5. **Night counter wraps:** no issue, `pickEvent` handles any round >= 5 (R48).
6. **Calm mode skips cinematic:** 1 s, no animation, single vibration (R42).
7. **User is banished:** `myVote` is null, `nearMiss` returns null if no vote was cast (R43).

## Rollout

1. Implement pure functions in `src/game/` with unit tests.
2. Update controller in `src/app/play-alone.ts` with new options and events.
3. Update UI in `src/ui/` (Title, PlayAlone, RevealScreen, EndScreen) with new features.
4. Add strings to `en.ts` and `hi.ts`.
5. Add CSS classes and animations.
6. Run all tests (`npm test`).
7. Build (`vite build`) and deploy to Vercel for playtesting.
