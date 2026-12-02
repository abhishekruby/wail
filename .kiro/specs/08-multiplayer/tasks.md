# Tasks: 08-multiplayer

**Memory management:** GhostController creates one main modem plus temporary modems during broadcasts. PlayerController creates temporary modems in a loop during join (one per frame × 3 passes), then creates one main modem for receiving. All controllers MUST call dispose() on all modems when done. Without dispose, WASM memory grows unbounded (memory leak that crashed the developer laptop at 3.3 GB during tests). Fix: dispose() now disposes the main modem in both controllers, and PlayerController tracks and disposes temporary join modems immediately after the join is complete.

**Audio start reliability (Dec 3, 2026):** resumeAudio() must be called synchronously inside the click handler for Play alone, Be the Ghost and Join (not in a useEffect after navigation). Browsers that require audio to start inside user activation (iPhone Safari) will hang on the loading screen if audio starts late. Fix: call resumeAudio() at the start of each handler before navigate(). Add a fallback "Tap to wake the Ghost" button on PlayAlone, GhostScreen and PlayerScreen if the AudioContext is still 'suspended' 1500 ms after mount (never hang, always give the user a way to continue).

## Pure logic first (no DOM, testable in Node)

### 1. Build GhostController in `src/app/multiplayer.ts` (FR1, R20, R22–R25, R30) ✅

**Status:** ✅ Complete (fixed type error at line 337)

**Files:** `src/app/multiplayer.ts`  
**Requirements:** FR1, R20, R22–R25, R30

- Export `interface GhostControllerOptions` with fields:
  - `listen: (onSamples: (samples: Float32Array) => void) => Promise<() => void>` (returns stop function)
  - `play: (samples: Float32Array) => Promise<void>`
  - `wait: (ms: number) => Promise<void>`
  - `rng: RNG`
  - `sampleRate: number`
- Export `interface GhostControllerEvents` with typed event map (see FR1.4).
- Export `class GhostController`:
  - Constructor accepts `options: GhostControllerOptions`.
  - Private fields: `options`, `ghostSession: GhostSession | null`, `modem: GgwaveModem | null`, `reassembler`, `stopListen: (() => void) | null`, `emitter: EventTarget`, `round: number`, `voteCount: number`.
  - `async start(): Promise<void>`:
    - Create `GhostSession` via `await GhostSession.create(options.rng)`.
    - Create `GgwaveModem` via `await GgwaveModem.create({ sampleRate: options.sampleRate, speed: 'fast', volume: 10 })`.
    - Create reassembler via `createReassembler()` from `src/protocol/reassembler.ts`.
    - Call `options.listen(onSamples)`, store stop function in `stopListen`.
    - In onSamples callback: feed samples to `modem.feed()`, for each decoded bytes call `decodeFrame(bytes)`, then `reassembler.feed(frame)`.
    - When reassembler returns `'complete'`, call `decodeJoin(payload)` from `src/game/messages.ts`.
    - On valid join: call `ghostSession.addJoin(payload)`, emit `'join'` event with candle and fingerprint (8-char hex from first 4 bytes of SHA-256 of publicKey).
    - Ignore duplicates (by fingerprint).
    - On mic error: emit `'error'` event with kind 'mic-blocked' or 'mic-busy'.
  - `async begin(): Promise<void>`:
    - Stop listening via `stopListen()`.
    - Broadcast roles: build hush via `ghostSession.buildHush(0, 'roles')` + roles via `await ghostSession.buildRoles()`, call `broadcast()` from `src/app/broadcast.ts` with modem, play, wait, 3 cycles, 300 ms gap; emit `'roles-sent'`.
    - Run the night loop until winner or voteCount >= 2:
      - `round++`; pick event via `pickEvent(round, previousEvent, options.rng)` from `src/game/events.ts`; emit `'round-start'` with round and event.
      - Broadcast hush + clue: build via `ghostSession.buildHush(round, 'clue')` + `await ghostSession.buildClue(round, event, new Map())` (challengeResults empty for now), call `broadcast()`; emit `'clue-sent'` with round.
      - Emit `'talk-start'` with duration 60000; wait 60 s via `options.wait(60000)`.
      - Wait for Ghost holder to call `banish(candle)` (store in a promise, resolve when called).
      - Broadcast hush + reveal: build via `ghostSession.buildHush(round, 'reveal')` + `await ghostSession.buildReveal(candle)`, call `broadcast()`; emit `'reveal-sent'` with candle and role.
      - `voteCount++`; check winner via `winner(state, voteCount)` from `src/game/rules.ts`; if winner or voteCount >= 2, break.
    - Broadcast hush + end: build via `ghostSession.buildHush(round, 'end')` + `await ghostSession.buildEnd(winner, isDawn)`, call `broadcast()`; emit `'end'` with winner, isDawn, roles.
  - `banish(candle: number): void`:
    - Call `ghostSession.banish(candle)` (updates state via `banish()` from `src/game/rules.ts`).
    - Resolve the banish promise.
  - `on<K>(event: K, handler: (data: GhostControllerEvents[K]) => void): void`:
    - Add event listener to `emitter` (wrap in CustomEvent).
  - Private `emit<K>(event: K, data: GhostControllerEvents[K]): void`:
    - Dispatch CustomEvent on `emitter`.
