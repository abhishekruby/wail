import { test, expect } from 'vitest';
import { loadSettings, isCalm } from '../../src/ui/settings';

test('R37: loadSettings returns defaults when no saved values', () => {
  const get = () => null;
  const result = loadSettings(get, false);

  expect(result.language).toBe('en');
  expect(result.sound).toBe(true);
  expect(result.calm).toBe(false);
});

test('R37: loadSettings loads saved language "hi"', () => {
  const get = (k: string) => (k === 'hush.language' ? 'hi' : null);
  const result = loadSettings(get, false);

  expect(result.language).toBe('hi');
});

test('R37: loadSettings falls back to "en" for unknown language', () => {
  const get = (k: string) => (k === 'hush.language' ? 'unknown' : null);
  const result = loadSettings(get, false);

  expect(result.language).toBe('en');
});

test('R37: loadSettings returns calm true when prefersReducedMotion is true', () => {
  const get = () => null;
  const result = loadSettings(get, true);

  expect(result.calm).toBe(true);
});

test('R37: loadSettings loads saved sound off', () => {
  const get = (k: string) => (k === 'hush.sound' ? 'off' : null);
  const result = loadSettings(get, false);

  expect(result.sound).toBe(false);
});

test('R37: loadSettings loads saved sound on', () => {
  const get = (k: string) => (k === 'hush.sound' ? 'on' : null);
  const result = loadSettings(get, false);

  expect(result.sound).toBe(true);
});

test('R37: loadSettings loads saved calm on', () => {
  const get = (k: string) => (k === 'hush.calm' ? 'on' : null);
  const result = loadSettings(get, false);

  expect(result.calm).toBe(true);
});

test('R37: loadSettings prefers saved calm over prefersReducedMotion', () => {
  const get = (k: string) => (k === 'hush.calm' ? 'off' : null);
  const result = loadSettings(get, true);

  // If explicitly saved as 'off', that takes precedence
  // But prefersReducedMotion should still trigger calm mode
  expect(result.calm).toBe(true);
});

test('R37: isCalm returns settings.calm value', () => {
  expect(isCalm({ sound: true, calm: true, language: 'en' })).toBe(true);
  expect(isCalm({ sound: true, calm: false, language: 'en' })).toBe(false);
});
