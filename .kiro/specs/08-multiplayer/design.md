# Design: 08-multiplayer

## Overview

Multiplayer for HUSH: Be the Ghost and Join over sound. The Ghost listens for join chirps (each carrying a 65-byte ECDH P-256 public key), assigns roles, and runs the full night: event → hush → clue → talk timer (60 s) → reveal → winner check, then end. Players join by chirping, then listen for the Ghost's encrypted messages. The Curse (R36) lets a Possessed player play ghost-like tones to block nearby phones' clues.

## Architecture

### Module structure

```
src/
  app/
    multiplayer.ts          GhostController, PlayerController (pure logic, testable in Node)
  ui/
    PlayWithFriends.tsx     Be the Ghost / Join buttons
    GhostScreen.tsx         Ghost's night: joining + game loop
    PlayerScreen.tsx        Player's night: joining + hold-to-see + challenges + reveals
    multiplayer.css         CSS for multiplayer screens
  ui/ (reused from Play alone)
    HushOverlay.tsx         HUSH ritual (R35), Curse button (R36)
    HoldToSee.tsx           Hold-to-reveal for roles and clues (R27)
    ChallengeScreen.tsx     Song / knocks / catch challenges
    RevealScreen.tsx        Dim + heartbeat + HUMAN or POSSESSED
    EndScreen.tsx           Winner, roles, XP bar, badges, Play again
    StepBar.tsx             Current phase indicator
    GhostError.tsx          Ghost-voiced errors (R33)
  ui/table/
    scene.ts                3D candlelit table, candle circle
tests/
  app/
    R36.multiplayer.test.ts Full game with curse, in-memory "air" simulation
```

### Layer structure

```
src/ui/GhostScreen.tsx → src/app/multiplayer.ts (GhostController) → src/game/session.ts (GhostSession)
                                                                   → src/app/broadcast.ts
                                                                   → src/protocol/reassembler.ts
                                                                   → src/modem/ggwave-modem.ts

src/ui/PlayerScreen.tsx → src/app/multiplayer.ts (PlayerController) → src/game/session.ts (PlayerSession)
                                                                     → src/protocol/reassembler.ts
                                                                     → src/modem/ggwave-modem.ts
```

**Layer rules:**
- `src/app/multiplayer.ts` is pure logic: no DOM, no Preact, no Web Audio imports. Accepts injected audio I/O functions.
- `src/ui/GhostScreen.tsx` and `src/ui/PlayerScreen.tsx` inject `startMic`, `playSamples`, `wait`, `rng`, `sampleRate` from `src/audio`.
- Reuse Play alone components: `HushOverlay`, `HoldToSee`, `ChallengeScreen`, `RevealScreen`, `EndScreen`, `StepBar`, `GhostError`.
- All crypto is in `src/pipeline/keyx.ts` and `src/game/session.ts`.

## Controller interface (testable, no real mic/speaker)

### GhostController

```ts
interface GhostControllerOptions {
  listen: (onSamples: (samples: Float32Array) => void) => Promise<() => void>; // returns stop function
  play: (samples: Float32Array) => Promise<void>;
  wait: (ms: number) => Promise<void>;
  rng: RNG;
  sampleRate: number;
}

interface GhostControllerEvents {
  'join': { candle: number; fingerprintHex: string };
  'roles-sent': Record<string, never>;
  'round-start': { round: number; event: Event | null };
  'clue-sent': { round: number };
  'talk-start': { duration: number }; // 60 s
  'reveal-sent': { candle: number; role: Role };
  'end': { winner: 'living' | 'possessed'; isDawn: boolean; roles: Role[] };
  'error': { kind: 'mic-blocked' | 'mic-busy' };
}

export class GhostController {
  constructor(options: GhostControllerOptions);

  /**
   * Start listening for join chirps.
   * Feeds mic samples to modem, decodes frames, reassembles join messages.
   * Emits 'join' for each valid new join (ignores duplicates by fingerprint).
   * Emits 'error' on mic failures.
   */
  async start(): Promise<void>;

  /**
   * Begin the game: stop listening, broadcast roles, run the night loop.
   * Emits 'roles-sent', 'round-start', 'clue-sent', 'talk-start', 'reveal-sent', 'end'.
   */
  async begin(): Promise<void>;

  /**
   * Banish a player (called when Ghost holder taps a candle).
   */
  banish(candle: number): void;

  /**
   * Subscribe to typed events.
   */
  on<K extends keyof GhostControllerEvents>(
    event: K,
    handler: (data: GhostControllerEvents[K]) => void
  ): void;
}
```

