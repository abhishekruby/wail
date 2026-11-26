// Spike: checks the two unknowns of the Séance design on real phones (not product code).
// 1. Web Crypto ECDH P-256 + HKDF + AES-GCM works in this browser.
// 2. A join chirp (one FAST frame carrying a 65-byte public key) reaches the host's mic.
import { buildFrame, decodeFrame } from '../src/protocol/index';
import { GgwaveModem } from '../src/modem/ggwave-modem';
import { getAudioContext, resumeAudio } from '../src/audio/audio-context';
import workletUrl from '../src/audio/mic-worklet.ts?worker&url';
import { playSamples } from '../src/audio/playback';

const subtle = globalThis.crypto.subtle;

// Test-only mic path: like src/audio/mic-capture.ts, plus an auto-gain switch and a software boost,
// to find out why the laptop hears phones only at arm's length.
type MicCapture = { stop(): void };
async function startTestMic(ctx: AudioContext, agc: boolean, boost: number, onBlock: (s: Float32Array) => void): Promise<MicCapture> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: agc, channelCount: 1 },
  });
  const src = ctx.createMediaStreamSource(stream);
  const gain = ctx.createGain();
  gain.gain.value = boost;
  await ctx.audioWorklet.addModule(workletUrl);
  const node = new AudioWorkletNode(ctx, 'wail-mic');
  src.connect(gain).connect(node);
  node.port.onmessage = (e: MessageEvent<Float32Array>) => onBlock(e.data);
  return {
    stop() {
      node.disconnect();
      gain.disconnect();
      src.disconnect();
      for (const t of stream.getAudioTracks()) t.stop();
    },
  };
}
const JOIN = 1; // game message type "join" (docs/planning/06-architecture.md)
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const log = (s: string) => ($('log').textContent = `${new Date().toLocaleTimeString()}  ${s}\n` + $('log').textContent);
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

const newPair = () => subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']) as Promise<CryptoKeyPair>;
const rawPublic = async (p: CryptoKeyPair) => new Uint8Array(await subtle.exportKey('raw', p.publicKey));
const importPublic = (raw: Uint8Array<ArrayBuffer>) => subtle.importKey('raw', raw, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
const fingerprint = async (raw: Uint8Array<ArrayBuffer>) => new Uint8Array(await subtle.digest('SHA-256', raw)).slice(0, 4);

async function sharedKey(mine: CryptoKeyPair, theirs: CryptoKey, gameId: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const bits = await subtle.deriveBits({ name: 'ECDH', public: theirs }, mine.privateKey, 256);
  const hk = await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: gameId, info: new TextEncoder().encode('wail-seance') },
    hk,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

$('test-ecdh').onclick = async () => {
  const out = $('ecdh');
  try {
    const t0 = performance.now();
    const host = await newPair();
    const player = await newPair();
    const other = await newPair();
    const hostRaw = await rawPublic(host);
    const playerRaw = await rawPublic(player);
    const gameId = crypto.getRandomValues(new Uint8Array(2));
    const kHost = await sharedKey(host, await importPublic(playerRaw), gameId);
    const kPlayer = await sharedKey(player, await importPublic(hostRaw), gameId);
    const kOther = await sharedKey(other, await importPublic(hostRaw), gameId);
    const iv = new Uint8Array(12);
    const sealed = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, kHost, new Uint8Array([1, 3])));
    const opened = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv }, kPlayer, sealed));
    let otherOpened = true;
    try {
      await subtle.decrypt({ name: 'AES-GCM', iv }, kOther, sealed);
    } catch {
      otherOpened = false;
    }
    const ms = Math.round(performance.now() - t0);
    const pass = hostRaw.length === 65 && sealed.length === 18 && opened[0] === 1 && opened[1] === 3 && !otherOpened;
    out.textContent = `${pass ? 'PASS' : 'FAIL'}: public key ${hostRaw.length} B, sealed role ${sealed.length} B, own key opens it: ${opened[0] === 1 && opened[1] === 3}, other phone's key opens it: ${otherOpened}, ${ms} ms`;
  } catch (e) {
    out.textContent = `FAIL: ${(e as Error).name} ${(e as Error).message}`;
  }
};

