# Kiro prompts, HUSH (written Nov 28, run from Dec 1)

These replace the Séance prompts 7–10 in `docs/kiro-prompts.md`. Run them in order, one at a time. After each spec stage (requirements, design, tasks) and after each task, tell Claude Code "review" before you approve or run the next one. Source of truth for every prompt: `docs/planning/12-hush-game-design.md` (v5) and `.kiro/steering/`. Where the PRD (`04-prd.md`) and doc 12 differ, doc 12 wins (for example, Play alone is 1 human + 4 bots, not 3).

## Before you start (Dec 1 morning)

1. The 4 hooks exist in the Kiro IDE (see H-extra 1 below for a 5th).
2. Credits: the 50 free credits go on H1 to H3, and the 4,000 hackathon credits go on everything after that. If the free credits run out mid-H3, stop and wait for the code; don't switch to a cheaper model for UI work.
   - Claude Code puts the HUSH icons in `public/icons/` before Dec 1, because H3 uses them.
3. **Models** (`kiro-cli chat --list-models`):
   - `claude-sonnet-4.5` (1.30×) for H1, every spec plan, and every UI and 3D task
   - `claude-haiku-4.5` (0.40×) for pure-logic tasks (rules, messages, crypto, broadcast)
   - With 4,000 credits, quality matters more than saving credits.
4. **Surfaces:** create spec `04-hush-app` in the **Kiro IDE** (record the screen: it is our video shot of a spec), everything else in the **CLI**. Write down the credits before and after each spec in `docs/kiro-writeup.md`.
5. **CLI forms** (run from the repo root):
   - Plan a spec: `kiro-cli chat --no-interactive --model claude-sonnet-4.5 --mode spec --trust-tools=fs_read,fs_write "<prompt>"`
   - Run one task: `kiro-cli chat --no-interactive --model <model> --trust-tools=fs_read,fs_write "Execute task <N> of .kiro/specs/<spec>/tasks.md. <task rules>"`

**Task rules** (paste at the end of every task prompt):

```
Rules: only touch the files this task names. TypeScript strict, no `any` without a comment. `a[i]!` for in-range reads. fast-check options go as the second argument of fc.assert; use fc.asyncProperty with await for async. Import from the file that defines a symbol; `export type` for types. Never import from spikes/ (it is a design reference only; write fresh code). No new dependency without a one-line reason in the task. No scratch files, don't run commands. When done, read every changed file back and quote the changed lines, then mark the task done in tasks.md.
```

---

## H1 · Steering refresh (plain chat, not spec mode)

```
The product is now HUSH. Rewrite three steering files so every later spec starts from it. Sources: docs/planning/12-hush-game-design.md (v5), docs/planning/13-gap-analysis.md section 4, and the prototype spikes/feel.html, spikes/feel.ts and spikes/hush-scene.ts (design reference only).

1. .kiro/steering/product.md (inclusion: always): one-line pitch; users (friends 4-8 in one room with one phone or laptop as the Ghost; judges alone on a laptop using Play alone); what matters most, in order: (1) fun within 30 seconds through Play alone, (2) secrets stay secret on a public sound channel, (3) zero setup, no internet after the first load, no accounts, (4) never show a wrong role or clue, (5) accessible: text for every sound, vibration, calm mode, English and Hindi; scope Must / Should / Could from doc 12; requirements R20-R38 live in docs/planning/04-prd.md and doc 12.

2. .kiro/steering/haunted-ui.md (inclusion: fileMatch src/ui/**): the HUSH look from spikes/feel.html. Tokens: --bg #050605, --green #7cff9e, --green-dim #56a86e, --text #eef7f0, --muted #a3afa6, --candle #ffb347, --red #ff5c5c, --panel rgba(8,11,9,0.82), --line rgba(255,255,255,0.12); display font Cinzel and body font Inter, self-hosted with @fontsource (works offline). First-person 3D candlelit table (three.js 0.170, bloom kept subtle, never hurting readability). Keep the existing rules: body 16 px minimum, WCAG AA contrast, 48 px buttons, visible focus ring, calm mode and prefers-reduced-motion remove flashing, shaking and the jump-scare. Add: the Ghost is the narrator and guide (one short line per step, the step bar always shows what is next); errors are Ghost-voiced with one button (R33); every user-facing string comes from src/ui/i18n/, never inline.

3. .kiro/steering/structure.md (inclusion: always): new layout. src/game/ (pure rules, clues, bots, challenges logic, messages, sessions), src/app/ (broadcast, play-alone and multiplayer controllers; no DOM), src/ui/ (Preact screens, i18n, theme), src/ui/table/ (three.js scene), src/pipeline/, src/protocol/, src/modem/, src/audio/ unchanged. Remove the old Wail screens (Compose, Crypt, Altar) and src/store. Keep the existing layer and naming rules; add: src/game and src/app never import from src/ui.

Do not change protocol.md, tech.md or audio-dsp.md. Quote the final text of each file.
```