### PlayerController

```ts
interface PlayerControllerOptions {
  listen: (onSamples: (samples: Float32Array) => void) => Promise<() => void>;
  play: (samples: Float32Array) => Promise<void>;
  wait: (ms: number) => Promise<void>;
  rng: RNG;
  sampleRate: number;
}

interface PlayerControllerEvents {
  'joined': Record<string, never>; // chirp sent, waiting for roles
  'hush': { round: number; next: NextPhase };
  'role': { role: Role; candle: number; otherPossessed?: number };
  'clue': { round: number; clearClue: HushClue; foggyClue: HushClue }; // box holds both
  'challenge-start': { kind: ChallengeType; data: ChallengeData };
  'reveal': { candle: number; role: Role };
  'end': { winner: 'living' | 'possessed'; roles: Role[]; isDawn: boolean };
  'cursed': { round: number }; // missed this round's clue due to Curse
  'error': { kind: 'mic-blocked' | 'mic-busy' | 'no-roles' };
}

export class PlayerController {
  constructor(options: PlayerControllerOptions);

  /**
   * Start: generate key pair, play join chirp (3 salted passes), start listening.
   * Feeds mic samples to modem, decodes frames, reassembles messages.
   * Emits 'joined', 'hush', 'role', 'clue', 'reveal', 'end', 'cursed', 'error'.
   * Emits 'error' with kind 'no-roles' if no roles arrive after 20 s.
   */
  async start(): Promise<void>;

  /**
   * Submit challenge result (stores for next clue hold-to-see).
   */
  submitChallenge(won: boolean): void;

  /**
   * Play the Curse: ghost-like tones until clue broadcast ends (R36).
   * Only callable if Possessed, not used yet, and clue phase active.
   */
  async playCurse(): Promise<void>;

  /**
   * Check if Curse is available.
   */
  canCurse(): boolean;

  /**
   * Subscribe to typed events.
   */
  on<K extends keyof PlayerControllerEvents>(
    event: K,
    handler: (data: PlayerControllerEvents[K]) => void
  ): void;
}
```

## Data flow

### Be the Ghost

1. User taps "Be the Ghost" in `PlayWithFriends.tsx` → navigate to `GhostScreen.tsx`.
2. `GhostScreen` creates `GhostController` with injected audio I/O, calls `start()`.
3. `start()` → `options.listen(onSamples)` → mic starts, modem + reassembler feed loop begins.
4. Each decoded join frame → reassembler → `decodeJoin(payload)` → `ghostSession.addJoin()` → emit `'join'` event → UI lights a candle.
5. User taps "Begin" (4–8 players) → call `begin()`.
6. `begin()` → stop listening → broadcast roles (hush + roles via `broadcast()`) → emit `'roles-sent'`.
7. Night loop:
   - `round++`; pick event via `pickEvent()`; emit `'round-start'`.
   - Broadcast hush + clue; emit `'clue-sent'`.
   - Emit `'talk-start'` (60 s); UI shows big timer + heartbeat.
   - Ghost holder taps a candle → call `banish(candle)`.
   - Broadcast hush + reveal; emit `'reveal-sent'`.
   - Check winner via `winner(state, voteCount)`; if winner or voteCount >= 2, break.
8. Broadcast hush + end; emit `'end'` → UI shows EndScreen.

### Join

1. User taps "Join" in `PlayWithFriends.tsx` → navigate to `PlayerScreen.tsx`.
2. `PlayerScreen` creates `PlayerController` with injected audio I/O, calls `start()`.
3. `start()` → generate key pair via `playerSession.makeJoin()` → encode join via `encodeJoin()` → split into frames → resalt 3 times per frame → play each pass via `options.play()` → emit `'joined'` event → UI shows "Waiting for the Ghost...".
4. `start()` → `options.listen(onSamples)` → mic starts, modem + reassembler feed loop begins.
5. Each decoded message → reassembler → try each decoder from `src/game/messages.ts`:
   - `decodeHush()`: emit `'hush'` event (round, next); if next is 'clue', set `cluePhaseActive = true` → UI shows HushOverlay with Curse button (if Possessed).
   - `decodeRoles()`: call `playerSession.readRoles()`, emit `'role'` event (role, candle, otherPossessed?) → UI shows HoldToSee for role.
   - `decodeClue()`: call `playerSession.readClue()`, emit `'clue'` event (round, clearClue, foggyClue); set `cluePhaseActive = false`; if `checkCursed(round)`, emit `'cursed'` event → UI runs ChallengeScreen, then shows HoldToSee for clear or foggy clue based on challenge result.
   - `decodeReveal()`: emit `'reveal'` event (candle, role); set `cluePhaseActive = false` → UI shows RevealScreen.
   - `decodeEnd()`: emit `'end'` event (winner, roles, isDawn) → UI shows EndScreen.
