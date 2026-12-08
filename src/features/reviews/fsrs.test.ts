import { describe, expect, it } from 'vitest';
import { DefaultScheduler, Rating } from 'ts-fsrs';

describe('ts-fsrs v6 smoke test', () => {
  it('creates a card and schedules all four ratings via async DefaultScheduler', async () => {
    const scheduler = await DefaultScheduler({ desiredRetention: 0.9 });
    const now = new Date('2026-12-08T12:00:00.000Z');
    const card = scheduler.newCard({ now });

    for (const grade of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy]) {
      const result = scheduler.review({ card, grade, now });
      expect(result.card).toBeDefined();
      expect(result.revlog).toBeDefined();
      expect(result.card.dueAt.getTime()).toBeGreaterThanOrEqual(now.getTime());
    }
  });
});