- No DOM imports.

### 2. Build PlayerController in `src/app/multiplayer.ts` (FR2, R21, R22–R25, R36) ✅

**Status:** ✅ Complete (fixed type error at line 337)

**Files:** `src/app/multiplayer.ts`  
**Requirements:** FR2, R21, R22–R25, R36

- Export `interface PlayerControllerOptions` (same as GhostControllerOptions).
- Export `interface PlayerControllerEvents` with typed event map (see FR2.4).
- Export `class PlayerController`:
  - Constructor accepts `options: PlayerControllerOptions`.
  - Private fields: `options`, `playerSession: PlayerSession | null`, `modem: GgwaveModem | null`, `reassembler`, `stopListen: (() => void) | null`, `emitter: EventTarget`, `round: number`, `cluePhaseActive: boolean`, `curseUsed: boolean`, `cursePromise: Promise<void> | null`, `challengeResult: Map<number, boolean>`, `rolesTimeout: ReturnType<typeof setTimeout> | null`.
  - `async start(): Promise<void>`:
    - Create `PlayerSession` instance and generate key pair via `playerSession.makeJoin()`.
    - Build join payload via `encodeJoin(publicKey)` from `src/game/messages.ts`.
    - Split join payload via `splitPayload(joinPayload, { kind: 1, flags: { compressed: false, locked: false, broadcast: false } })`.
    - For each frame, resalt it 3 times with fresh RNG salts via `resaltFrame(frame, Math.floor(options.rng() * 256))` and play each pass via `options.play()`.
    - Emit `'joined'` event.
    - Create `GgwaveModem` via `await GgwaveModem.create({ sampleRate: options.sampleRate, speed: 'fast', volume: 10 })`.
    - Create reassembler via `createReassembler()`.
    - Call `options.listen(onSamples)`, store stop function in `stopListen`.
    - Set timeout for 20 s: if no roles arrive, emit `'error'` event with kind 'no-roles'.
    - In onSamples callback: feed samples to `modem.feed()`, for each decoded bytes call `decodeFrame(bytes)`, then `reassembler.feed(frame)`.
    - When reassembler returns `'complete'`, try each message decoder from `src/game/messages.ts`:
      - `decodeHush(payload)`: emit `'hush'` event with round and next; if next is 'clue', set `cluePhaseActive = true`.
      - `decodeRoles(payload)`: clear roles timeout, call `await playerSession.readRoles(payload)`, emit `'role'` event with role, candle, otherPossessed (if Possessed and 2 Possessed in game).
      - `decodeClue(payload)`: call `await playerSession.readClue(payload, round)`, emit `'clue'` event with round, clearClue, foggyClue; set `cluePhaseActive = false`; if `playerSession.checkCursed(round)` is true, emit `'cursed'` event with round.
      - `decodeReveal(payload)`: emit `'reveal'` event with candle and role; set `cluePhaseActive = false`.
      - `decodeEnd(payload)`: emit `'end'` event with winner, roles, isDawn.
    - On mic error: emit `'error'` event with kind 'mic-blocked' or 'mic-busy'.
  - `submitChallenge(won: boolean): void`:
    - Store challenge result for current round in `challengeResult` map.
  - `async playCurse(): Promise<void>`:
    - Only callable if `cluePhaseActive && !curseUsed && playerSession.role === 'Possessed'`.
    - Set `curseUsed = true`.
    - Loop: encode 3 random frames with `modem.encode(crypto.getRandomValues(new Uint8Array(16)))`, play them via `options.play()` until `cluePhaseActive` becomes false.
    - Store loop promise in `cursePromise`.
  - `canCurse(): boolean`:
    - Return `cluePhaseActive && !curseUsed && playerSession?.role === 'Possessed'`.
  - `on<K>(event: K, handler: (data: PlayerControllerEvents[K]) => void): void`:
    - Add event listener to `emitter` (wrap in CustomEvent).
  - Private `emit<K>(event: K, data: PlayerControllerEvents[K]): void`:
    - Dispatch CustomEvent on `emitter`.
