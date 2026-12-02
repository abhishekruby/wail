# Requirements: 08-multiplayer

**Spec name:** 08-multiplayer  
**Scope:** `src/app/multiplayer.ts` (no DOM), `src/ui/GhostScreen.tsx`, `src/ui/PlayerScreen.tsx`, `src/ui/PlayWithFriends.tsx`, `tests/app/R36.multiplayer.test.ts`  
**Source of truth:** "How friends connect", "The night", "The Hush ritual", "The Curse" and R20–R25, R30–R36 in `docs/planning/12-hush-game-design.md` (v5), `.kiro/steering/audio-dsp.md`, `src/app/play-alone.ts`

## Purpose

Build real multiplayer for HUSH: Be the Ghost and Join over sound. The Ghost listens for join chirps (each carrying a 65-byte ECDH P-256 public key), assigns roles, and broadcasts the full night: hush → roles, then each round: event → hush → clue → talk timer → reveal → check winner. Players join by chirping, then listen for the Ghost's encrypted messages. The Curse (R36) lets a Possessed player play ghost-like tones to block nearby phones' clues.

## Overview

Multiplayer connects phones using sound as the only channel after the initial join. The Ghost's holder taps players out after votes; talking happens out loud in the room.

**Joining:**
1. One phone taps **Be the Ghost**, starts listening for join chirps (mic with `echoCancellation: false, noiseSuppression: false, autoGainControl: false`).
2. Each player taps **Join**, holds their phone near the Ghost for 3 seconds. The phone plays one chirp carrying its 65-byte ECDH P-256 public key as 3 salted passes (FAST speed, ~14 s total air time).
3. The Ghost lights a candle for each valid join (max 8), ignores duplicates (by fingerprint).
4. With 4–8 players, the Ghost taps **Begin**.

**The night (Ghost):**
1. Ghost broadcasts roles (R22): hush preamble + one AES-GCM box per player, each sealed with that player's shared key (ECDH + HKDF).
2. Each round:
   - Pick event via `pickEvent()` from `src/game/events.ts`
   - Broadcast hush (R35) + clue (R23): one box per player, clear or foggy clue pre-encoded (spec 10 is being changed to remove challenge-dependent clues)
   - Start talk timer: 60 s, shown big, heartbeat sound
   - Ghost holder taps the candle the table voted out
   - Broadcast hush + reveal (R24)
   - Check winner via `src/game/rules.ts` (R30 dawn rule)
3. After 2 votes or winner found, broadcast hush + end (R25).

**The night (Player):**
1. Join chirp as 3 salted passes, then listen.
2. 'Joined, wait for the Ghost' when roles arrive.
3. Hold-to-see role (HoldToSee, reused from Play alone).
4. On hush: HUSH overlay (vibrate; Curse button if Possessed, only while next is 'clue').
5. Clue message received and stored.
6. The phone runs its own challenge (ChallengeScreen, `src/game/challenges.ts`, reused from Play alone).
7. Then hold-to-see shows the clear clue if won, foggy if lost (the sealed box holds both).
8. Talk and vote happen out loud.
9. On reveal: RevealScreen (reused from Play alone).
10. On end: EndScreen with every role (reused from Play alone).
11. If the next Ghost message arrives and this round's clue never did: "The Ghost's words were cursed." (R36).

**The Curse (R36):**
- A Possessed player sees a **Curse** button only while a clue broadcast is playing (between `onHush(_, 'clue')` and the next message).
- Tap it once per game: the phone plays ghost-like tones (random ggwave bursts at full volume) until the clue broadcast ends.
- Phones near the cursed phone fail to decode that clue (measured: tones as loud as the Ghost block a frame 10/10, `docs/field-tests.md`).
- A phone that missed a clue shows "The Ghost's words were cursed." when the next Ghost message arrives.

## Functional requirements

### FR1: Ghost controller (R20, R22–R25, R30, pure logic, testable)

**FR1.1:** `src/app/multiplayer.ts` SHALL export a `GhostController` class that manages the Ghost's state machine.

**FR1.2:** The constructor SHALL accept `options`:
```ts
interface GhostControllerOptions {
  listen: (onSamples: (samples: Float32Array) => void) => Promise<() => void>; // returns stop function
  play: (samples: Float32Array) => Promise<void>;
  wait: (ms: number) => Promise<void>;
  rng: RNG;
  sampleRate: number;
}
```
The UI passes `startMic`/`playSamples` from `src/audio`; tests pass in-memory "air" functions (see FR9).

