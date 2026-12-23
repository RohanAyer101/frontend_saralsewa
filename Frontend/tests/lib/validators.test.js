import { describe, expect, it } from 'vitest';
import { isValidNepaliPhone } from '../../src/lib/validators.js';

describe('isValidNepaliPhone', () => {
  it('accepts valid 10-digit Nepali mobile numbers with optional country prefix', () => {
    expect(isValidNepaliPhone('9812345678')).toBe(true);
    expect(isValidNepaliPhone(' 9846001122 ')).toBe(true);
    expect(isValidNepaliPhone('+9779812345678')).toBe(true);
    expect(isValidNepaliPhone('977-9812345678')).toBe(true);
    expect(isValidNepaliPhone('+977 9812345678')).toBe(true);
  });

  it('rejects malformed numbers', () => {
    expect(isValidNepaliPhone('')).toBe(false);
    expect(isValidNepaliPhone('981234567')).toBe(false);
    expect(isValidNepaliPhone('98123456789')).toBe(false);
    expect(isValidNepaliPhone('8812345678')).toBe(false);
    expect(isValidNepaliPhone('+1 9812345678')).toBe(false);
    expect(isValidNepaliPhone('phone')).toBe(false);
    expect(isValidNepaliPhone(null)).toBe(false);
  });
});