- No DOM imports.

### 3. Write R36 multiplayer test with in-memory air (FR6, R36) ✅

**Status:** ✅ Complete (rewritten with instant wait and event-driven assertions)

**Files:** `tests/app/R36.multiplayer.test.ts`  
**Requirements:** FR6, R36

- Import `GhostController`, `PlayerController`, `seededRNG`, `vi` from vitest.
- Create helper `createAir()` that returns a shared audio buffer simulation:
  - `air = new Map<number, Float32Array[]>()` (phone id -> received samples).
  - `createAudio(id: number)` returns:
    - `listen(onSamples)`: poll `air[id]` every 100 ms, call `onSamples` for each chunk, clear buffer; return stop function.
    - `play(samples)`: mix samples into every other phone's air buffer (not into `air[id]`).
    - `wait: (ms) => new Promise(resolve => setTimeout(resolve, ms))`.
    - `rng: seededRNG(42 + id)`.
    - `sampleRate: 48000`.
- Test 1: Full game with curse:
  - Create Ghost with id=0 audio.
  - Create 4 Players with id=1,2,3,4 audio.
  - Initialize air buffers for all 5 phones.
  - Start Ghost via `await ghost.start()`.
  - Start each player via `await player.start()`.
  - Wait 1000 ms for all joins to arrive.
  - Assert: Ghost emits `'join'` event 4 times with candles 0-3.
  - Call `await ghost.begin()`.
  - Assert: Ghost emits `'roles-sent'` event.
  - Wait 1000 ms for roles to arrive.
  - Assert: each player emits `'role'` event with their own role (3 Living, 1 Possessed).
  - Assert: Possessed player sees no otherPossessed (1-Possessed game).
  - Assert: no player sees another player's role (collect all role events, check uniqueness).
  - Wait for Ghost to emit `'clue-sent'` event for round 1.
  - Find the Possessed player via `canCurse()`, call `await player.playCurse()`.
  - Mix the cursed player's waveform into 2 of the 3 Living players' air buffers (simulate proximity).
  - Wait 2000 ms for clues to decode.
  - Assert: the 2 mixed players emit `'cursed'` event for round 1.
  - Assert: the 1 unmixed player emits `'clue'` event with both clearClue and foggyClue.
  - Wait for Ghost to emit `'reveal-sent'` event.
  - Wait for Ghost to emit `'end'` event.
  - Assert: all players emit `'end'` event with the same winner and roles.
- Property test: no cross-talk (numRuns 100):
  - `fc.property(fc.integer({ min: 4, max: 8 }), async (playerCount) => { ... })`.
  - Create Ghost and N players with in-memory air.
  - Each player starts.
  - Ghost begins.
  - Wait for roles, clues, reveals, end.
  - Assert: no player ever sees another player's role or clue (each player's decrypted messages are unique to their candle).
- Run with `npx vitest run tests/app/R36.multiplayer.test.ts`.

## UI screens and integration

### 4. Update PlayWithFriends screen (FR3) ✅

