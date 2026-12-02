import { test, expect } from 'vitest';
import { ghostError, type GhostErrorKind } from '../../src/ui/ghost-errors';
import { en } from '../../src/ui/i18n/en';
import { hi } from '../../src/ui/i18n/hi';

const kinds: GhostErrorKind[] = [
  'micBlocked',
  'soundOff',
  'nobodyJoined',
  'offlineFirstLoad',
  'noWebAudio',
  'noWebGL',
];

test.each([
  { lang: 'en', t: en },
  { lang: 'hi', t: hi },
])('R33: ghostError returns non-empty objects for all kinds in $lang', ({ t }) => {
  for (const kind of kinds) {
    const result = ghostError(t, kind);

    expect(result.line.length).toBeGreaterThan(0);
    expect(result.explanation.length).toBeGreaterThan(0);
    expect(result.button.length).toBeGreaterThan(0);
  }
});

test('R33: ghostError returns correct object for micBlocked in English', () => {
  const result = ghostError(en, 'micBlocked');
  expect(result).toEqual(en.errorMicBlocked);
});

test('R33: ghostError returns correct object for soundOff in Hindi', () => {
  const result = ghostError(hi, 'soundOff');
  expect(result).toEqual(hi.errorSoundOff);
});

test('R33: ghostError returns correct object for nobodyJoined', () => {
  const enResult = ghostError(en, 'nobodyJoined');
  const hiResult = ghostError(hi, 'nobodyJoined');

  expect(enResult).toEqual(en.errorNobodyJoined);
  expect(hiResult).toEqual(hi.errorNobodyJoined);
});