**FR1.3:** The class SHALL create a `GhostSession` via `GhostSession.create(rng)` and a `GgwaveModem` during async `start()`.

**FR1.4:** The class SHALL expose a typed event map (like `PlayAloneController`):
```ts
interface GhostControllerEvents {
  'join': { candle: number; fingerprintHex: string };
  'roles-sent': Record<string, never>;
  'round-start': { round: number; event: Event | null };
  'clue-sent': { round: number };
  'talk-start': { duration: number }; // 60 s, UI shows big timer + heartbeat
  'reveal-sent': { candle: number; role: Role };
  'end': { winner: 'living' | 'possessed'; isDawn: boolean; roles: Role[] };
  'error': { kind: 'mic-blocked' | 'mic-busy' };
}
```

**FR1.5:** `async start()` SHALL:
1. Call `options.listen(onSamples)` to start the microphone (constraints: `{ echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }`).
2. Create a `GgwaveModem` and a `createReassembler()` from `src/protocol/reassembler.ts`.
3. Feed mic samples to `modem.feed()` in a loop; for each decoded bytes, call `decodeFrame(bytes)`, then `reassembler.feed(frame)`.
4. When reassembler returns `'complete'`, call `decodeJoin(payload)` from `src/game/messages.ts`.
5. On valid join: call `ghostSession.addJoin(payload)`, emit `'join'` event (candle, fingerprint as 8-char hex).
6. Ignore duplicates (by fingerprint).

**FR1.6:** `async begin()` SHALL start the game loop:
1. Stop listening via the stop function from `listen()`.
2. Broadcast roles: build hush via `ghostSession.buildHush(0, 'roles')` + roles via `ghostSession.buildRoles()`, call `broadcast()` from `src/app/broadcast.ts`, emit `'roles-sent'`.
3. Run the night loop until winner or 2 votes:
   - `round++`; pick event via `pickEvent()` from `src/game/events.ts`; emit `'round-start'`.
   - Broadcast hush + clue: build via `ghostSession.buildHush(round, 'clue')` + `ghostSession.buildClue(round, event, challengeResults)` (challengeResults is an empty Map for now; spec 10 will be updated to remove challenge-dependent clues), emit `'clue-sent'`.
   - Emit `'talk-start'` with duration 60000; wait 60 s.
   - Ghost holder taps a candle; call `ghostSession.banish(candle)`.
   - Broadcast hush + reveal: build via `ghostSession.buildHush(round, 'reveal')` + `ghostSession.buildReveal(candle)`, emit `'reveal-sent'`.
   - Check winner via `winner(state, voteCount)` from `src/game/rules.ts` (R30 dawn rule).
   - If winner or voteCount >= 2, break.
4. Broadcast hush + end: build via `ghostSession.buildHush(round, 'end')` + `ghostSession.buildEnd(winner, isDawn)`, emit `'end'`.

**FR1.7:** The class SHALL expose `on<K>(event: K, handler)` for typed event subscriptions (like `PlayAloneController`).

### FR2: Player controller (R21, R22–R25, R36, pure logic, testable)

**FR2.1:** `src/app/multiplayer.ts` SHALL export a `PlayerController` class that manages a player's state machine.

**FR2.2:** The constructor SHALL accept `options`:
```ts
interface PlayerControllerOptions {
  listen: (onSamples: (samples: Float32Array) => void) => Promise<() => void>; // returns stop function
  play: (samples: Float32Array) => Promise<void>;
  wait: (ms: number) => Promise<void>;
  rng: RNG;
  sampleRate: number;
}
```

**FR2.3:** The class SHALL create a `PlayerSession` from `src/game/session.ts` and a `GgwaveModem` during async `start()`.

**FR2.4:** The class SHALL expose a typed event map:
```ts
interface PlayerControllerEvents {
  'joined': Record<string, never>; // chirp sent, waiting for roles
  'hush': { round: number; next: NextPhase };
  'role': { role: Role; candle: number; otherPossessed?: number };
  'clue': { round: number; clearClue: HushClue; foggyClue: HushClue }; // box holds both, challenge result decides which to show
  'challenge-start': { kind: ChallengeType; data: ChallengeData };
  'reveal': { candle: number; role: Role };
  'end': { winner: 'living' | 'possessed'; roles: Role[]; isDawn: boolean };
  'cursed': { round: number }; // missed this round's clue due to Curse
  'error': { kind: 'mic-blocked' | 'mic-busy' | 'no-roles' };
}
```

