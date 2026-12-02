/**
 * HUSH multiplayer: ECDH P-256 key exchange and per-player AES-GCM boxes.
 * Pure Web Crypto, runnable in Node 22.
 */

import type { ImportResult, OpenResult } from './types.js';

/**
 * Generate a new ECDH P-256 key pair.
 * The private key is non-extractable; the public key is extractable.
 * Used once per game; never persisted.
 */
export async function createKeyPair(): Promise<CryptoKeyPair> {
  return globalThis.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true, // extractable (applies to public key)
    ['deriveKey', 'deriveBits']
  );
}

/**
 * Export the public key in raw format (65 bytes: 0x04 || x || y).
 */
export async function exportPublicKey(pair: CryptoKeyPair): Promise<Uint8Array> {
  const exported = await globalThis.crypto.subtle.exportKey('raw', pair.publicKey);
  return new Uint8Array(exported);
}

/**
 * Import a raw P-256 public key (65 bytes: 0x04 || x || y).
 * Returns { ok: false, error: 'bad-public-key' } if the bytes are not a valid P-256 point.
 * Never throws.
 */
export async function importPublicKey(bytes: Uint8Array): Promise<ImportResult> {
  if (bytes.length !== 65 || bytes[0] !== 0x04) {
    return { ok: false, error: 'bad-public-key' };
  }
  try {
    const publicKey = await globalThis.crypto.subtle.importKey(
      'raw',
      new Uint8Array(bytes),
      { name: 'ECDH', namedCurve: 'P-256' },
      true, // extractable
      []
    );
    return { ok: true, publicKey };
  } catch {
    return { ok: false, error: 'bad-public-key' };
  }
}

/**
 * Compute a 4-byte fingerprint of a raw public key (first 4 bytes of SHA-256).
 * Used to identify per-player boxes in broadcasts without sending 65 bytes per player.
 */
export async function fingerprint(publicKeyBytes: Uint8Array): Promise<Uint8Array> {
  const hash = await globalThis.crypto.subtle.digest('SHA-256', new Uint8Array(publicKeyBytes));
  return new Uint8Array(hash).slice(0, 4);
}

/**
 * Derive a shared AES-GCM key from ECDH + HKDF-SHA-256.
 * - Performs ECDH between myPrivate and theirPublic.
 * - Passes the shared secret to HKDF with salt=gameId and info="hush".
 * - Returns a non-extractable AES-GCM-256 key.
 *
 * The Ghost and each player derive the same key:
 * deriveSharedKey(ghostPrivate, playerPublic, gameId) ==
 * deriveSharedKey(playerPrivate, ghostPublic, gameId)
 */
export async function deriveSharedKey(
  myPrivate: CryptoKey,
  theirPublic: CryptoKey,
  gameId: Uint8Array
): Promise<CryptoKey> {
  // ECDH: derive 256 bits (shared secret)
  const sharedSecret = await globalThis.crypto.subtle.deriveBits(
    { name: 'ECDH', public: theirPublic },
    myPrivate,
    256
  );

  // HKDF: salt = gameId, info = "hush", output = 256-bit AES-GCM key
  const hkdfKey = await globalThis.crypto.subtle.importKey(
    'raw',
    new Uint8Array(sharedSecret),
    'HKDF',
    false,
    ['deriveKey']
  );

  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new Uint8Array(gameId),
      info: new TextEncoder().encode('hush')
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false, // non-extractable
    ['encrypt', 'decrypt']
  );
}

/**
 * Seal (encrypt) plaintext with AES-GCM using the given key and IV.
 * Returns ciphertext with the 16-byte tag appended.
 */
export async function seal(
  key: CryptoKey,
  iv: Uint8Array,
  plaintext: Uint8Array
): Promise<Uint8Array> {
  const ciphertext = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: new Uint8Array(iv) },
    key,
    new Uint8Array(plaintext)
  );
  return new Uint8Array(ciphertext);
}

/**
 * Open (decrypt) a sealed box with AES-GCM.
 * Returns { ok: true, plaintext } on success.
 * Returns { ok: false, error: 'wrong-key' } on failure (wrong key, wrong IV, tampered data).
 * Never throws.
 */
export async function open(
  key: CryptoKey,
  iv: Uint8Array,
  sealed: Uint8Array
): Promise<OpenResult> {
  try {
    const plaintext = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(iv) },
      key,
      new Uint8Array(sealed)
    );
    return { ok: true, plaintext: new Uint8Array(plaintext) };
  } catch {
    return { ok: false, error: 'wrong-key' };
  }
}

/**
 * Derive a deterministic 12-byte IV from (messageType, round, candle).
 * - messageType: "roles", "clue", "reveal", "end"
 * - round: 1-based round number
 * - candle: 0-based player index
 *
 * Returns the first 12 bytes of SHA-256(messageType || round || candle).
 * Within one game (one gameId), each triple occurs at most once per player,
 * so the IV is never reused under one key.
 */
export async function ivFor(
  messageType: string,
  round: number,
  candle: number
): Promise<Uint8Array> {
  const typeBytes = new TextEncoder().encode(messageType);
  const buffer = new Uint8Array(typeBytes.length + 8);
  buffer.set(typeBytes, 0);

  const view = new DataView(buffer.buffer);
  view.setUint32(typeBytes.length, round, true); // little-endian
  view.setUint32(typeBytes.length + 4, candle, true);

  const hash = await globalThis.crypto.subtle.digest('SHA-256', new Uint8Array(buffer));
  return new Uint8Array(hash).slice(0, 12);
}