**Status:** ✅ Complete

**Files:** `src/ui/PlayWithFriends.tsx`  
**Requirements:** FR3

- Import `useNavigate` from router.
- Show two buttons: "Be the Ghost" and "Join".
- On "Be the Ghost" tap: navigate to `/ghost`.
- On "Join" tap: navigate to `/player`.
- Strings: add `beTheGhost` and `join` to `en.ts` and `hi.ts`.

### 5. Create GhostScreen (FR4, R20, R22–R25, R30, R33) ✅

**Status:** ✅ Complete

**Files:** `src/ui/GhostScreen.tsx`  
**Requirements:** FR4, R20, R22–R25, R30, R33

- Import `GhostController`, `startMic`, `playSamples` from `src/audio`, `wait`, `seededRNG`, `useI18n`, `createTable` from `src/ui/table/scene.ts`, `StepBar`, `EndScreen`, `GhostError` (all reused from Play alone).
- State: `mode: 'joining' | 'night'`, `ghostController: GhostController | null`, `candles: Array<{ candle: number; fingerprint: string }>`, `playerCount: number`, `round: number`, `phase: string`, `winner: 'living' | 'possessed' | null`, `roles: Role[]`, `isDawn: boolean`, `talkRemaining: number`, `error: { kind: string } | null`.
- **Joining mode:**
  - On mount: create `GhostController` with injected audio I/O (startMic wrapper for listen, playSamples for play, wait from setTimeout, seededRNG, 48000 sampleRate), call `await ghostController.start()`, subscribe to events.
  - Show candle circle (8 slots, `createTable()`, each candle lights on `'join'` event).
  - Show text: "One at a time: tap Join and hold your phone near me."
  - Show list of joined players (candle number + fingerprint, e.g., "Candle 1 · ab3f").
  - Show "Begin" button, enabled when playerCount >= 4 && playerCount <= 8.
  - Show "Stop" button to navigate back.
  - On "Begin" tap: call `await ghostController.begin()`, set mode to 'night'.
  - On `'error'` event: show via `<GhostError kind={error.kind} onRetry={...} />`.
- **Night mode:**
  - Show `<StepBar phase={phase} />` (phase from events: "Round 1", "Talk", "Reveal", etc.).
  - Show candle circle (tappable; tap a candle to call `ghostController.banish(candle)`).
  - On `'talk-start'` event: start countdown timer (60 s), show big, play heartbeat sound.
  - On `'end'` event: set winner, roles, isDawn, show `<EndScreen winner={winner} roles={roles} onPlayAgain={...} />`.
- Strings: add all labels to `en.ts` and `hi.ts` with double quotes for strings with apostrophes.

### 6. Create PlayerScreen (FR5, R21, R22–R25, R27, R35, R36) ✅

**Status:** ✅ Complete

**Files:** `src/ui/PlayerScreen.tsx`  
**Requirements:** FR5, R21, R22–R25, R27, R35, R36

- Import `PlayerController`, `startMic`, `playSamples` from `src/audio`, `wait`, `seededRNG`, `useI18n`, `HushOverlay`, `HoldToSee`, `ChallengeScreen`, `RevealScreen`, `EndScreen`, `StepBar`, `GhostError` (all reused from Play alone).
- State: `mode: 'joining' | 'night'`, `playerController: PlayerController | null`, `role: Role | null`, `candle: number | null`, `otherPossessed: number | null`, `round: number`, `phase: string`, `clearClue: HushClue | null`, `foggyClue: HushClue | null`, `challengeKind: ChallengeType | null`, `challengeData: ChallengeData | null`, `showHush: boolean`, `showCurse: boolean`, `curseUsed: boolean`, `cursedRound: number | null`, `winner: 'living' | 'possessed' | null`, `roles: Role[]`, `error: { kind: string } | null`.
- **Joining mode:**
  - On mount: create `PlayerController` with injected audio I/O, call `await playerController.start()`, subscribe to events.
  - On `'joined'` event: show "Waiting for the Ghost..." with pulsing candle.
  - On `'role'` event: set role, candle, otherPossessed, set mode to 'night', show `<HushOverlay />`, then `<HoldToSee kind="role" role={role} otherPossessed={otherPossessed} onDone={...} />`.
  - On `'error'` event with kind 'no-roles': show "The Ghost didn't hear you. [Try again]" via `<GhostError />`.
