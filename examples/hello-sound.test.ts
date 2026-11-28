// "Use it in your app": send a message as sound and get it back, exact or not at all.
// The engine is src/protocol (frames, CRCs, reassembly) + src/modem (ggwave). Run: npx vitest run examples
// Here the "air" is an array in memory; in a browser, play `audio` with Web Audio and feed the mic into `rx.feed`.
import { it, expect } from 'vitest';
import { splitPayload, resaltFrame, decodeFrame, createReassembler } from '../src/protocol/index.js';
import { GgwaveModem } from '../src/modem/index.js';

it('sends "Hush. The ghost is listening." over sound and gets it back exactly', async () => {
  const config = { sampleRate: 48000, speed: 'normal' as const, volume: 10 };
  const tx = await GgwaveModem.create(config); // sender
  const rx = await GgwaveModem.create(config); // receiver
  const message = new TextEncoder().encode('Hush. The ghost is listening.');

  // 1. Split into frames of 12-128 bytes (manifest + data, each with salt, whitening and CRC-16)
  const split = splitPayload(message, { kind: 0, flags: { compressed: false, locked: false, broadcast: true } });
  if (!split.ok) throw new Error(split.error);

  // 2. Turn every frame into sound. Broadcast it 3 times, each with a new salt:
  //    ggwave never decodes a few (frame, salt) pairs, and late listeners catch the next repeat
  const audio = [0, 1, 2].flatMap(() =>
    split.frames.map((frame) => {
      const out = tx.encode(resaltFrame(frame, Math.floor(Math.random() * 256)));
      if (!out.ok) throw new Error(out.error);
      return out.samples;
    }),
  );

  // 3. Listen: decode frames, check them, reassemble; the CRC-32 decides if the message is exact
  const reassembler = createReassembler();
  let received: Uint8Array | null = null;
  for (const samples of audio) {
    for (const bytes of rx.feed(samples)) {
      const frame = decodeFrame(bytes); // null if its CRC-16 fails
      const result = frame && reassembler.feed(frame);
      if (result?.status === 'complete') received ??= result.payload;
    }
  }

  expect(new TextDecoder().decode(received!)).toBe('Hush. The ghost is listening.');
}, 60_000);
