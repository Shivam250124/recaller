import { describe, expect, it } from 'vitest';
import { computeYearlyActivity } from './yearlyActivity';

describe('computeYearlyActivity', () => {
  it('maps 365 days in user timezone and deduplicates same question on same day', () => {
    const now = new Date('2026-12-16T12:00:00.000Z');
    const rows = [
      { reviewed_at: '2026-12-16T10:00:00.000Z', question_id: 'q1' },
      { reviewed_at: '2026-12-16T11:00:00.000Z', question_id: 'q1' }, // duplicate same day
      { reviewed_at: '2026-12-16T11:30:00.000Z', question_id: 'q2' },
      { reviewed_at: '2026-12-15T10:00:00.000Z', question_id: 'q3' },
    ];

    const res = computeYearlyActivity(rows, 'UTC', now);
    expect(res.days).toHaveLength(365);
    expect(res.totalActiveDays).toBe(2);
    expect(res.longestStreakInYear).toBe(2);

    const dec16 = res.days.find((d) => d.date === '2026-12-16');
    const dec15 = res.days.find((d) => d.date === '2026-12-15');
    const dec10 = res.days.find((d) => d.date === '2026-12-10');
    expect(dec16?.count).toBe(2);
    expect(dec15?.count).toBe(1);
    expect(dec10?.count).toBe(0);
  });

  it('respects IANA timezone day boundaries', () => {
    const now = new Date('2026-12-16T18:30:00.000Z'); // 2026-12-17 00:00 in Asia/Kolkata
    const rows = [{ reviewed_at: '2026-12-16T18:30:00.000Z', question_id: 'q1' }];
    const res = computeYearlyActivity(rows, 'Asia/Kolkata', now);
    const dec17 = res.days.find((d) => d.date === '2026-12-17');
    expect(dec17?.count).toBe(1);
  });
});