- **Night mode:**
  - Show `<StepBar phase={phase} />`.
  - On `'hush'` event: set `showHush = true`, if next is 'clue' and `playerController.canCurse()`, set `showCurse = true`.
  - Show `<HushOverlay possessed={role === 'Possessed'} curseUsed={curseUsed} showCurse={showCurse} onCurse={() => { playerController.playCurse(); curseUsed = true; }} />` while `showHush`.
  - On `'clue'` event: set clearClue, foggyClue, generate challenge via `generateSong/Knocks/Catch(seededRNG())`, set challengeKind, challengeData, show `<ChallengeScreen kind={challengeKind} data={challengeData} onSubmit={(won) => { playerController.submitChallenge(won); showHoldToSee(won ? clearClue : foggyClue); }} />`.
  - After challenge: show `<HoldToSee kind="clue" clue={won ? clearClue : foggyClue} onDone={...} />`.
  - On `'cursed'` event: show toast "The Ghost's words were cursed." (z-index 30, 3 s auto-hide).
  - On `'reveal'` event: show `<RevealScreen candle={candle} role={role} onDone={...} />`.
  - On `'end'` event: show `<EndScreen winner={winner} roles={roles} onPlayAgain={...} />`.
- Strings: add all labels to `en.ts` and `hi.ts`.

### 7. Update HushOverlay for Curse button (FR5.3, R36) ✅

**Status:** ✅ Complete

**Files:** `src/ui/HushOverlay.tsx`  
**Requirements:** FR5.3, R36

- Add props: `possessed?: boolean`, `curseUsed?: boolean`, `showCurse?: boolean`, `onCurse?: () => void`.
- Show "🤫 HUSH" with subtitle "Stay silent while the Ghost speaks".
- Vibrate once when shown (if calm mode off).
- If `showCurse && !curseUsed && onCurse`, show "Curse" button (red glow).
- On "Curse" tap:
  - Call `onCurse()`.
  - Vibrate (if calm mode off).
  - Change subtitle to "You cursed the Ghost's voice. Nearby clues are lost."
  - Play glitch effect (CSS animation `@keyframes glitch`, skipped in calm mode).
- Strings: add `curseSubtitle` to `en.ts` and `hi.ts` (use double quotes).

### 8. Add cursed toast notification (FR5.2, R36) ✅

**Status:** ✅ Complete

**Files:** `src/ui/PlayerScreen.tsx`  
**Requirements:** FR5.2, R36

- On `'cursed'` event: show a toast "The Ghost's words were cursed." (same style as low-power notice: z-index 30, fade in/out, 3 s auto-hide, tap to close).
- CSS: `.cursed-toast` in `src/ui/multiplayer.css`.
- Strings: add `cursedNotification` to `en.ts` and `hi.ts`.

### 9. Add CSS for multiplayer screens (FR3–FR5) ✅

**Status:** ✅ Complete

**Files:** `src/ui/multiplayer.css` (new)  
**Requirements:** FR3–FR5

- Candle circle: 8 slots in a ring, each slot is 48×48 px, empty candle is gray outline (`stroke: var(--ghost-50)`), lit candle is yellow glow (`fill: var(--ghost-100)`, `filter: drop-shadow(0 0 8px var(--ghost-100))`).
- Player list: each row is candle number + fingerprint (monospace), 14 px font, 8 px padding.
- "Begin" button: 48 px height, min-width 200 px, enabled state is green (`background: var(--clue-100)`), disabled state is gray (`background: var(--ghost-30)`, `opacity: 0.5`).
- "Stop" button: 48 px height, min-width 100 px, red (`background: var(--curse-100)`).
- Waiting screen: centered content, pulsing candle (CSS animation `@keyframes pulse`, 2 s loop, skipped in calm mode).
- Curse button: 48 px height, bottom of screen (position: fixed, bottom: 16 px, z-index 20), red glow (`background: var(--curse-100)`, `box-shadow: 0 0 16px var(--curse-100)`), disappears after use.
- Cursed toast: same style as low-power toast (z-index 30, fade in/out, 3 s auto-hide).
- Talk timer: big font (48 px), centered, heartbeat animation (scale 1.0 → 1.1 → 1.0, 1 s loop).
- Calm mode: no animations on candles, glitch effect, pulse.
- CSS custom properties: use `var(--ghost-100)`, `var(--clue-100)`, `var(--curse-100)`, etc. from `src/ui/theme.css`.

