import type { Strings } from './i18n/en';

export type GhostErrorKind =
  | 'micBlocked'
  | 'soundOff'
  | 'nobodyJoined'
  | 'offlineFirstLoad'
  | 'noWebAudio'
  | 'noWebGL';

export function ghostError(
  t: Strings,
  kind: GhostErrorKind
): { line: string; explanation: string; button: string } {
  switch (kind) {
    case 'micBlocked':
      return t.errorMicBlocked;
    case 'soundOff':
      return t.errorSoundOff;
    case 'nobodyJoined':
      return t.errorNobodyJoined;
    case 'offlineFirstLoad':
      return t.errorOfflineFirstLoad;
    case 'noWebAudio':
      return t.errorNoWebAudio;
    case 'noWebGL':
      return t.errorNoWebGL;
  }
}
