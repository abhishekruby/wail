/**
 * Public API barrel export for the crypto layer.
 */

export { lock } from './lock.js';
export { unlock } from './unlock.js';
export { normalisePassphrase } from './passphrase.js';

export {
  createKeyPair,
  exportPublicKey,
  importPublicKey,
  fingerprint,
  deriveSharedKey,
  seal,
  open,
  ivFor
} from './keyx.js';

export type {
  LockOptions,
  UnlockOptions,
  LockResult,
  UnlockResult,
  RngSource,
  ImportResult,
  OpenResult
} from './types.js';