**FR2.5:** `async start()` SHALL:
1. Create `PlayerSession` instance and generate key pair via `playerSession.makeJoin()`.
2. Build join payload via `encodeJoin(publicKey)` from `src/game/messages.ts`.
3. Split join payload via `splitPayload(joinPayload, { kind: 1, flags: { compressed: false, locked: false, broadcast: false } })`.
4. For each frame, resalt it 3 times with fresh RNG salts and play each pass via `options.play()` (3 salted passes to maximize decode success).
5. Emit `'joined'` event.
6. Call `options.listen(onSamples)` to start the microphone.
7. Create a `GgwaveModem` and a `createReassembler()` from `src/protocol/reassembler.ts`.
8. Feed mic samples to `modem.feed()` in a loop; for each decoded bytes, call `decodeFrame(bytes)`, then `reassembler.feed(frame)`.
9. When reassembler returns `'complete'`, try each message decoder from `src/game/messages.ts`:
   - `decodeHush(payload)`: emit `'hush'` event (round, next); if next is 'clue', set `cluePhaseActive = true`.
   - `decodeRoles(payload)`: call `playerSession.readRoles(payload)`, emit `'role'` event (role, candle, otherPossessed?).
   - `decodeClue(payload)`: call `playerSession.readClue(payload, round)`, emit `'clue'` event with BOTH clearClue and foggyClue (the UI chooses which to show based on challenge result); set `cluePhaseActive = false`; if `playerSession.checkCursed(round)` is true, emit `'cursed'` event.
   - `decodeReveal(payload)`: emit `'reveal'` event (candle, role); set `cluePhaseActive = false`.
   - `decodeEnd(payload)`: emit `'end'` event (winner, roles, isDawn).
10. If no roles message arrives after 20 s, emit `'error'` event with kind 'no-roles'.

**FR2.6:** The class SHALL expose methods:

**`submitChallenge(won: boolean): void`**
- Stores the challenge result for the current round.

**`async playCurse(): Promise<void>`**
- Only callable if `cluePhaseActive && !curseUsed && playerSession.role === 'Possessed'`.
- Set `curseUsed = true`.
- Loop: encode 3 random frames with `modem.encode(randomBytes(16))`, play them via `options.play()` until `cluePhaseActive` becomes false.

**`canCurse(): boolean`**
- Return `cluePhaseActive && !curseUsed && playerSession.role === 'Possessed'`.

**FR2.7:** The class SHALL expose `on<K>(event: K, handler)` for typed event subscriptions.

### FR3: UI: PlayWithFriends screen (R20, R21)

**FR3.1:** `src/ui/PlayWithFriends.tsx` SHALL show two buttons: **Be the Ghost** and **Join**.

**FR3.2:** When **Be the Ghost** is tapped, navigate to `<GhostScreen />`.

**FR3.3:** When **Join** is tapped, navigate to `<PlayerScreen />`.

### FR4: UI: GhostScreen (R20, R22–R25, R30, R33)

**FR4.1:** `src/ui/GhostScreen.tsx` SHALL create a `GhostController` with injected `startMic`, `playSamples`, `wait`, `rng`, `sampleRate` from `src/audio`.

**FR4.2:** The screen SHALL show:
- **Joining phase:**
  - Candle circle (8 slots, `src/ui/table/scene.ts`, each candle lights as joins arrive).
  - Text: "One at a time: tap Join and hold your phone near me."
  - List of joined players (candle number + fingerprint, e.g., "Candle 1 · ab3f").
  - **Begin** button, enabled when 4–8 players.
  - **Stop** button to stop listening.

- **Night phase (after Begin is tapped):**
  - **StepBar** (reused from Play alone) showing current phase: "Round 1", "Talk", "Reveal", etc.
  - **GhostVoice** status: "The Ghost is speaking..." while broadcasting.
  - **Talk timer**: big countdown (60 s), heartbeat sound (R30).
  - **Candle circle** (tappable; tap voted player to banish).
  - **EndScreen** (reused from Play alone) when game ends.

**FR4.3:** Errors (R33) SHALL be shown via `<GhostError />` (reused from Play alone):
- Mic blocked: "The Ghost cannot hear without your microphone. [Grant permission]"
- Mic busy: "Another app is using your microphone. [Try again]"
- Nobody joined after 60 s: "No souls answered. [Try again]"

**FR4.4:** Strings: add to `en.ts` and `hi.ts` with double quotes for strings with apostrophes.