const modemFor = (ctx: AudioContext) =>
  GgwaveModem.create({ sampleRate: ctx.sampleRate, speed: 'fast', volume: Number($<HTMLSelectElement>('vol').value) });

let mic: MicCapture | null = null;
const heard = new Map<string, number>(); // fingerprint -> candle number

$('summon').onclick = async () => {
  if (mic) {
    mic.stop();
    mic = null;
    $('summon').textContent = 'Summon (laptop)';
    log('stopped listening');
    return;
  }
  await resumeAudio();
  const ctx = getAudioContext();
  const modem = await modemFor(ctx);
  heard.clear();
  $('candles').textContent = 'Candles lit: 0';
  const agc = $<HTMLInputElement>('agc').checked;
  const boost = Number($<HTMLSelectElement>('boost').value);
  let peak = 0;
  const meter = setInterval(() => {
    const db = peak > 0 ? Math.round(20 * Math.log10(peak)) : -99;
    $('level').textContent = `mic peak ${db} dBFS ${'█'.repeat(Math.max(0, Math.min(30, Math.round((db + 60) / 2))))}${peak >= 1 ? '  CLIPPING' : ''}`;
    peak = 0;
  }, 300);
  try {
    mic = await startTestMic(ctx, agc, boost, (samples) => {
      for (const v of samples) peak = Math.max(peak, Math.abs(v));
      for (const raw of modem.feed(samples)) {
        const frame = decodeFrame(raw);
        if (!frame) {
          log(`chirp rejected by CRC-16 (${raw.length} B)`);
          continue;
        }
        const key = frame.body.slice(1, 66);
        if (frame.body[0] !== JOIN || key.length !== 65) {
          log(`not a join frame (type ${frame.body[0]}, ${frame.body.length} B)`);
          continue;
        }
        void (async () => {
          try {
            await importPublic(key);
          } catch {
            log('join frame with an invalid public key');
            return;
          }
          const fp = hex(await fingerprint(key));
          if (heard.has(fp)) {
            log(`repeat join from ${fp}, ignored`);
            return;
          }
          heard.set(fp, heard.size + 1);
          $('candles').textContent = `Candles lit: ${heard.size}\n` + [...heard].map(([f, n]) => `Candle ${n} · ${f}`).join('\n');
          log(`JOIN heard: candle ${heard.size}, key ${fp}`);
        })();
      }
    });
  } catch (e) {
    clearInterval(meter);
    log(`mic error: ${(e as Error).name} ${(e as Error).message}`);
    return;
  }
  const stopMic = mic.stop;
  mic.stop = () => {
    clearInterval(meter);
    stopMic();
  };
  $('summon').textContent = 'Stop';
  log(`summoning: listening at ${ctx.sampleRate} Hz, auto gain ${agc ? 'on' : 'off'}, boost ×${boost}`);
};

$('answer').onclick = async () => {
  await resumeAudio();
  const ctx = getAudioContext();
  const modem = await modemFor(ctx);
  const raw = await rawPublic(await newPair());
  const body = new Uint8Array(66);
  body[0] = JOIN;
  body.set(raw, 1);
  const messageId = crypto.getRandomValues(new Uint16Array(1))[0]!;
  const built = buildFrame({ type: 1, messageId, seq: 1, body });
  if (!built.ok) {
    log(`build failed: ${built.error}`);
    return;
  }
  const enc = modem.encode(built.frame);
  if (!enc.ok) {
    log(`encode failed: ${enc.error}`);
    return;
  }
  log(`answering: ${built.frame.length} B frame, key ${hex(await fingerprint(raw))}, ${(enc.samples.length / ctx.sampleRate).toFixed(1)} s of sound`);
  await playSamples(ctx, enc.samples);
  log('answer sent');
};
