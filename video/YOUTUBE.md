# YouTube upload: HUSH demo video

**File:** `video/out/hush-demo.mp4` (1920×1080, 30 fps, 2:59)
**Visibility:** Public (Devpost needs a public YouTube or Vimeo link)

## Title

HUSH: a ghost party game where phones talk in sound, with no internet (Kiroween 2026)

## Description

One phone becomes the Ghost. It screams in modem tones, and every phone in the room decodes a different secret: your role, your clue, the name of the Possessed. No Wi-Fi, no app store, no accounts.

▶ Play alone now, on any laptop: https://abhishekruby.github.io/wail/
💻 Code (with the .kiro specs, steering, hooks and agents): https://github.com/abhishekruby/wail

How it works: every message is split into frames of up to 128 bytes, salted, whitened and sealed with a CRC-16, then sung as tones by ggwave. Each phone makes its own key (ECDH P-256), and the Ghost seals every player's part with AES-GCM. One public scream, a private message for every phone.

Built spec-first with Kiro: 12 specs, steering, hooks, custom agents and 364 tests, including property tests that caught ggwave returning wrong bytes with no error.

Kiroween 2026 · Category: Resurrection

Disclosure: the scenes with drawn characters around a table are a dramatisation. Every phone screen in the video is real footage of the app. The voice-over is AI-generated (Microsoft neural voices). All sound effects are synthesized by us or made by the game's own ggwave modem; no third-party music.

## Chapters

0:00 This sound is a secret
0:15 Why: party games need Wi-Fi, accounts, a screen
0:29 HUSH
0:44 Join with sound
0:54 The Ghost's letter
1:07 Rituals: riddle, pattern, spirit board
1:24 Hush: one scream, a different clue per phone
1:41 The Curse
1:48 The verdict
2:03 The Ghost remembers you
2:12 How the Ghost talks
2:27 Built with Kiro
2:44 Play now