### FR5: UI: PlayerScreen (R21, R22–R25, R27, R35, R36)

**FR5.1:** `src/ui/PlayerScreen.tsx` SHALL create a `PlayerController` with injected audio I/O.

**FR5.2:** The screen SHALL show:
- **Joining phase:**
  - "Waiting for the Ghost..." with pulsing candle.
  - If no roles message after 20 s: "The Ghost didn't hear you. [Try again]" (R33).

- **Night phase (after roles arrive):**
  - **HoldToSee** (reused from Play alone) for role, then for clues.
  - **HushOverlay** (reused from Play alone) with optional **Curse** button (if Possessed and next is 'clue', not used yet).
  - **ChallengeScreen** (reused from Play alone) for each round's challenge.
  - **StepBar** showing current phase: "Round 1", "Challenge", "Clue", "Talk", "Reveal".
  - Cursed notification: "The Ghost's words were cursed." as a toast (3 s auto-hide, like low-power notice).
  - **RevealScreen** (reused from Play alone) when reveal arrives.
  - **EndScreen** (reused from Play alone) when game ends.

**FR5.3:** The **Curse** button (R36) SHALL:
- Appear on HushOverlay only while `canCurse()` is true (Possessed, not used, clue phase active).
- On tap: call `playerController.playCurse()`, vibrate (if calm mode off), change subtitle to "You cursed the Ghost's voice. Nearby clues are lost.", play glitch effect (CSS animation, skipped in calm mode).
- Disappear after one use.

**FR5.4:** Strings: add to `en.ts` and `hi.ts`.

### FR6: Tests (R36)

**FR6.1:** `tests/app/R36.multiplayer.test.ts` SHALL run in Node with `GgwaveModem` in memory (no DOM, no real mic or speaker).

**FR6.2:** The test SHALL create an in-memory "air" simulation:
```ts
// Shared audio buffer: every play() mixes into what every listener receives.
// A phone does not hear its own playback (like real acoustics).
const air = new Map<number, Float32Array[]>(); // phone id -> received samples

function createAudio(id: number) {
  return {
    async listen(onSamples: (s: Float32Array) => void): Promise<() => void> {
      // Poll air[id] and call onSamples for each chunk
    },
    async play(samples: Float32Array): Promise<void> {
      // Mix samples into every other phone's air buffer (not into air[id])
    },
    wait: (ms: number) => Promise.resolve(),
    rng: seededRNG(42 + id),
    sampleRate: 48000,
  };
}
```

**FR6.3:** The test SHALL:
- Create a `GhostController` with id=0 audio.
- Create 4 `PlayerController`s with id=1,2,3,4 audio.
- Each player sends a join chirp; Ghost hears all 4.
- Ghost calls `begin()`; broadcasts roles: 3 Living, 1 Possessed.
- Assert: each player gets its own role, the Possessed player sees the other Possessed candle (none in this 1-Possessed game).
- Assert: no player sees another player's role.
- Ghost broadcasts round 1 clue; Possessed player calls `playCurse()`.
- Mix the cursed player's waveform into 2 of the 3 Living players' air buffers (simulating proximity).
- Assert: the 2 mixed players emit `'cursed'` event for round 1, the 1 unmixed player emits `'clue'` with both clearClue and foggyClue.
- Ghost broadcasts reveal, end.
- Assert: all players emit `'end'` with the same winner and roles.

**FR6.4:** A property test SHALL assert (numRuns 100):
- For any game with 4–8 players, no player ever sees another player's role or clue (each player's decrypted messages are unique to their candle).

## Non-functional requirements

### NFR1: Layer rules

- `src/app/multiplayer.ts` is pure logic (no DOM, no Preact, no Web Audio imports beyond the injected audio I/O functions).
- `src/ui/GhostScreen.tsx` and `src/ui/PlayerScreen.tsx` import from `app/`, `game/`, `protocol/`, `modem/`, `audio/`.
- Reuse Play alone components: `HoldToSee`, `ChallengeScreen`, `HushOverlay`, `RevealScreen`, `EndScreen`, `StepBar`, `GhostError`.
- Reuse `src/ui/table/` for the candle circle.

### NFR2: Mic constraints

Mic constraints for both Ghost and player:
```ts
{
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: 1
}
```

Voice processing destroys the tones (measured in `docs/field-tests.md`).

### NFR3: Joining reliability

