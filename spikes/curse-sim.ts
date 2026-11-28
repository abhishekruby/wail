// Spike: can one phone's noise ("the Curse") stop other phones decoding the Ghost?
// Run: node --experimental-strip-types spikes/curse-sim.ts
// Counts only exact decodes of the Ghost's frame. Mixes a 64 B NORMAL frame with a jam signal at a jam-to-signal ratio (JSR) and counts decodes.
import factory from 'ggwave';

const gg = await factory();
gg.disableLog();
const p = gg.getDefaultParameters();
p.sampleRateInp = 48000;
p.sampleRateOut = 48000;
const inst = gg.init(p);
const NORMAL = gg.ProtocolId.GGWAVE_PROTOCOL_AUDIBLE_NORMAL;

const rms = (a: Float32Array) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
// ggwave hands out float32 PCM as raw bytes (Int8Array view), and takes it back the same way
const toF = (w: Int8Array) => new Float32Array(w.slice().buffer);

function decodes(mix: Float32Array, want: Uint8Array): boolean {
  const i8 = new Int8Array(Float32Array.from(mix, (v) => Math.max(-1, Math.min(1, v))).buffer);
  let ok = false;
  for (let i = 0; i < i8.length; i += 4096) {
    const r = gg.decode(inst, i8.subarray(i, i + 4096));
    if (r && r.length && r.length === want.length && r.every((v: number, j: number) => (v & 0xff) === want[j])) ok = true;
  }
  return ok;
}

const jams: Record<string, (n: number) => Float32Array> = {
  'white noise': (n) => Float32Array.from({ length: n }, () => Math.random() * 2 - 1),
  // another ggwave burst: in-band and sounds like a second ghost
  'ghost babble': (n) => {
    const out = new Float32Array(n);
    let o = 0;
    while (o < n) {
      const w = toF(new Int8Array(gg.encode(inst, crypto.getRandomValues(new Uint8Array(32)), NORMAL, 50)));
      out.set(w.subarray(0, Math.min(w.length, n - o)), o);
      o += w.length;
    }
    return out;
  },
};

const TRIES = 10;
console.log(`64 B frame, NORMAL, ${TRIES} tries per cell. JSR = jam power / Ghost power at the victim phone.`);
for (const [name, make] of Object.entries(jams)) {
  const row: string[] = [];
  for (const jsrDb of [-Infinity, -10, 0, 5, 10, 15]) {
    let ok = 0;
    for (let t = 0; t < TRIES; t++) {
      const msg = crypto.getRandomValues(new Uint8Array(64));
      const sig = toF(new Int8Array(gg.encode(inst, msg, NORMAL, 10)));
      const jam = make(sig.length);
      const k = (rms(sig) / rms(jam)) * 10 ** (jsrDb / 20);
      if (decodes(sig.map((v, i) => v + jam[i]! * k), msg)) ok++;
    }
    row.push(`${jsrDb} dB: ${ok}/${TRIES}`);
  }
  console.log(`${name.padEnd(13)} ${row.join(' · ')}`);
}