6. If no roles message arrives after 20 s, emit `'error'` event with kind 'no-roles' → UI shows "The Ghost didn't hear you. [Try again]".

### Curse

1. Ghost starts broadcasting a clue → `broadcast()` with hush + clue.
2. Player hears the hush frame → reassembler → `decodeHush()` → emit `'hush'` event with next='clue' → set `cluePhaseActive = true` → UI shows HushOverlay with Curse button (if Possessed and not cursed yet).
3. User taps "Curse" → call `playCurse()` → loop: `modem.encode(randomBytes(16))` → `options.play()` until `cluePhaseActive` becomes false → vibrate, change subtitle, play glitch effect.
4. Nearby players' modems fail to decode the clue (tones as loud as the Ghost block frames 10/10).
5. When the next Ghost message arrives → `checkCursed(round)` → emit `'cursed'` event → UI shows "The Ghost's words were cursed." as a toast (3 s auto-hide).

## Joining: collision handling

Several phones chirping at once collide. The UI guides users: "One at a time: tap Join and hold your phone near me."

Each phone sends its join message as 3 salted passes (like the broadcast carousel). The Ghost ignores duplicate fingerprints.

A player's screen shows "Joined. Wait for the Ghost." only when it hears the Ghost's next message (roles), and offers "Try again" if 20 s pass with no roles.

## Mic constraints

From `.kiro/steering/audio-dsp.md` and `spikes/seance-check.ts`:

```ts
{
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: 1
}
```

Voice processing destroys the tones. The Ghost and players both use these constraints.

## The Curse algorithm (R36)

**Algorithm:**
1. A Possessed player sees a Curse button only while a clue broadcast is playing (between `onHush(_, 'clue')` and the next message).
2. When tapped, the phone plays random ggwave bursts at full volume (using `modem.encode(randomBytes())` in a loop) until the clue broadcast ends.
3. Players whose waveform is mixed with the cursed tones fail to decode that clue.
4. When the next Ghost message arrives, any player whose `checkCursed(round)` returns true shows "The Ghost's words were cursed."

**In tests (Node, in-memory):**
- Mix the cursed player's waveform with nearby players' waveforms before passing them to the modem.
- Check that the cursed players report 'cursed' and the others get their clue.

## UI design

### PlayWithFriends

```
┌────────────────────────────────────┐
│      Play with friends             │
│                                    │
│   [ Be the Ghost ]                 │
│                                    │
│   [ Join ]                         │
│                                    │
└────────────────────────────────────┘
```

### GhostScreen (joining phase)

```
┌────────────────────────────────────┐
│          Be the Ghost              │
│                                    │
│   ┌──────────────────────────┐    │
│   │  🕯️  🕯️  🕯️  🕯️  🕯️      │    │ ← candle circle (8 slots, lights fill as joins arrive)
│   │                          │    │
│   └──────────────────────────┘    │
│                                    │
│   One at a time: tap Join and      │
│   hold your phone near me.         │
│                                    │
│   Candle 1 · ab3f                  │ ← list of joined players (fingerprint)
│   Candle 2 · 5c92                  │
│                                    │
│   [ Begin (4–8) ]                  │ ← enabled when 4–8 players
│   [ Stop ]                         │
└────────────────────────────────────┘
```

**Flow:**
1. Tap "Be the Ghost" → starts listening (R20).
2. Each join chirp lights a candle, adds a row to the list.
3. Duplicates ignored.
4. Tap "Begin" (4–8 players) → broadcasts roles, starts the night loop.

**Errors (R33):**
- Mic blocked: "The Ghost cannot hear without your microphone. [Grant permission]"
- Mic busy: "Another app is using your microphone. [Try again]"
- Nobody joined after 60 s: "No souls answered. [Try again]"

### GhostScreen (night phase)

```
┌────────────────────────────────────┐
│   Round 1 → Talk → Reveal          │ ← StepBar
│                                    │
│   ┌──────────────────────────┐    │
│   │  🕯️  🕯️  🕯️  🕯️  🕯️      │    │ ← candle circle (tappable)
│   │                          │    │
│   └──────────────────────────┘    │
│                                    │
│   Talk: 42 s                       │ ← big timer, heartbeat sound
│                                    │
│   Tap the candle the table         │
│   voted out.                       │
└────────────────────────────────────┘
```