## H2 · Update spec `10-game`: HUSH rules (pure)

Mode: **Spec** (update the existing spec). Model: sonnet to plan, haiku for tasks.

```
Update the existing spec 10-game for HUSH. Source of truth: requirements R28-R32 and the "Clue types", "The night" and "Balance" sections in docs/planning/12-hush-game-design.md. The reference clue engine and its weights are in spikes/hush-clues.ts (read it, do not import it).

Scope: src/game/ only, pure TypeScript, no DOM, runnable in Node, randomness from an injected rng.
1. Seats form a ring (candle i sits between i-1 and i+1, wrapping).
2. Extend the Clue type with the five HUSH kinds: human(a), one-of(a,b) and next-to(a) as clear clues; one-of(a,b,c) and same-side(a,b) as foggy clues. Pairs and triples are always in ascending order (reuse the existing oneOf ordering helper).
3. makeClues(state, receiver, rng) returns { clear, foggy } for one player. It never names the receiver or a banished player. For a human receiver both are true for the actual roles. For a Possessed receiver each is false with about 55% chance and still believable. "human" clues are rarer (weight 0.35, as in the spike).
4. Dawn (R30): with 5 players, when the second vote ends and a Possessed is still in, winner returns 'possessed' and the state records dawn = true. Other counts keep the existing rule.
5. pickEvent(round, previousEvent, rng) (R31): none in round 1, at most one per round, never the same as the previous one; events: blackout, truth, double, silence.
6. scoreGame(result) and levelFor(xp) (R32): XP 50 played, +120 win, +40 per challenge won, +60 per correct vote; 300 XP per level; badges First win, Sharp eye, Master liar, Perfect memory, Ghost friend, with the rule for each written in the design.

Keep every existing test passing. If a rule changes an existing requirement, update that requirement and its property test in the spec; never weaken a test.

Property tests (numRuns 300 or more) in tests/game/: R29.clue-rules.prop.test.ts (never names the receiver or a banished player; human receivers always get true clear and foggy clues; pairs and triples ascending), R30.dawn.prop.test.ts, R31.events.prop.test.ts, R32.xp.prop.test.ts (formula exact; level never goes down as XP grows).
```

## H3 · Spec `04-hush-app`: app shell, words, errors, PWA (in the Kiro IDE)

Mode: **Spec**, in the **IDE**. Model: sonnet.

```
Create a spec named 04-hush-app for HUSH. Source of truth: the "Screens" and "Languages, accessibility, speed" sections and R33, R34, R37 in docs/planning/12-hush-game-design.md, and .kiro/steering/haunted-ui.md. Look and words: spikes/feel.html and spikes/feel.ts (design reference only, write fresh code).

Scope: src/main.tsx, src/ui/ (not src/ui/table/), index.html, public/.
1. App shell in Preact: Title (HUSH logo, Play alone, Play with friends, How to play, How does the Ghost talk?, settings), How to play (4 slides, skippable), Settings (sound, calm mode, language), and screen routing without a router library. Play alone and Play with friends open placeholder screens that later specs fill.
2. i18n: src/ui/i18n/en.ts and src/ui/i18n/hi.ts with identical keys, typed so a missing key fails the typecheck; language chosen on the title screen and remembered on the device (R37).
3. Ghost voice (R33): one component that shows a Ghost line plus exactly one button for the next step. Cases: mic blocked, sound off or muted, nobody joined, offline first load, browser without Web Audio, browser without WebGL (the game still runs on the 2D table). The lines are playful and short; the button text is plain.
4. "How does the Ghost talk?" (R34): 5 short animated cards (frames, whitening, CRC check, broadcast repeats, one key per player), plain words.
5. Calm mode: no flashing, shaking or jump-scare anywhere; also follows prefers-reduced-motion.
6. HUSH branding: page title, theme colour, favicon and the icons in public/icons/ (already there), fonts with @fontsource/cinzel and @fontsource/inter (already installed).
7. Installable offline PWA: a web manifest and a service worker that caches the built app so it works in airplane mode after the first load. vite-plugin-pwa is allowed (reason: correct caching of hashed build files).

Tests: tests/ui/R37.i18n-keys.prop.test.ts (every key in en exists in hi with a non-empty string, and the reverse); a test that each R33 case renders a line and one button; a test that calm mode removes the flashing classes.
```

