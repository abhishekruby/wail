---
inclusion: always
---

# Product: HUSH

**HUSH is a ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound: no internet, no app, no accounts.**

## Users

- **Primary:** Friends and families, 4–8 people gathered in one room. One phone or laptop in the middle is the Ghost; everyone else holds their phone near it to join. The game happens face to face, with secrets sent over sound.
- **Secondary:** Judges and solo players on a laptop using **Play alone** (you + 4 bots, full game).

## What matters most, in order

1. **Fun within 30 seconds through Play alone.** A judge or first-time user taps Play alone on a laptop and immediately gets into a complete game with bots. Winning matters, the Ghost speaks, the room has atmosphere, challenges feel rewarding. The first 30 seconds decide whether they keep playing.

2. **Secrets stay secret on a public sound channel.** One Ghost broadcast, a different private message decrypted on each phone. Per-player AES-GCM boxes inside the sound. Never show a role or clue unless the message checksum passes exactly.

3. **Zero setup, no internet after the first load, no accounts.** Open a link, the app installs as a PWA, works in airplane mode. Join by sound (chirp your public key). No room codes, no QR, no sign-in, no server, no data leaving the device.

4. **Never show a wrong role or clue.** CRC-16 per frame, CRC-32 per message, decrypt only if exact. A failed check shows nothing, never a corrupted message. See `protocol.md` and `tech.md` for the measured facts about ggwave.

5. **Accessible:** Text for every sound event, vibration, calm mode (no flashing, shaking or jump-scare), WCAG AA contrast, 48 px minimum buttons, screen-reader labels, colour-blind-safe role design. **English and Hindi**, synced by a Kiro hook.

## Scope

Requirements R20–R38 live in `docs/planning/04-prd.md` (v2.0, EARS notation) and `docs/planning/12-hush-game-design.md` (v5).

**Must (credits target: 50 free + 4,000 from hackathon):**
- Play alone: full game with 4 bots, challenges, clues, bots that talk and vote, the dawn rule, XP and badges
- 3D candlelit table (three.js), HUSH branding and look
- Offline PWA, live Vercel URL
- Ghost-voiced errors and empty states (R33)

**Should:**
- Real multiplayer: join by sound (chirp public keys), roles and clues over the Ghost's broadcast, per-player AES-GCM boxes (specs 03, 05, 10)
- The Curse (R36): a Possessed player's phone plays ghost-like tones while the Ghost speaks, blocking nearby phones' clues
- Hindi + English (R37), random Ghost events (R31), XP and badges (R32)

**Could:**
- 6–8 players (2 Possessed, different vote limit)
- Low-power mode (R38) when frame rate stays below 40 FPS
- "How does the Ghost talk?" explainer (R34)

If credits run short, **Play alone ships first**: it is what a judge will try alone on a laptop.

## Out of scope for v1

Contact cards, location cards, accounts, servers, mesh relaying, ultrasound, vote by sound, Kiro Crew app.
