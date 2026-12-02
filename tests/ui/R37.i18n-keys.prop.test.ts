import { test } from 'vitest';
import * as fc from 'fast-check';
import { en } from '../../src/ui/i18n/en';
import { hi } from '../../src/ui/i18n/hi';

test('R37: i18n key parity between en and hi', () => {
  fc.assert(
    fc.property(fc.constant(null), () => {
      // Check that every key in en exists in hi with matching structure
      checkKeyParity(en, hi, 'root');

      // Check that every key in hi exists in en (bidirectional)
      checkKeyParity(hi, en, 'root');

      // Check that all string fields are non-empty in both
      checkNonEmpty(en, 'en');
      checkNonEmpty(hi, 'hi');

      // Check that arrays have equal lengths
      if (en.howToPlaySlides.length !== hi.howToPlaySlides.length) {
        throw new Error(
          `howToPlaySlides length mismatch: en=${en.howToPlaySlides.length}, hi=${hi.howToPlaySlides.length}`
        );
      }
      if (en.explainerCards.length !== hi.explainerCards.length) {
        throw new Error(
          `explainerCards length mismatch: en=${en.explainerCards.length}, hi=${hi.explainerCards.length}`
        );
      }

      return true;
    }),
    { numRuns: 1 }
  );
});

function checkKeyParity(a: unknown, b: unknown, path: string): void {
  if (typeof a !== 'object' || a === null) return;
  if (typeof b !== 'object' || b === null) {
    throw new Error(`Type mismatch at ${path}: a is object, b is not`);
  }

  const aObj = a as Record<string, unknown>;
  const bObj = b as Record<string, unknown>;

  for (const key of Object.keys(aObj)) {
    const keyPath = path === 'root' ? key : `${path}.${key}`;

    if (!(key in bObj)) {
      throw new Error(`Missing key in target: ${keyPath}`);
    }

    const aVal = aObj[key];
    const bVal = bObj[key];

    if (typeof aVal !== typeof bVal) {
      throw new Error(`Type mismatch at ${keyPath}: ${typeof aVal} vs ${typeof bVal}`);
    }

    if (Array.isArray(aVal)) {
      if (!Array.isArray(bVal)) {
        throw new Error(`Type mismatch at ${keyPath}: array vs non-array`);
      }
      if (aVal.length !== bVal.length) {
        throw new Error(`Array length mismatch at ${keyPath}: ${aVal.length} vs ${bVal.length}`);
      }
      for (let i = 0; i < aVal.length; i++) {
        checkKeyParity(aVal[i], bVal[i], `${keyPath}[${i}]`);
      }
    } else if (typeof aVal === 'object' && aVal !== null) {
      checkKeyParity(aVal, bVal, keyPath);
    }
  }
}

function checkNonEmpty(obj: unknown, lang: string, path = 'root'): void {
  if (typeof obj !== 'object' || obj === null) return;

  const o = obj as Record<string, unknown>;

  for (const key of Object.keys(o)) {
    const val = o[key];
    const keyPath = path === 'root' ? key : `${path}.${key}`;

    if (typeof val === 'string') {
      if (val.length === 0) {
        throw new Error(`Empty string at ${lang}.${keyPath}`);
      }
    } else if (Array.isArray(val)) {
      for (let i = 0; i < val.length; i++) {
        checkNonEmpty(val[i], lang, `${keyPath}[${i}]`);
      }
    } else if (typeof val === 'object' && val !== null) {
      checkNonEmpty(val, lang, keyPath);
    }
  }
}