## H4 · Spec `07-haunted-table`: the 3D table

Mode: **Spec**. Model: sonnet. **Use the Context7 MCP server** for three.js 0.170 APIs, and say in the design which APIs you checked.

```
Create a spec named 07-haunted-table for HUSH. Source of truth: the v4 notes at the top of docs/planning/12-hush-game-design.md, R38, and .kiro/steering/haunted-ui.md. Design reference: spikes/hush-scene.ts (read it, write fresh code). Use the Context7 MCP server to check every three.js 0.170 API you use (EffectComposer, UnrealBloomPass, OutputPass, three/addons imports), and list them in design.md.

Scope: src/ui/table/ only.
1. createTable({ canvas, players, you, calm }) builds a first-person seat at a round table (oval on portrait screens) with hooded figures, one candle per player, name tags kept inside the screen, smoke and a moon back light, with subtle bloom.
2. Controls the game needs: setNames, figure(i, 'idle' | 'talk' | 'gone' | 'possessed'), candle(i, on), focus(i), addArrow(from, to) / clearArrows for votes, orb('green' | 'red' | 'gold'), dispose().
3. Low-power mode (R38): a pure function shouldGoLowPower(frameTimes) in src/ui/table/frame-rate.ts decides when the frame rate stayed under 40 FPS for 3 seconds; low power removes bloom and most particles and is reported once through a callback.
4. Calm mode: no camera shake and no flashes.
5. No WebGL (some browsers, locked-down laptops): show a simple 2D candle table in CSS with the same controls instead of crashing, and report it once through the same callback. (Found Nov 28: the prototype crashes outright without WebGL.)
6. Portrait and landscape both look right from 360 px wide phones to desktop.

Tests: tests/ui/R38.low-power.prop.test.ts for shouldGoLowPower (never triggers on a steady 60 FPS, always triggers after 3 s under 40 FPS, never triggers twice).
```

## H5 · Spec `06-play-alone`: the full solo game (the judges' path)

Mode: **Spec**. Model: sonnet. After this spec, **deploy**: this is the build judges will try.

```
Create a spec named 06-play-alone for HUSH. Where docs/planning/04-prd.md and doc 12 differ, doc 12 wins (Play alone is 1 human + 4 bots). Source of truth: R26, R28-R32, R35, R36 and "The night", "The Hush ritual", "The Curse" and the v4 notes in docs/planning/12-hush-game-design.md. Design reference for flow, pacing, bots and challenges: spikes/feel.ts, spikes/hush-bots.ts, spikes/hush-challenges.ts, spikes/hush-audio.ts (read them, write fresh code).

Scope:
- src/game/bots.ts (pure): bots that read their clues, accuse, agree, defend, pressure a quiet player and vote, with suspicion that an accusation from the same speaker about the same target counts once per round, and Defend lowers suspicion of the defender. Random names from a list. A Possessed bot curses at most once per game (45% chance per clue round); after a curse, human bots add +0.5 suspicion to the 3 cursed seats (balance in doc 12, "The Curse").
- src/game/challenges.ts (pure): song (repeat a sequence), knocks (count), catch (tap in time), rotating by round, with the win rule for each.
- src/app/play-alone.ts (no DOM): runs a whole night for 1 human + 4 bots using src/game; the Ghost's messages to the human player go through the real modem in memory (GgwaveModem encode, then a second GgwaveModem decode, R26), and when a bot curses, ghost-like tones are mixed into that waveform before decoding (R36), so a lost clue is a real modem failure.
- src/ui/ screens for the game: step bar (Role, Clue, Talk, Vote), HUSH overlay (R35), hold-to-see role and clue, challenge screen with Ready + 3-2-1, talk phase (35 s, speeding heartbeat, chat with quick-say buttons, Accuse, Defend), vote with arrows showing who voted for whom, reveal cinematic, dawn, end screen with XP, level bar, badges and Play again (R32, saved on the device). Uses src/ui/table/ and the R33 Ghost voice. Sound and haptics from a small src/ui/sound.ts (drone, heartbeat, knock, sting) built on Web Audio.

Tests: tests/app/R26.play-alone.test.ts (with a fixed rng, a full night ends with a winner, the human's clues arrive through the in-memory modem, and a curse makes the human's clue fail for that round only); tests/game/R28.challenges.prop.test.ts; tests/game/bots.prop.test.ts (accusations counted once per speaker and target per round; a bot never votes for itself; a Possessed bot curses at most once).
```