**Flow:**
1. Each round: event → clue broadcast → talk timer (60 s) → Ghost taps voted candle → reveal broadcast → check winner.
2. After 2 votes or winner found, end broadcast → EndScreen (reused from Play alone).

### PlayerScreen (joining phase)

```
┌────────────────────────────────────┐
│             Join                   │
│                                    │
│   Waiting for the Ghost...         │
│   🕯️                               │ ← pulsing candle
│                                    │
└────────────────────────────────────┘
```

**Flow:**
1. Tap "Join" → plays join chirp (3 salted passes), starts listening.
2. When roles message arrives → shows HUSH (HushOverlay), then role (HoldToSee, reused from Play alone).
3. If no roles message after 20 s → "The Ghost didn't hear you. [Try again]" (R33).

### PlayerScreen (night phase)

```
┌────────────────────────────────────┐
│   Round 1 → Challenge → Clue       │ ← StepBar
│                                    │
│   [ Hold to see your clue ]        │ ← HoldToSee (reused)
│                                    │
└────────────────────────────────────┘
```

**Flow:**
1. Each round: hush (HushOverlay with Curse button if Possessed) → clue arrives → ChallengeScreen (reused) → HoldToSee shows clear or foggy clue based on challenge result → reveal (RevealScreen, reused).
2. If cursed: "The Ghost's words were cursed." as a toast (3 s auto-hide).
3. End: EndScreen (reused).

### HUSH overlay (R35)

Shown on every phone when the Ghost is about to broadcast:

```
┌────────────────────────────────────┐
│                                    │
│         🤫 HUSH                    │
│                                    │
│   Stay silent while the Ghost      │
│   speaks.                          │
│                                    │
│   [ Curse ] (Possessed only)       │ ← only while next='clue', not used yet
│                                    │
└────────────────────────────────────┘
```

- Vibrates once when shown.
- Clears when the broadcast ends (last frame decoded).
- Blocks the main game HUD while shown.

### Curse button (R36)

Shown to Possessed players only while a clue broadcast is playing:

```
┌────────────────────────────────────┐
│   [ Curse ]                        │ ← on HushOverlay, red glow
└────────────────────────────────────┘
```

After tapping:

```
┌────────────────────────────────────┐
│         🤫 HUSH                    │
│                                    │
│   You cursed the Ghost's voice.    │
│   Nearby clues are lost.           │
│                                    │
└────────────────────────────────────┘
```

- Button disappears after one use.
- Tones stop when the clue broadcast ends.

### Cursed notification

Shown when the next Ghost message arrives after a missed clue:

```
┌────────────────────────────────────┐
│   The Ghost's words were cursed.   │
└────────────────────────────────────┘
```

- Appears as a banner (z-index 30), then fades after 3 s.
- Player should say so out loud.

## Test strategy

### R36: Full game with curse (in-memory air simulation)

```ts
// tests/app/R36.multiplayer.test.ts
test('R36: full game with curse', async () => {
  // Create in-memory "air" simulation: shared audio buffer for all phones.
  // Every play() mixes into what every other listener receives (a phone does not hear its own playback).
  const air = new Map<number, Float32Array[]>(); // phone id -> received samples

  function createAudio(id: number) {
    return {
      async listen(onSamples: (s: Float32Array) => void): Promise<() => void> {
        // Poll air[id] and call onSamples for each chunk
        const stop = setInterval(() => {
          const chunks = air.get(id) ?? [];
          for (const chunk of chunks) {
            onSamples(chunk);
          }
          air.set(id, []);
        }, 100);
        return () => clearInterval(stop);
      },
      async play(samples: Float32Array): Promise<void> {
        // Mix samples into every other phone's air buffer (not into air[id])
        for (const [otherId, chunks] of air.entries()) {
          if (otherId !== id) {
            chunks.push(new Float32Array(samples));
          }
        }
      },
      wait: (ms: number) => Promise.resolve(),
      rng: seededRNG(42 + id),
      sampleRate: 48000,
    };
  }

  // Create Ghost and 4 Players in memory (no real mic/speaker).
  const ghost = new GhostController(createAudio(0));
  const players = [
    new PlayerController(createAudio(1)),
    new PlayerController(createAudio(2)),
    new PlayerController(createAudio(3)),
    new PlayerController(createAudio(4)),
  ];

  // Initialize air buffers.
  for (let i = 0; i <= 4; i++) {
    air.set(i, []);
  }

  // Start Ghost listening.
  await ghost.start();

  // Each player sends join chirp; Ghost hears all 4.
  for (const player of players) {
    await player.start();
  }

  // Wait for all joins to arrive.
  await wait(1000);

  // Ghost broadcasts roles: 3 Living, 1 Possessed.
  await ghost.begin();

  // Assert: each player gets its own role, the Possessed player sees the other Possessed candle (none in this 1-Possessed game).
  // Assert: no player sees another player's role.

  // Ghost broadcasts round 1 clue; Possessed player curses.
  const cursedPlayer = players.find((p) => p.canCurse());
  if (cursedPlayer) {
    await cursedPlayer.playCurse();
  }

  // Mix cursed player's waveform with 2 of the 3 Living players' air buffers.
  // Assert: the 2 mixed players emit 'cursed', the 1 unmixed player emits 'clue' with both clearClue and foggyClue.

  // Ghost broadcasts reveal, end.
  // Assert: all players emit 'end' with the same winner and roles.
});
```

