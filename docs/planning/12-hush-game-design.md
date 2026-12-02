# 12 · HUSH game design (v5)

Status: Nov 26, 2026. Replaces `11-seance-game-design.md` (the Séance draft). Name chosen by Abhishek: **HUSH**. The feel prototype is `spikes/feel.html` (one device, you + 4 bots). v4 (Nov 27) adds the look and pacing Kiro should copy: a first-person seat at the table with hooded figures, bloom glow, a step bar (Role, Clue, Talk, Vote), the clue pinned during talk, a Ready + 3-2-1 before each challenge, bots that pressure a quiet player, a Defend button, ghost taunts, a cinematic reveal (all candles dim but the accused, heartbeat, then a glitch jump-scare and red eyes when the Possessed is caught), and 35-second talk for Play alone. v5 (Nov 28) adds the Hush ritual, the Curse, Hindi + English, accessibility, low-power mode and the full screen list; see the sections below and `13-gap-analysis.md`. Kiro builds the product from this page; the prototype is a design reference, not product code.

## One line

HUSH is a ghost game for friends in one room. One phone in the middle is the Ghost. It speaks to every phone with sound, hands out secret roles and clues, and one player is secretly Possessed. No internet, no Wi-Fi, no accounts.

## How friends connect (multiplayer)

Sound is one-way after joining, so the design never needs a phone to talk back except once.

