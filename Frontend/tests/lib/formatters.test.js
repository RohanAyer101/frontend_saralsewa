import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatFileSize,
  formatNpr,
  formatTime,
  initials
} from '../../src/lib/formatters.js';

describe('formatters', () => {
  it('formats Nepalese rupee amounts', () => {
    expect(formatNpr(1500)).toBe('NPR 1,500');
    expect(formatNpr(0)).toBe('NPR 0');
    expect(formatNpr(undefined)).toBe('NPR 0');
  });

  it('formats dates in a stable day-month-year format', () => {
    expect(formatDate('2026-12-21')).toBe('21 Dec 2026');
    expect(formatDate('')).toBe('—');
    expect(formatDate('not-a-date')).toBe('—');
  });

  it('formats timestamps and returns a placeholder for invalid input', () => {
    expect(formatDateTime('')).toBe('—');
    expect(formatDateTime('not-a-date')).toBe('—');
    expect(formatDateTime('2026-12-21T06:15:00.000Z')).toMatch(/2026/);
  });

  it('formats 24-hour times as 12-hour times', () => {
    expect(formatTime('09:05')).toBe('9:05 AM');
    expect(formatTime('00:00')).toBe('12:00 AM');
    expect(formatTime('12:30')).toBe('12:30 PM');
    expect(formatTime('23:59')).toBe('11:59 PM');
    expect(formatTime('')).toBe('');
  });

  it('builds initials safely', () => {
    expect(initials('Ram Shrestha')).toBe('RS');
    expect(initials('Aarav')).toBe('A');
    expect(initials('  sita   gurung  ')).toBe('SG');
    expect(initials('')).toBe('U');
  });

  it('formats file sizes', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.00 MB');
    expect(formatFileSize(undefined)).toBe('—');
  });
});