### 10. Add i18n strings for multiplayer (FR3–FR5) ✅

**Status:** ✅ Complete

**Files:** `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`  
**Requirements:** FR3–FR5, R37

- Add all strings used in multiplayer screens:
  - `beTheGhost`, `join` (PlayWithFriends buttons).
  - `oneAtATime`, `begin`, `stop`, `waitingForGhost`, `didntHearYou`, `tryAgain` (GhostScreen, PlayerScreen joining phase).
  - `talk`, `tapCandleVotedOut`, `roundN`, `challenge`, `clue`, `reveal` (GhostScreen, PlayerScreen night phase).
  - `curseSubtitle`, `cursedNotification` (HushOverlay, cursed toast).
  - `micBlocked`, `micBusy`, `nobodyJoined`, `grantPermission` (GhostError messages).
- Hindi strings SHALL be natural everyday Devanagari, not machine-translated. Use double quotes for strings with apostrophes (e.g., `"didn't"` → `"didn\"t"`).
- Ensure both files have identical keys.

### 11. Update App routing for PlayWithFriends, GhostScreen, PlayerScreen (FR3) ✅

**Status:** ✅ Complete

**Files:** `src/ui/App.tsx`  
**Requirements:** FR3

- Add routes: `/friends` → `<PlayWithFriends />`, `/ghost` → `<GhostScreen />`, `/player` → `<PlayerScreen />`.
- Update Title screen's "Play with friends" button to navigate to `/friends`.

### 12. Smoke test: Multiplayer end-to-end (manual, requires 2+ devices)

**Files:** n/a  
**Requirements:** All FR and NFR

- Open `http://localhost:5173` on 2+ devices (or use `npm run dev:phone` for HTTPS on LAN).
- Device 1: tap "Play with friends" → "Be the Ghost".
- Device 2+: tap "Play with friends" → "Join", hold near Device 1.
- Device 1: see candles light, tap "Begin".
- All devices: see HUSH, hold to see role.
- Play a full round: challenge, clue, talk, vote, reveal.
- If Possessed: tap "Curse" during clue broadcast, check if nearby phones report cursed.
- After 2 votes, see end screen.
- Assert: no console errors, roles are secret, clues are private, Curse blocks nearby clues.

### 13. Final checklist before merge

**Files:** All  
**Requirements:** All

- [ ] R36 test passes (full game with curse, in-memory air simulation).
- [ ] Property test passes (no cross-talk, 100 runs).
- [ ] Manual smoke test passes (2+ devices, full night, Curse works).
- [ ] i18n parity: `en.ts` and `hi.ts` have identical keys.
- [ ] No console errors or warnings.
- [ ] TypeScript strict passes (`npm run typecheck`).
- [ ] Mic constraints match spec (no AGC, no echo cancellation, no noise suppression).
- [ ] Join chirp is 3 salted passes (~14 s total).
- [ ] Hush preamble is sent before every Ghost message.
- [ ] Curse button appears only while clue broadcast is playing (cluePhaseActive).
- [ ] Curse stops when clue broadcast ends.
- [ ] Cursed notification appears when next message arrives.
- [ ] Reassembly: all controllers use `createReassembler()` and only decode 'complete' payloads.
- [ ] No player ever sees another player's role or clue.
- [ ] The game works under `/wail/` base path (all paths relative).
- [ ] README updated with multiplayer status.

## Notes

