import { describe, expect, it } from 'vitest';
import { hasDeprecationReason } from './deprecation-utils';

describe('hasDeprecationReason', () => {
  it('returns false for missing deprecation reasons', () => {
    expect(hasDeprecationReason(undefined)).toBe(false);
    expect(hasDeprecationReason(null)).toBe(false);
  });

  it('returns true for deprecated fields, including an empty reason', () => {
    expect(hasDeprecationReason('')).toBe(true);
    expect(hasDeprecationReason('Use another field')).toBe(true);
  });
});
