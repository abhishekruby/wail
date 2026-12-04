<p align="center"><img src="public/icons/icon-192.png" width="120" alt="HUSH icon: a hooded watcher with glowing eyes holding a candle"></p>

# HUSH

**A ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound: no internet, no app, no accounts.**

One of you is secretly Possessed. Every round the Ghost screams in old dial-up modem tones, and every phone in the room lights up at the same second. Everyone hears the same sound, yet each phone shows a different secret clue. Win a quick challenge to get a clear clue. Then argue, accuse and vote, out loud and face to face, before dawn.

> The dial-up modem died 20 years ago. We dug it up and gave it to a ghost.

Entry for **Kiroween 2026**, category **Resurrection**. Built with **Kiro** (specs, steering, hooks, a custom agent, MCP, property-based tests). Repo name `wail` is from the project's first idea.

## Why

- **Loneliness is common:** about 1 in 6 people feel lonely, 1 in 4 in low-income countries and 1 in 5 young people (WHO, June 2025).
- **The internet is missing where it is worst:** 2.2 billion people are offline, and only 58% of people in rural areas use the internet (ITU, Nov 2025).
- Almost every phone party game needs Wi-Fi or data, an account or a shared TV. HUSH loads once, then works in airplane mode. The phones become secret role cards and the game happens face to face, so phones bring people together instead of pulling them apart.

Who it is for: friends and families at gatherings, college hostels, school and youth groups, camps and treks, long train rides. Sources: [`docs/research/hush-impact-facts.md`](docs/research/hush-impact-facts.md).

## How a night plays

1. One phone or laptop taps **Be the Ghost**. Everyone else taps **Join** and holds their phone near it for 3 seconds. The phone chirps its key, and a candle lights.
2. **The Ghost's letter.** Every phone gets a sealed envelope. Tap the wax seal three times and a card tells you, privately: **Human** or **Possessed**.
3. **A ritual.** A short brain or skill game: the Ghost's Riddle (quick maths), What Comes Next (a pattern), Spell the Name, Steady the Flame, the Lying Candle or Count the Knocks. Harder every night, never the same one twice in a row.
4. **Hush.** The Ghost screams in modem tones. Win the ritual and your clue is sharp (two names, one of them guilty); lose and it is foggy. The Possessed may get lies, and may secretly **Curse** the Ghost's voice by playing ghost tones from their own phone so the players around them miss their clue.
5. **The verdict.** Talk, accuse, vote. Every vote is revealed one by one, then the Ghost reveals: "Sam was… HUMAN." After 2 votes, dawn comes: if the Possessed is still at the table, the Ghost wins.

The Ghost remembers you between games, keeps a Humans-vs-Ghost score and a rank ladder, and **Next night** starts a new game with a twist.

**Judges and solo players:** tap **Play alone** on any laptop. You play against 4 bots, and the Ghost's sound still runs through the real modem, in memory.

## How the Ghost talks

Message → split into frames of 12 to 128 bytes → each frame salted, whitened and sealed with a CRC-16 → [ggwave](https://github.com/ggerganov/ggwave) turns it into tones → speaker → air → microphone → frames checked and reassembled → CRC-32 check → shown only if exact.

The secret part: each phone makes its own key pair when it joins (ECDH P-256). The Ghost seals every player's part of a broadcast with AES-GCM under that player's key. One public scream, a private message for each phone.

What we measured (details in [`docs/field-tests.md`](docs/field-tests.md)):
- ggwave can return **wrong bytes with no error**. A property test found it, so every frame is whitened and CRC-checked.
- Some frames never decode on one particular salt, so every broadcast repeat uses a new salt.
- In simulation, ghost-like tones as loud as the Ghost block a frame 10 times out of 10. That is the Curse.

## Use the sound engine in your own app

The engine is plain TypeScript and runs in the browser and in Node: `src/protocol` (frames, CRCs, reassembly), `src/modem` (ggwave wrapper) and `src/pipeline` (encryption). A full working example is in [`examples/hello-sound.test.ts`](examples/hello-sound.test.ts):

```ts
const tx = await GgwaveModem.create({ sampleRate: 48000, speed: 'normal', volume: 10 });
const split = splitPayload(new TextEncoder().encode('Hush.'), { kind: 0, flags: { compressed: false, locked: false, broadcast: true } });
if (!split.ok) throw new Error(split.error);
const audio = split.frames.map((f) => tx.encode(resaltFrame(f, Math.floor(Math.random() * 256))));
// each result is { ok: true, samples }: play the samples. On the listening side:
for (const bytes of rx.feed(micSamples)) {
  const frame = decodeFrame(bytes);                  // null if the CRC-16 fails
  const result = frame && reassembler.feed(frame);   // 'complete' only if the CRC-32 matches
  if (result?.status === 'complete') show(result.payload);
}
```

```bash
npx vitest run examples   # sends a message through the real modem and checks it arrives exactly
```

## Run it

```bash
nvm use            # Node 22
npm install
npm run dev        # http://localhost:5173
npm run dev:phone  # HTTPS on your LAN, so phones can use the microphone
npm test           # unit + property tests
```

## Status (Dec 3, 2026)

- **Play it:** [abhishekruby.github.io/wail](https://abhishekruby.github.io/wail/). Play alone works on any laptop; Play with friends needs one phone per player in the same room.
- **Built by Kiro and tested:** everything in `src/`: the sound engine (packet protocol, modem, audio, encryption), the game rules, Play alone, multiplayer (Ghost and player phones), the 3D table with a 2D fallback, English and Hindi. 228 tests in 51 files, many of them property tests, run on every deploy.
- **What you see while the Ghost speaks:** a live waterfall of the tones, one light per frame as it decodes, the CRC-32 check, and a row of sealed boxes, one per phone, where only yours opens.
- **Measured:** a clue broadcast for 5 phones takes about 40 s (3 salted passes); 8 phones about 56 s.
- **Not yet tested:** multiplayer over real air on real phones (range, echo). It is tested end to end in an in-memory room with up to 8 phones.
- **Design:** [`docs/planning/12-hush-game-design.md`](docs/planning/12-hush-game-design.md).

## Built with Kiro

Specs, steering, hooks, a custom agent and MCP settings live in [`.kiro/`](.kiro/). The full story, including what property tests caught and where Kiro surprised us, is in [`docs/kiro-writeup.md`](docs/kiro-writeup.md).

## Prior art, and how HUSH differs

Data over sound is not new: [ggwave](https://github.com/ggerganov/ggwave) and its app Waver (the modem we use), [Nedagram](https://github.com/shayanb/Nedagram) (offline text over sound between two people), Chirp (SDK withdrawn after Sonos bought it in 2020) and Quiet.js. Phone party games like Jackbox, Among Us and Werewolf apps need internet, a shared screen or a room code.

HUSH is a game played **through** sound: one speaker for the whole room, a private secret for each phone inside one public broadcast, and sound as a move in the game itself (the Curse).

## Credits and disclosure

- Modem: [ggwave](https://github.com/ggerganov/ggwave) by Georgi Gerganov (MIT). Fonts: Cinzel and Inter (SIL OFL), self-hosted.
- Product code in `src/` is built with Kiro. Planning docs, `spikes/` (prototypes and simulations), `examples/`, icons and research were made with Claude Code and Gemini (Antigravity). Every exception is listed in [`docs/kiro-writeup.md`](docs/kiro-writeup.md).

## Licence

MIT. See [LICENSE](LICENSE).
