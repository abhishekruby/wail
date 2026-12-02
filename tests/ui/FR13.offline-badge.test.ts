/**
 * Test: FR13 offline badge logic
 */

import { describe, test, expect } from 'vitest';
import { shouldShowOfflineBadge } from '../../src/ui/offline-badge';

describe('FR13: offline badge logic', () => {
  test('shouldShowOfflineBadge returns true when service worker is controlling', () => {
    expect(shouldShowOfflineBadge(true)).toBe(true);
  });

  test('shouldShowOfflineBadge returns false when service worker is not controlling', () => {
    expect(shouldShowOfflineBadge(false)).toBe(false);
  });
});
