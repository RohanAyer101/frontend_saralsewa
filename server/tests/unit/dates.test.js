import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToDateString,
  formatKathmanduDateTime,
  isFutureSchedule,
  kathmanduNow
} from '../../src/utils/dates.js';

describe('Nepal time helpers', () => {
  it('returns a YYYY-MM-DD date and HH:mm time for Kathmandu', () => {
    const now = kathmanduNow();
    assert.match(now.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(now.time, /^\d{2}:\d{2}$/);
  });

  it('adds days across month and year boundaries', () => {
    assert.equal(addDaysToDateString('2026-12-21', 1), '2026-12-22');
    assert.equal(addDaysToDateString('2026-12-31', 1), '2027-01-01');
    assert.equal(addDaysToDateString('2026-03-01', -1), '2026-02-28');
    assert.equal(addDaysToDateString('2026-12-21', 90).length, 10);
  });

  it('accepts future dates and rejects past dates', () => {
    const now = kathmanduNow();
    const tomorrow = addDaysToDateString(now.date, 1);
    const yesterday = addDaysToDateString(now.date, -1);
    assert.equal(isFutureSchedule(tomorrow, '00:00'), true);
    assert.equal(isFutureSchedule(yesterday, '23:59'), false);
  });

  it('compares same-day times against the current Kathmandu time', () => {
    const now = kathmanduNow();
    const [hour, minute] = now.time.split(':').map(Number);
    const totalMinutes = hour * 60 + minute;
    const fmt = (mins) => {
      const h = Math.floor(mins / 60) % 24;
      const m = mins % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    };
    if (totalMinutes < 23 * 60 + 58) {
      assert.equal(isFutureSchedule(now.date, fmt(totalMinutes + 2)), true);
    }
    if (totalMinutes > 1) {
      assert.equal(isFutureSchedule(now.date, fmt(totalMinutes - 2)), false);
    }
  });

  it('formats timestamps for Kathmandu', () => {
    const formatted = formatKathmanduDateTime('2026-12-21T06:15:00.000Z');
    assert.match(formatted, /2026/);
  });
});
