// Spike: checks the two unknowns of the Séance design on real phones (not product code).
// 1. Web Crypto ECDH P-256 + HKDF + AES-GCM works in this browser.
// 2. A join chirp (one FAST frame carrying a 65-byte public key) reaches the host's mic.
import { buildFrame, decodeFrame } from '../src/protocol/index';
import { GgwaveModem } from '../src/modem/ggwave-modem';
import { getAudioContext, resumeAudio } from '../src/audio/audio-context';
import { startMic, type MicCapture } from '../src/audio/mic-capture';
import { playSamples } from '../src/audio/playback';

const subtle = globalThis.crypto.subtle;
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
  try {
    mic = await startMic(ctx, (samples) => {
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
    log(`mic error: ${(e as { code?: string }).code ?? 'unknown'} ${(e as Error).message}`);
    return;
  }
  $('summon').textContent = 'Stop';
  log(`summoning: listening at ${ctx.sampleRate} Hz`);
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