## H6 · Update spec `03-crypto`: key exchange for players

Mode: **Spec** (update). Model: sonnet to plan, haiku for tasks.

```
Update the existing spec 03-crypto for HUSH multiplayer: R21 and R22 in docs/planning/04-prd.md and "How friends connect" and "Game messages" in docs/planning/12-hush-game-design.md.

Add src/pipeline/keyx.ts, pure Web Crypto (globalThis.crypto.subtle), runnable in Node 22:
1. createKeyPair(): ECDH P-256, private key non-extractable.
2. exportPublicKey(pair): raw 65 bytes. importPublicKey(bytes): { ok: false, error: 'bad-public-key' } for anything that is not a valid 65-byte P-256 point; never throws.
3. fingerprint(publicKeyBytes): first 4 bytes of SHA-256 of the raw key.
4. deriveSharedKey(myPrivate, theirPublic, gameId): ECDH, then HKDF-SHA-256 with gameId as salt and "hush" as info, giving a non-extractable AES-GCM-256 key.
5. seal(key, iv12, plaintext) and open(key, iv12, sealed): AES-GCM, 16-byte tag; open never throws and returns { ok: false, error: 'wrong-key' } on any failure.
6. ivFor(messageType, round, candle): a deterministic 12-byte IV, never repeated under one key within a game.

Property tests: tests/pipeline/R22.keyx.prop.test.ts (fc.asyncProperty, numRuns 50): for 2-8 players the Ghost and each player derive the same key; each player opens its own box and gets { ok: false } for every other player's box; importPublicKey rejects random 65-byte arrays not on the curve. Do not change lock/unlock or any existing test.
```

## H7 · Update spec `10-game`: HUSH messages and sessions

Mode: **Spec** (update). Model: sonnet to plan, haiku for tasks.

```
Update the existing spec 10-game with the "Game messages (HUSH, multiplayer)" table in docs/planning/12-hush-game-design.md and requirements R20-R25, R35 and R36.

Add src/game/messages.ts: encode and decode for join, roles, hush, clue, reveal and end (first payload byte = type). Per-player parts are found by fingerprint and sealed with src/pipeline/keyx.ts (seal, ivFor). Each message fits in at most 3 data frames for 8 players (the frame limits are in .kiro/steering/protocol.md). Decoding never throws: anything malformed returns { ok: false, error }.

Add src/game/session.ts with a Ghost session (collects joins up to 8 and ignores a repeated key; builds roles, hush, clue, reveal and end using rules.ts and makeClues) and a player session (makes its key pair and join; reads only its own parts; picks the clear clue if its challenge was won, else the foggy one; if a clue message for the current round never arrived when the next Ghost message does, it reports 'cursed' for that round).

Property tests (fc.asyncProperty, numRuns 50): every message type round-trips for 4-8 players; a player sees exactly its own role and clue; a corrupted part gives { ok: false } and never a different role or clue; a player that misses one clue message reports 'cursed' for that round and nothing else.
```

## H8 · Spec `05-broadcast`

Mode: **Spec**. Model: sonnet to plan, haiku for tasks.