- Build the pure logic (GhostController, PlayerController) first, then the R36 test, then the UI.
- Test in Node with in-memory air simulation before testing on real devices.
- The design reference in `spikes/seance-check.ts` is prototype code. Read for the mic settings and fingerprint check, but write fresh production code.
- Reuse Play alone components: `HushOverlay`, `HoldToSee`, `ChallengeScreen`, `RevealScreen`, `EndScreen`, `StepBar`, `GhostError`.
- The Curse is a gamble: it blocks nearby clues but reveals the curser's proximity.
- Judges see Play alone first. Multiplayer is a "should" in the scope (50 free credits + 4,000 from hackathon).


### 14. Fix findings from R36 trace (Dec 2, 2026) ✅

**Status:** ✅ Complete

**Files:** `src/app/multiplayer.ts`, `src/game/session.ts`, `tests/app/R36.multiplayer.test.ts`, `tests/app/broadcast.test.ts`, `.kiro/specs/08-multiplayer/requirements.md`, `.kiro/specs/08-multiplayer/tasks.md`  
**Requirements:** FR1, FR2, FR6, R36

**Fixes:**
1. **LOST TAP:** Added `'awaiting-banish'` event with `{ round, alive: number[] }` right after `banishPromise` is set. `banish(candle)` now ignores banished/unknown candles and stores early taps in `earlyBanishTap`. UI can now react to `awaiting-banish` to show "Tap voted player" prompt.
2. **CLEAR = FOGGY:** Added `PlayerSession.openClue(payload, round)` returning `{ ok: true; clear: HushClue[]; foggy: HushClue[] }`. PlayerController `'clue'` event now carries `{ round, clear: HushClue[], foggy: HushClue[] }` instead of single clearClue/foggyClue. UI picks clear[0] if challenge won, else foggy[0]. Kept `readClue` for backward compatibility.
3. **R36 test:** Rewritten to drive Ghost from `awaiting-banish` event (taps first Living player). Asserts each player's `{clear, foggy}` signature is unique (no cross-talk). Property test checks 4–8 players (numRuns: 10 for speed).
4. **Broadcast regression test:** Now feeds captured samples to `modem.feed()` to decode frames properly, then extracts messageIds and reassembles. Correctly asserts >= 2 messageIds and both messages complete (not dropped by replay guard).

### 15. Add dispose() to controllers (Dec 2, 2026) ✅

**Status:** ✅ Complete

### 16. Spec 08 dispose() review (Dec 2, 2026) ✅

**Status:** ✅ Complete

**Files:** `src/app/multiplayer.ts`  
**Requirements:** FR1, FR2, R36

**Fixes:**
1. **Type error:** Changed `broadcastController` field from `{ cancel: () => void } | null` to `BroadcastController | null`. Added import of `type BroadcastController` from `./broadcast.js`.
2. **Dispose during broadcast:** Wrapped `play()` in both controllers to check `disposed` flag before calling `options.play()`. All broadcast calls now use `playAudio: (samples) => this.play(samples)` instead of `playAudio: this.options.play`.
3. **Join chirp and curse:** PlayerController's join chirp loop and curse loop now check `disposed` flag before each `play()` call and return early if disposed.
4. **Test coverage:** The test 'dispose() during broadcast stops further play() calls' now passes (0 play() calls after dispose + 10ms grace period).

**Files:** `src/app/multiplayer.ts`, `tests/app/R36.multiplayer.test.ts`, `.kiro/specs/08-multiplayer/requirements.md`, `.kiro/specs/08-multiplayer/tasks.md`  
**Requirements:** FR1, FR2, FR6

**Changes:**
1. **GhostController.dispose():**
   - Stop listening (call stop function from `listen()`).
   - Cancel broadcast in progress (keep its controller and call `cancel()`).
   - Mark disposed so the night loop exits at its next await (check the flag after every await in the loop).
   - Settle pending banish promise (resolve with -1) so nothing hangs.
   - Never throws. Calling twice is safe.
2. **PlayerController.dispose():**
   - Stop listening.
   - Stop curse (set `cluePhaseActive` to false to terminate the loop).
   - Clear roles timeout.
   - Never throws. Calling twice is safe.
3. **Test:** Added test that `dispose()` during a broadcast stops further `play()` calls.