### Property test: no cross-talk

```ts
test('no player sees another player's role or clue', async () => {
  fc.assert(
    fc.property(fc.integer({ min: 4, max: 8 }), async (playerCount) => {
      // Create Ghost and N players with in-memory air.
      // Each player sends join chirp.
      // Ghost broadcasts roles, clues, reveals, end.
      // Assert: no player ever sees another player's role or clue (each player's decrypted messages are unique to their candle).
    }),
    { numRuns: 100 }
  );
});
```

## Edge cases

| Case | Behavior |
| --- | --- |
| Join chirp arrives twice (same key) | Ignored (duplicate fingerprint) |
| Join chirp arrives after Begin | Ignored (game started) |
| Player leaves before roles broadcast | Ghost still sends their box, they just aren't there to see it |
| Player misses the roles broadcast | No retry; they must rejoin |
| Player misses a clue broadcast | Marked as cursed when the next message arrives (R36) |
| Ghost stops broadcasting mid-cycle | Players see nothing (CRC-32 fails) |
| Player curses, then the Ghost stops | Curse stops when the broadcast ends (detected by no more frames for 2 s) |
| Player taps Curse twice | Second tap ignored (already cursed) |

## Performance

| Metric | Target |
| --- | --- |
| Join chirp air time | 4.7 s (FAST, 65 B + frame overhead) |
| Roles broadcast (5 players) | ~20 s (hush + 2 data frames × 3 cycles) |
| Clue broadcast (5 players) | ~20 s (hush + 2 data frames × 3 cycles) |
| Reveal broadcast | ~8 s (hush + 1 data frame × 3 cycles) |
| Curse detection latency | 2 s after the broadcast ends (timeout for no more frames) |

## Open questions

1. **Join reliability in a noisy room:** measure in the first real-room test with 4+ phones chirping one after another. If < 90% success rate, consider a visual countdown ("Ready? 3, 2, 1, chirp") to reduce overlap.
2. **Curse range:** how far does the cursed phone block nearby phones? Simulate with real phones at 0.5 m, 1 m, 2 m. Adjust volume if needed.
3. **Curse detection:** currently 2 s timeout for "no more frames". If the Ghost's broadcast lasts longer than 2 s after the last frame, the Curse ends too early. Consider an explicit "end of broadcast" signal (not in v1).

## Future work (not v1)

- **Vote by sound:** a player taps a candle, the phone chirps the vote, the Ghost counts the votes. Would need a vote frame type and collision handling.
- **Mesh relaying:** phones that decode a frame relay it to phones that didn't. Would need a relay frame type and duplicate suppression.
- **Low-power Curse:** instead of continuous tones, play a burst every 500 ms. Would reduce battery drain and might still block clues.
- **Ultrasound:** use 18–22 kHz for the Ghost's voice and 2–6 kHz for the Curse, so they don't interfere. Would need a custom modem (ggwave doesn't support ultrasound).

## References

- `.kiro/steering/audio-dsp.md`: mic constraints, AudioContext rules
- `spikes/seance-check.ts`: join chirp design reference, mic settings, fingerprint check
- `docs/planning/12-hush-game-design.md`: game rules, the Curse, clue types, Ghost events
- `docs/planning/04-prd.md`: R20–R27, success metrics
- `docs/field-tests.md`: measured facts about ggwave, Curse simulation results
- `src/game/session.ts`: GhostSession, PlayerSession (crypto, state machines)
- `src/game/messages.ts`: encode/decode functions for all message types
- `src/app/broadcast.ts`: the broadcast carousel (hush preamble, 3 cycles, resalting)