1. **The Ghost:** one phone or laptop in the middle taps **Be the Ghost**, ideally on a speaker.
2. **Join:** each player opens HUSH and taps **Join**, holding the phone near the Ghost for about 3 seconds. The phone plays one chirp carrying its public key (measured: works at arm's length, `docs/field-tests.md`). A candle lights on the Ghost's screen. This is the only time a phone sends.
3. **Everything else** comes from the Ghost to all phones at once: roles, clues, events, the vote result, the ending.
4. **Talking and voting happen out loud.** Players argue in person and point at the same moment; the Ghost's holder taps the player the table voted out. (The vote arrows and quick-chat buttons are for Play alone, where the other players are bots.)

## The night (5 players; 1 Possessed)

1. **Intro slides** (skippable): one phone is the Ghost; one of you is Possessed; win the Ghost's challenge for a clue; talk, accuse, vote, only 2 votes before dawn.
2. **Join** (above), then silence, then the Ghost speaks: every phone shows **Hold to see your role**: HUMAN or POSSESSED.
3. **Each round:**
   - Sometimes a **Ghost event** (never the same twice in a row, none in round 1): **Blackout** (one player gets no clue), **A gift of truth** (the Ghost tells everyone one human), **Double clue** (win the challenge, get two clues), **Silence** (10 seconds, nobody speaks, watch faces).
   - **Challenge** on each phone (10 to 15 s): *Repeat the ghost's song* (memory), *Count the knocks* (listening), *Catch the spirit* (speed). They rotate so rounds feel different.
   - **Clue:** win = clear clue; lose = foggy clue (vaguer, still true for humans). Possessed players get a lie about half the time.
   - **Talk** (60 s, with a speeding heartbeat), then **vote**.
   - The candle of the voted player goes out; the Ghost reveals HUMAN or POSSESSED.
4. **Dawn:** after **2 votes** the candles burn out. If the Possessed is still at the table, the Ghost wins.
5. **End:** winner, every role, XP gained, level bar, new badges, a teaser for the next game.

## The Hush ritual (v5)

Whenever the Ghost is about to speak (roles, clues, events, reveal), every phone shows **HUSH** with a finger-to-lips icon, vibrates once, and the Ghost's line says "Hush…". Players must stay silent until the sound ends. The reason is real: speech covers part of the 2 to 6 kHz band the Ghost uses, so talking can cost someone their clue. In Play alone the screen does the same, so the habit is learned before the first real game.

## The Curse (v5)

Once per game, a Possessed player may tap **Curse** while the Ghost is speaking. Their phone then plays ghost-like tones (random ggwave bursts at full volume) for as long as the Ghost speaks. Phones near the cursed phone fail to decode that clue; phones further away still get theirs.

- A phone that missed a clue shows "The Ghost's words were cursed." when the next Ghost message arrives, so it knows to say so out loud.
- Nobody is told who cursed. The table must work out who sat near the phones that lost their clue.
- Play alone: a Possessed bot may curse once; the in-memory waveform sent to the cursed players' decoders is mixed with the same tones, so the effect is the real modem failing, not a fake message.
- Simulated (`docs/field-tests.md`, Nov 28): tones as loud as the Ghost block a 64 B frame 10/10; at one tenth the power, 3/10. Real-room test pending.
- **It is a gamble, by design** (`spikes/balance-sim.test.ts`, 5 bots, 5,000 games per row, Nov 28). If nobody reacts, the Curse is strong: the Possessed wins 60% instead of 49%. But the curser is always one of the 3 players who lost their clue. The more the table suspects those 3, the worse it gets for the Possessed:

  | Table reaction (extra suspicion on the 3 cursed seats) | +0 | +0.3 | +0.5 | +0.9 | +1.5 |
  | --- | --- | --- | --- | --- | --- |
  | Possessed wins (no Curse: 49%) | 60% | 50% | 42–44% | 30% | 20% |

  The bots react with +0.5, a modest risk. In a real room, the Possessed must hide where the noise comes from (a sleeve, under the table), and a sharp table will catch them.

## Clue types

| Clue | Clear or foggy | Example |
| --- | --- | --- |
| human | clear (rarer, weight 0.35) | "Mia is human." |
| one-of (2) | clear | "Mia or Sam is possessed." |
| next-to | clear | "The possessed sits next to Ravi." (seats are a ring) |
| one-of (3) | foggy | "One of Mia, Sam or Leo is possessed." |
| same-side | foggy | "Mia and Sam are on the same side." |

Rules: a clue never names the player receiving it or a player already out. Humans' clues are always true. Checked over 4,000 random games (`spikes/hush-clues.ts`).

**With friends**, the Ghost cannot know who won a challenge (phones do not send back). So the clue broadcast carries, for each player, one AES-GCM box with both a clear and a foggy clue (about 6 bytes + 16-byte tag); the phone shows the clear one only if its own challenge was won. For 5 players this is about 180 bytes: 2 data frames.

## Game messages (HUSH, multiplayer)

The first payload byte is the type. Every message goes through the existing pipeline (split into frames, CRC-16 per frame, CRC-32 per message, a new salt per repeat). Kiro's spec design picks the exact byte layout within these limits: each message fits in at most 3 data frames for 8 players, and per-player parts are found by the 4-byte key fingerprint and sealed with that player's AES-GCM key and a deterministic IV (`ivFor(type, round, candle)`), so no IV is sent on the air.

| Type | Sent by | Holds |
| --- | --- | --- |
| join | each phone, once | its 65-byte ECDH public key |
| roles | Ghost | game id; Ghost's 65-byte public key; for each player: fingerprint + sealed role (a Possessed player also gets the other Possessed candle) |
| hush | Ghost | round and what comes next (roles, clue, reveal, end), sent before every other Ghost message (R35) |
| clue | Ghost | round, event of the round; for each player still in: fingerprint + one sealed box holding the clear clue and the foggy clue (none for a Blackout target; two clear clues on Double) |
| reveal | Ghost | the candle voted out and its role |
| end | Ghost | winner, every role, whether it was dawn |

## Balance (simulated, 3,000 bot games each)

| Rules | Possessed wins | Caught in round 1 |
| --- | --- | --- |
| Every human gets a clue every round, no dawn | 0.2% | 54% |
| Clues only for challenge winners (50%), more vote doubt | 15–21% | 23–28% |
| Plus **dawn after 2 votes** (chosen) | **37%** | 27% |

Humans win a bit more often, which suits a party game. **Re-run Nov 28** with a saved, all-bot table (`spikes/balance-sim.test.ts`, 5 bots, 7 lines of talk per round, bots get a clue half the time): the Possessed wins **49%** with the dawn rule. The 37% above came from an earlier run whose script was not kept. Use the saved script from now on. 6 to 8 players (2 Possessed) need their own vote limit; simulate before shipping.

## Why people play again (psychology)

- **Anticipation and silence** before every reveal; the heartbeat speeds up as time runs out (time pressure).
- **Private secret, public face:** hold-to-see means only you know; everyone watches your face.
- **Skill changes information:** challenges make clues feel earned.
- **Variety:** random events, rotating challenges, random bot names and Ghost lines, so no two nights sound the same.
- **Progress:** XP, levels and badges (First win, Sharp eye, Master liar, Perfect memory, Ghost friend), saved on the device. A teaser on the end screen ("Can you win as the Possessed?").
- **Social proof in the room:** every phone buzzes at the same second.

## Screens (every state must be designed)

| Screen | What it holds |
| --- | --- |
| Title | HUSH logo, Play alone, Play with friends, How to play, How does the Ghost talk?, settings (sound, calm mode, language) |
| How to play | 4 short slides, skippable |
| Play with friends | Be the Ghost / Join, then the candle circle as players join |
| Table (in game) | first-person 3D table, name tags, step bar (Role, Clue, Talk, Vote), status line, pinned clue, chat (Play alone), action buttons |
| Hold to see | role or clue, visible only while held |
| Challenge | song, knocks or catch; Ready + 3-2-1; result |
| Reveal | candles dim, heartbeat, HUMAN or POSSESSED; jump-scare on a caught Possessed (none in calm mode) |
| End | winner, every role, XP, level bar, badges, Play again, teaser |
| Errors and empty states | Ghost-voiced line + one button (R33) |
| How does the Ghost talk? | short animated explainer (R34) |

## Languages, accessibility, speed

- English and Hindi. Every string lives in one file per language; a Kiro hook keeps them in sync.
- Every sound event also appears as text and vibrates where supported. Calm mode removes flashing, shaking and the jump-scare. Buttons are at least 48 px, labelled for screen readers. Roles use shape and word as well as colour.
- 60 FPS target on a mid-range Android; if the frame rate stays under 40 FPS for 3 seconds, switch to low-power mode (no bloom, fewer particles) and say so once.
- Installable PWA; works in airplane mode after the first load.

## New requirements (add to the PRD)

| ID | Requirement |
| --- | --- |
| R28 | WHEN a round starts, each phone SHALL run one challenge (song, knocks or catch, rotating) and show the clear clue on a win and the foggy clue on a loss. |
| R29 | THE clue engine SHALL produce the five clue types above; a clue SHALL never name the receiver or a banished player; clues to humans SHALL be true. |
| R30 | WHEN the second vote ends with the Possessed still in the game (5 players), THE SYSTEM SHALL end the night with the Ghost winning ("dawn"). |
| R31 | FROM round 2, THE Ghost SHALL announce at most one random event per round (blackout, truth, double, silence), never the same event twice in a row. |
| R32 | WHEN a game ends, THE SYSTEM SHALL add XP (50 played, +120 win, +40 per challenge won, +60 per correct vote), update the level (300 XP each) and award new badges, stored only on the device. |
| R33 | WHEN anything goes wrong or a screen is empty (mic blocked, sound off, no one joined, offline first load), THE Ghost SHALL say it in one short, playful line with one plain next step and a button for that step. |
| R34 | THE app SHALL include "How does the Ghost talk?": a short explainer (frames, whitening, CRC, broadcast repeats, per-player keys) for learners, linked from the title screen. |
| R35 | WHEN the Ghost is about to broadcast, it SHALL first send a short hush frame; every phone that hears it SHALL show HUSH and vibrate, and clear it when the broadcast ends. |
| R36 | WHILE the Ghost is broadcasting a clue, a Possessed player who has not yet cursed SHALL be able to tap Curse once per game; the phone SHALL play ghost-like tones until the broadcast ends. A phone that missed a clue SHALL say it was cursed when the next Ghost message arrives. |
| R37 | THE app SHALL offer English and Hindi, chosen on the title screen and remembered on the device. |
| R38 | IF the frame rate stays below 40 FPS for 3 seconds, THEN THE SYSTEM SHALL switch to low-power mode and tell the player once. |

## Scope with the credits (50 free on Dec 1, then 4,000 from the hackathon)

1. **Must:** Play alone (bots, challenges, clues, voting arrows, dawn), the 3D table, HUSH branding, offline PWA, live URL.
2. **Should:** real multiplayer join + roles + clues over sound (specs 03 key exchange, 05 broadcast, 10 messages).
3. **Should:** the Curse, Hindi, events, XP and badges.
4. **Could:** 6–8 players.

If credits run short, Play alone ships first: it is what a judge will try alone on a laptop.
