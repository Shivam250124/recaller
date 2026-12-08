import { describe, expect, it } from 'vitest';
import { formatDueLabel, formatInUserTimezone, getLocalDateString } from './datetime';

describe('datetime helpers', () => {
  it('formats timestamps in the requested IANA timezone', () => {
    const iso = '2026-12-08T18:30:00.000Z';
    expect(formatInUserTimezone(iso, 'Asia/Kolkata', 'yyyy-MM-dd HH:mm')).toBe('2026-12-09 00:00');
    expect(getLocalDateString('Asia/Kolkata', new Date(iso))).toBe('2026-12-09');
  });

  it('formats overdue, due now, and future due labels', () => {
    const now = new Date('2026-12-09T12:00:00.000Z');
    expect(formatDueLabel('2026-12-07T12:00:00.000Z', 'UTC', now)).toBe('2 days overdue');
    expect(formatDueLabel('2026-12-09T10:00:00.000Z', 'UTC', now)).toBe('due now');
    expect(formatDueLabel('2026-12-12T12:00:00.000Z', 'UTC', now)).toContain('next review in');
  });
});
