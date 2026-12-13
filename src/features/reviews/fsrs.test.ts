import { describe, expect, it } from 'vitest';
import { DefaultScheduler, Rating, type Card } from 'ts-fsrs';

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

  it('hydrates JSONB round-tripped card dates before scheduling a repeat review', async () => {
    const scheduler = await DefaultScheduler({ desiredRetention: 0.9 });
    const firstNow = new Date('2026-12-10T12:00:00.000Z');
    const first = scheduler.review({
      card: scheduler.newCard({ now: firstNow }),
      grade: Rating.Good,
      now: firstNow,
    });

    // Simulate Postgres JSONB serialization/deserialization
    const raw = JSON.parse(JSON.stringify(first.card)) as Record<string, unknown>;
    expect(typeof raw.dueAt).toBe('string');
    expect(typeof raw.lastReviewAt).toBe('string');

    const hydrated = {
      ...raw,
      dueAt: new Date(String(raw.dueAt)),
      lastReviewAt: raw.lastReviewAt ? new Date(String(raw.lastReviewAt)) : null,
    } as unknown as Card;

    const secondNow = new Date('2026-12-13T18:00:00.000Z');
    const second = scheduler.review({ card: hydrated, grade: Rating.Good, now: secondNow });
    expect(second.card.dueAt.getTime()).toBeGreaterThan(secondNow.getTime());
    expect(second.card.reps).toBeGreaterThanOrEqual(2);
  });
});
