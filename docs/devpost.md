# HUSH: Devpost submission draft

> Draft for the Kiroween 2026 Devpost form. Category: **Resurrection**. Fill the bracketed items before submitting.

**Tagline (one line):** A ghost party game where one phone is the Ghost and whispers a different secret to every phone in the room, using sound, with no internet.

**Live demo:** https://abhishekruby.github.io/wail/ (tap **Play alone** on any laptop or phone)
**Repo:** https://github.com/abhishekruby/wail
**Video:** https://youtu.be/OOEtcBhaCdI

## Inspiration

The dial-up modem died twenty years ago. We dug it up and gave it to a ghost.

Almost every phone party game needs Wi-Fi, an account or a shared TV. Meanwhile 2.2 billion people are offline (ITU, 2025), and about 1 in 6 people feel lonely (WHO, 2025). We wanted a game for a room full of friends that works anywhere (a hostel, a train, a camp) and puts the phones face down between people instead of in front of their faces.

## What it does

One phone becomes **the Ghost**. Everyone else joins by holding their phone near it for three seconds: the phone chirps its key in sound and a candle lights.

Every round:
1. **The Ghost's letter.** Each phone gets a sealed envelope. Tap the wax seal three times, the flap opens and an award-style card tells you, privately, whether you are **Human** or **Possessed**.
2. **A ritual.** A 10 to 15 second brain or skill game decides how sharp your next clue is: the Ghost's Riddle (a quick maths puzzle), What Comes Next (a pattern), Spell the Name (the planchette glides over a spirit board; tap the letters back), Steady the Flame, the Lying Candle, or Count the Knocks. Harder every night; never the same one twice in a row.
3. **Hush.** The Ghost screams in modem tones. Every phone in the room hears the same sound, yet each one decodes a different sealed message. Win the ritual and your clue is sharp ("One of two hands holds the knife: Ravi or Sam"). Lose and it is foggy. The Possessed may get lies, and may secretly **Curse** the Ghost's voice so the players beside them lose their clue.
4. **The verdict.** Talk, accuse, vote. Every vote is revealed one by one, the table chooses, and the Ghost reveals: "Sam was… POSSESSED."

The Ghost remembers you between games ("You came back. Was it luck or wit?"), keeps a Humans-vs-Ghost score and a rank ladder (Skeptic to Exorcist), and **Next night** starts the next game with a new twist (Blackout, Double clue, Silence).

**Play alone:** judges and solo players can play against four bots on one laptop; the Ghost's sound still runs through the real modem.

## How we built it (Kiro)

HUSH was built spec-first in **Kiro**: 12 specs, from the modem core and packet protocol up to the game, the spirit-board look and the rituals. Every feature started as `requirements.md` → `design.md` → `tasks.md`, and Kiro built the tasks in batches.

- **Specs** (`.kiro/specs/`): 01 modem core, 02 packet protocol, 03 crypto, 04 app, 05 broadcast, 06 play alone, 07 haunted table, 08 multiplayer, 10 game rules, 11 spirit-board redesign, 12 replay hooks, 13 rituals.
- **Steering** (`.kiro/steering/`): protocol facts (never pass ggwave more than 128 bytes, never trust its output without CRCs), DSP notes, product, structure and the spirit-board design system, so every batch followed the same rules.
- **Hooks** (`.kiro/hooks/`): typecheck on save, protocol tests on save, the full test suite when the agent stops, Hindi string sync, and write-up sync.
- **Custom agents** (`.kiro/agents/`): `hush-builder` (builds tasks with test and typecheck stop hooks) and `protocol-auditor` (checks every protocol rule; all 9 passed on Dec 3).
- **Property-based tests** (fast-check): 364 tests. A property test found that ggwave can return wrong bytes with no error, which is why every frame is whitened and CRC-checked.

Details, including every piece of work done outside Kiro: [`docs/kiro-writeup.md`](kiro-writeup.md).

## How the Ghost talks

Message → frames of 12 to 128 bytes → each frame salted, whitened and sealed with a CRC-16 → ggwave tones → speaker → air → microphone → frames checked and reassembled → CRC-32 → shown only if exact. Each phone makes its own key pair when it joins (ECDH P-256); the Ghost seals every player's part of a broadcast with AES-GCM under that player's key. One public scream, a private message for each phone. Clues are packed into 2 bytes each so a whole round fits in a short broadcast.

## Challenges we ran into

- **ggwave lies sometimes.** It can return wrong bytes with no error, and some byte patterns never decode on a given salt. Fix: whitening, CRC-16 per frame, CRC-32 per message, and a new salt on every repeat.
- **Memory.** One WASM module allows four live ggwave instances; creating one per modem crashed the laptop during tests. Fix: a module pool with explicit free.
- **Trust, but verify the agent.** Kiro batches sometimes reported "0 failed tests" while the suite was actually hanging (a puzzle generator could loop forever). We ran every batch's typecheck and tests ourselves, played the game in a headless browser after each batch, and sent Kiro measured bug reports with counterexamples; that loop fixed the real cause every time.
- **Making it fun, not just clever.** The first version worked but felt like a debugger. Playtests drove a full redesign (the spirit board, the Ghost's letter, rituals, the vote tally) and sharper clues that point at the Possessed.

## Accomplishments we're proud of

- A real, private, many-to-many messaging system over sound, in the browser, offline.
- A party game that works in airplane mode after one load.
- 364 tests, including property tests that caught real bugs in the modem layer.

## What we learned

- **Spec-first scales.** Twelve specs and a handful of steering rules kept a large codebase consistent across dozens of Kiro batches: every batch followed the same protocol facts and design tokens.
- **"Done" means verified.** An agent can report green tests while the suite is hanging. We ran the typecheck, the tests and a real browser after every batch, and sent Kiro measured bug reports with counterexamples; that fixed root causes instead of symptoms.
- **Playtests beat features.** The first version worked but felt like a debugger. Real players asked for a tap-three-times letter, readable cards, brain-game rituals and clues that point at the Possessed, and that is what made it fun.
- **Sound is a hostile channel.** Never trust a decoder without checksums: whitening, a CRC per frame and a CRC per message turned a lossy, sometimes-lying modem into a reliable private channel.

## What's next

- Two more clue types ("opposite sides", "not beside") using spare bits in the clue box.
- More rituals, and a Ghost voice line per ritual.
- Real-room range tuning on more phone models.

## Built with

TypeScript, Preact, Vite, three.js, ggwave (WASM), Web Audio, Web Crypto (ECDH P-256, AES-GCM), Vitest, fast-check, Kiro.
