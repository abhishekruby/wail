// Real ggwave modem scream for the video (same engine and settings as the game).
const fs = require('fs');
const factory = require('../node_modules/ggwave/ggwave.js');
(async () => {
  const gg = await factory(); gg.disableLog();
  const p = gg.getDefaultParameters(); p.sampleRateInp = 48000; p.sampleRateOut = 48000;
  const inst = gg.init(p);
  const out = {};
  for (const [name, n] of [['scream', 26], ['chirp', 6]]) {
    const buf = new Int8Array(n); for (let j = 0; j < n; j++) buf[j] = (j * 73 + 11) % 256 - 128;
    const res = gg.encode(inst, buf, gg.ProtocolId.GGWAVE_PROTOCOL_AUDIBLE_NORMAL, 10);
    const f32 = new Float32Array(new Int8Array(res).buffer);
    fs.writeFileSync(`sfx_${name}.f32`, Buffer.from(f32.buffer));
    out[name] = f32.length / 48000;
  }
  console.log(JSON.stringify(out));
})();
