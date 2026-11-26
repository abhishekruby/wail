# 12 · HUSH game design (v3)

Status: Nov 26, 2026. Replaces `11-seance-game-design.md` (the Séance draft). Name chosen by Abhishek: **HUSH**. The feel prototype is `spikes/feel.html` (one device, you + 4 bots). v4 (Nov 27) adds the look and pacing Kiro should copy: a first-person seat at the table with hooded figures, bloom glow, a step bar (Role, Clue, Talk, Vote), the clue pinned during talk, a Ready + 3-2-1 before each challenge, bots that pressure a quiet player, a Defend button, ghost taunts, a cinematic reveal (all candles dim but the accused, heartbeat, then a glitch jump-scare and red eyes when the Possessed is caught), and 35-second talk for Play alone. Kiro builds the product from this page; the prototype is a design reference, not product code.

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

## Balance (simulated, 3,000 bot games each)

| Rules | Possessed wins | Caught in round 1 |
| --- | --- | --- |
| Every human gets a clue every round, no dawn | 0.2% | 54% |
| Clues only for challenge winners (50%), more vote doubt | 15–21% | 23–28% |
| Plus **dawn after 2 votes** (chosen) | **37%** | 27% |

Humans win a bit more often, which suits a party game. 6 to 8 players (2 Possessed) need their own vote limit; simulate before shipping.

## Why people play again (psychology)

- **Anticipation and silence** before every reveal; the heartbeat speeds up as time runs out (time pressure).
- **Private secret, public face:** hold-to-see means only you know; everyone watches your face.
- **Skill changes information:** challenges make clues feel earned.
- **Variety:** random events, rotating challenges, random bot names and Ghost lines, so no two nights sound the same.
- **Progress:** XP, levels and badges (First win, Sharp eye, Master liar, Perfect memory, Ghost friend), saved on the device. A teaser on the end screen ("Can you win as the Possessed?").
- **Social proof in the room:** every phone buzzes at the same second.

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

## Scope with the credits we have (about 50 on Dec 1)

1. **Must:** Play alone (bots, challenges, clues, voting arrows, dawn), the 3D table, HUSH branding, offline PWA, live URL.
2. **Should:** real multiplayer join + roles + clues over sound (specs 03 key exchange, 05 broadcast, 10 messages).
3. **Could:** events, XP and badges, 6–8 players.

If credits run short, Play alone ships first: it is what a judge will try alone on a laptop.