```
Create a spec named 05-broadcast for HUSH. Source of truth: R5 in docs/planning/04-prd.md, R35 in docs/planning/12-hush-game-design.md, docs/research/carousel-sim.md (300 ms gap) and docs/field-tests.md (some frames never decode on one salt, so every repeat changes the salt).

Scope: src/app/broadcast.ts (no DOM). It uses splitPayload and resaltFrame from src/protocol and the Modem interface from src/modem; playback is passed in as an async function so tests run in Node with PassthroughModem. broadcast(payload, options) first sends the hush frame, then plays the manifest and data frames for 3 cycles (or until cancelled), with a new salt for every repeat and a 300 ms gap, and reports progress (cycle, frame) through a callback.

Property test tests/app/R5.carousel.prop.test.ts (numRuns 200): the hush frame comes first; every frame appears in every cycle; salts differ between repeats of the same frame; cancel stops before the next frame.
```

## H9 · Spec `08-multiplayer`: Be the Ghost, Join, the Curse

Mode: **Spec**. Model: sonnet.

```
Create a spec named 08-multiplayer for HUSH. Source of truth: "How friends connect", "The night", "The Hush ritual", "The Curse" and R20-R25, R33, R35, R36 in docs/planning/12-hush-game-design.md, and .kiro/steering/audio-dsp.md. Design reference for the join chirp and mic settings: spikes/seance-check.ts.

Scope: src/app/multiplayer.ts (no DOM) and the Play with friends screens in src/ui/.
1. Be the Ghost: listens for join chirps (mic with echoCancellation, noiseSuppression and autoGainControl off), lights a candle per player on the table, Begin with 4-8 players, then broadcasts roles, hush, clue, reveal and end with src/app/broadcast.ts and src/game/session.ts. Talking and voting happen out loud; the Ghost's holder taps the player the table voted out.
2. Join: plays the join chirp near the Ghost, then listens; shows HUSH (R35), hold-to-see role and clue, its own challenge (it shows the clear clue on a win, the foggy clue on a loss), "The Ghost's words were cursed." when a clue was missed (R36), reveal and end.
3. Curse (R36): a Possessed phone that has not cursed sees a Curse button only while a clue broadcast is playing; it plays random ggwave bursts at full volume until that broadcast ends.
4. Ghost-voiced errors (R33): mic blocked, nobody joined after 60 s, sound too quiet.

Tests: tests/app/R36.multiplayer.test.ts in Node with GgwaveModem in memory: a Ghost and 4 players finish a night; when one player curses, the players whose waveform is mixed with its tones report 'cursed' for that round and the others get their clue; no player ever sees another player's role.
```

---

## Extras (cheap, and judges look for each one)

**H-extra 1 · Hook 5, Hindi sync** (Kiro IDE → Agent Hooks → +):
"When src/ui/i18n/en.ts is saved, update src/ui/i18n/hi.ts so it has exactly the same keys, with natural Hindi for every new or changed string. Keep the Ghost's tone playful. Do not change en.ts."

**H-extra 2 · Custom agent run** (after H7 and after H9):
`kiro-cli chat --no-interactive --agent protocol-auditor --model claude-sonnet-4.5 --trust-tools=fs_read "Review src/game/messages.ts, src/game/session.ts, src/pipeline/keyx.ts and src/app/broadcast.ts against your rules. Report file:line findings."`
Then log each finding and its fix in `docs/kiro-writeup.md` (Custom agent).

**H-extra 3 · Playwright MCP play-test** (Kiro IDE chat, dev server running on localhost:5173):
"Use the Playwright MCP server to open http://localhost:5173/?fast, play one full Play alone game to the end screen, and save a screenshot at each step to docs/img/playwright/. List every step where the next action was unclear, text overflowed, or the console showed an error."

**H-extra 4 · Kiro Power** (Kiro IDE → Powers): install one that matches the stack (accessibility, testing or web performance), then: "Use the <power name> power to review src/ui/ and list the top 5 fixes." Run the fixes as normal tasks and write down in the write-up what the Power found.

**H-extra 5 · Kiro Web** (if your account has it): run H-extra 4's review there once and note how it differed from the IDE and CLI.
