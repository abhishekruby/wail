// Pure logic for the "Hear the Ghost" live demo on the explainer Frames card
// Takes a word ("boo" or "भूत"), turns it into a frame, encodes with ggwave, decodes, and returns all the data

import { splitPayload, resaltFrame, decodeFrame, createReassembler } from '../protocol/index.js';
import type { GgwaveModem } from '../modem/index.js';

export interface DemoFrame {
  label: 'manifest' | 'data';
  salt: string;
  body: string;
  crc16: string;
}

export interface DemoResult {
  samples: Float32Array;
  sampleRate: number;
  frames: DemoFrame[];
  decoded: string | null;
  crc16ok: boolean;
  crc32ok: boolean;
}

/**
 * Turn a word into frames, encode them, decode them, and return the samples, hex, and decoded text.
 * This is the round-trip demo for the explainer. Encodes ALL frames (manifest + data),
 * each resalted, and retries up to 3 times with new salts if the reassembly fails.
 */
export async function runDemo(
  word: string,
  createModem: () => Promise<GgwaveModem>
): Promise<DemoResult> {
  const tx = await createModem();
  const rx = await createModem();
  const message = new TextEncoder().encode(word);
  const sampleRate = (tx as any).config.sampleRate as number;

  // Split into frames (manifest + data)
  const split = splitPayload(message, {
    kind: 0,
    flags: { compressed: false, locked: false, broadcast: true },
  });
  if (!split.ok) throw new Error(split.error);

  let decoded: string | null = null;
  let crc16ok = false;
  let crc32ok = false;
  let allSamples: Float32Array | null = null;
  let frames: DemoFrame[] = [];

  // Try up to 3 times with new salts
  for (let attempt = 0; attempt < 3 && decoded === null; attempt++) {
    // Resalt every frame and encode
    const sampleBuffers: Float32Array[] = [];
    const saltedFrames: Uint8Array[] = [];

    for (const frame of split.frames) {
      const saltedFrame = resaltFrame(frame, Math.floor(Math.random() * 256));
      saltedFrames.push(saltedFrame);

      const encoded = tx.encode(saltedFrame);
      if (!encoded.ok) {
        // Dispose modems before throwing
        tx.dispose();
        rx.dispose();
        throw new Error(encoded.error);
      }
      sampleBuffers.push(encoded.samples);
    }

    // Concatenate all samples into one Float32Array
    const totalLength = sampleBuffers.reduce((sum, buf) => sum + buf.length, 0);
    const concatenated = new Float32Array(totalLength);
    let offset = 0;
    for (const buf of sampleBuffers) {
      concatenated.set(buf, offset);
      offset += buf.length;
    }

    allSamples = concatenated;

    // Format structured frames for display (only on first attempt to avoid repetition)
    if (attempt === 0) {
      frames = saltedFrames.map((frame, i) => formatFrame(frame, i === 0 ? 'manifest' : 'data'));
    }

    // Decode from sound
    const reassembler = createReassembler();
    let allFramesValid = true;

    for (const bytes of rx.feed(concatenated)) {
      const decodedFrame = decodeFrame(bytes);
      if (decodedFrame === null) {
        allFramesValid = false;
      } else {
        const result = reassembler.feed(decodedFrame);
        if (result?.status === 'complete') {
          decoded = new TextDecoder().decode(result.payload);
          crc32ok = true;
        }
      }
    }

    crc16ok = allFramesValid;

    // Reset rx for next attempt
    rx.reset();
  }

  // Dispose modems after demo is complete
  tx.dispose();
  rx.dispose();

  return {
    samples: allSamples!,
    sampleRate,
    frames,
    decoded,
    crc16ok,
    crc32ok,
  };
}

/**
 * Format a frame as structured data for display.
 * Frame layout: salt (1) | whitened[ magic (1) | version+type (1) | message_id (2) | seq (1) | body | crc-16 (2) ]
 */
function formatFrame(frame: Uint8Array, label: 'manifest' | 'data'): DemoFrame {
  // Position 0: salt (not whitened)
  const saltByte = frame[0]!;
  // Last 2 bytes: CRC-16 (whitened)
  const crc16Offset = frame.length - 2;
  const crc16Byte0 = frame[crc16Offset]!;
  const crc16Byte1 = frame[crc16Offset + 1]!;
  // Body: everything between salt and CRC-16 (whitened)
  const bodyBytes = frame.slice(1, crc16Offset);

  return {
    label,
    salt: saltByte.toString(16).padStart(2, '0'),
    body: Array.from(bodyBytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join(' '),
    crc16: `${crc16Byte0.toString(16).padStart(2, '0')} ${crc16Byte1.toString(16).padStart(2, '0')}`,
  };
}