Several phones chirping at once collide. The UI SHALL guide users: "One at a time: tap Join and hold your phone near me." Each phone sends its join message as 3 salted passes (like the broadcast carousel). The Ghost ignores duplicate fingerprints.

A player's screen shows "Joined. Wait for the Ghost." only after the join chirp finishes playing, and offers "Try again" if 20 s pass with no roles.

### NFR4: Performance

| Metric | Target |
| --- | --- |
| Join chirp air time | ~14 s (3 passes of 1 frame at FAST, ~4.7 s each) |
| Roles broadcast (5 players) | ~20 s (hush + 2 data frames × 3 cycles) |
| Clue broadcast (5 players) | ~20 s (hush + 2 data frames × 3 cycles) |
| Reveal broadcast | ~8 s (hush + 1 data frame × 3 cycles) |
| Talk duration | 60 s, shown big, with heartbeat |
| Curse detection latency | 2 s after the broadcast ends (timeout for no more frames) |

### NFR5: Security

- Each phone's key pair is generated on join and never stored.
- The shared key is derived via ECDH + HKDF and used only for that game.
- No key material ever leaves the device or appears in logs.

## Out of scope

- Vote by sound (votes happen out loud, Ghost taps the voted player).
- Mesh relaying (phones that decode a frame relay it to phones that didn't).
- Real-time challenge synchronization across players (each player runs their own challenge locally; the Ghost pre-encodes both clear and foggy clues in one box).
- 6–8 players (future work after simulating balance).

## Notes

- The design reference in `spikes/seance-check.ts` is prototype code. Read for the mic settings and fingerprint check, but write fresh production code.
- The Ghost and players both use the same mic constraints (no AGC, no echo cancellation, no noise suppression).
- The Curse is a gamble: it blocks nearby clues but reveals the curser's proximity. The table must work out who sat near the cursed phones.
- Judges see Play alone first. Multiplayer is a "should" in the scope (50 free credits + 4,000 from hackathon).

## Fix 1: LOST TAP (Dec 2, 2026)

**Issue:** After talk wait, GhostController sets banishPromise and waits for tap, but emits nothing, so UI cannot know when to tap. Early taps are lost.

**Solution:**
- Emit `'awaiting-banish'` event with `{ round, alive: number[] }` right after banishPromise is set.
- `banish(candle)` now ignores banished/unknown candles.
- Early taps (before promise exists) are stored in `earlyBanishTap` and used when promise is created.

## Fix 2: CLEAR = FOGGY (Dec 2, 2026)

**Issue:** PlayerController's `'clue'` event carried the same clue as clearClue and foggyClue. `readClue` picked one using challengeWon that wasn't known yet (challenge played AFTER clue arrives).

**Solution:**
- Added `PlayerSession.openClue(payload, round)` that returns `{ ok: true; clear: HushClue[]; foggy: HushClue[] }`.
- PlayerController's `'clue'` event now carries `{ round, clear: HushClue[], foggy: HushClue[] }`.
- UI picks clear if challenge won, else foggy.
- Kept `readClue` for backward compatibility with tests.

## Fix 3: R36 test updates (Dec 2, 2026)

**Issue:** R36 test needed to drive Ghost from `awaiting-banish` and assert clear/foggy come from each player's own box.

**Solution:**
- Test now listens for `awaiting-banish` event and taps a Living player.
- Test asserts each player's `{clear, foggy}` signature is unique (no cross-talk).

## Fix 4: Broadcast regression test frame capture (Dec 2, 2026)

**Issue:** Broadcast test collected 0 message ids because harness couldn't read frames back from played samples.

**Solution:**
- Feed captured samples to `modem.feed()` to decode, then extract messageIds and reassemble.
- Now correctly asserts >= 2 messageIds and both messages complete.

## Fix 5: Dispose controller (Dec 2, 2026)

**Issue:** `GhostController` and `PlayerController` had no `dispose()` method, which the R36 test calls and screens need on unmount.

**Solution:**
- Added `dispose()` to both controllers:
  - **GhostController:** Stop listening (call stop function from listen), cancel broadcast in progress (keep its controller and call cancel()), mark disposed so the night loop exits at its next await (check the flag after every await in the loop), settle any pending banish promise (resolve with -1) so nothing hangs. Never throws. Calling twice is safe.
  - **PlayerController:** Stop listening, stop curse (set cluePhaseActive to false to terminate the loop), clear roles timeout. Never throws. Calling twice is safe.
- Added test: `dispose()` during a broadcast stops further `play()` calls.
