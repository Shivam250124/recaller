import { describe, expect, it } from 'vitest';
import { computeEffectiveQueue } from './queueLogic';
import type { DailyQueuePayload } from '@/types/domain';

const makeQueue = (dueN: number, newN: number): DailyQueuePayload => ({
  localDate: '2026-12-09',
  timezone: 'UTC',
  workloadMode: 'standard',
  maxNewPerDay: 5,
  maxReviewsPerDay: 20,
  dueCount: dueN,
  overdueCount: 0,
  dueItems: Array.from({ length: dueN }, (_, i) => ({
    progressId: `p-${i}`,
    questionId: `q-${i}`,
    title: `Due ${i}`,
    canonicalUrl: null,
    externalId: null,
    slug: null,
    dueAt: '2026-12-09T00:00:00Z',
    firstSolvedAt: '2026-12-01T00:00:00Z',
    reps: 1,
    lapses: 0,
    cardState: 'Review',
    stateVersion: 1,
    isOverdue: false,
    roadmaps: [],
  })),
  newItems: Array.from({ length: newN }, (_, i) => ({
    questionId: `nq-${i}`,
    title: `New ${i}`,
    canonicalUrl: null,
    externalId: null,
    slug: null,
    roadmaps: [],
  })),
  completedToday: [],
});

describe('computeEffectiveQueue', () => {
  it('caps standard mode to maxReviewsPerDay and maxNewPerDay while showAllDue reveals all', () => {
    const q = makeQueue(30, 10);
    const std = computeEffectiveQueue(q, null, false);
    expect(std.visibleDue).toHaveLength(20);
    expect(std.visibleNew).toHaveLength(5);

    const all = computeEffectiveQueue(q, null, true);
    expect(all.visibleDue).toHaveLength(30);
  });

  it('halves caps in light mode', () => {
    const q = makeQueue(30, 10);
    const light = computeEffectiveQueue(q, 'light', false);
    expect(light.visibleDue).toHaveLength(10);
    expect(light.visibleNew).toHaveLength(2);
  });

  it('uses min(5, due_count) in bare_minimum, or 1 new question when due=0', () => {
    const withDue = makeQueue(12, 5);
    const bm1 = computeEffectiveQueue(withDue, 'bare_minimum', false);
    expect(bm1.visibleDue).toHaveLength(5);
    expect(bm1.visibleNew).toHaveLength(0);

    const noDue = makeQueue(0, 5);
    const bm2 = computeEffectiveQueue(noDue, 'bare_minimum', false);
    expect(bm2.visibleDue).toHaveLength(0);
    expect(bm2.visibleNew).toHaveLength(1);
    expect(bm2.bareMinimumNew?.questionId).toBe('nq-0');
  });
});
