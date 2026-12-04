# YouTube upload: HUSH demo video

**File:** `video/out/hush-demo-v2.mp4` (1920×1080, 30 fps, 1:08). Thumbnail: `video/out/thumbnail.jpg`.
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
0:06 No Wi-Fi. No app. No accounts.
0:12 HUSH
0:15 Join with sound
0:19 The Ghost's letter
0:24 Rituals
0:28 The hush: one scream, a clue per phone
0:37 The Curse
0:39 Talk. Accuse. Vote.
0:47 The Ghost remembers you
0:51 How it works, built with Kiro
0:59 Play now
