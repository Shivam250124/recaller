import { describe, expect, it } from 'vitest';
import { computeEffectiveQueue } from './queueLogic';
import type { DailyQueuePayload } from '@/types/domain';

const makeQueue = (
  dueN: number,
  newN: number,
  options?: { newDoneToday?: number; reviewsDoneToday?: number },
): DailyQueuePayload => ({
  localDate: '2026-12-09',
  timezone: 'UTC',
  workloadMode: 'standard',
  maxNewPerDay: 5,
  maxReviewsPerDay: 20,
  dueCount: dueN,
  overdueCount: 0,
  newDoneToday: options?.newDoneToday ?? 0,
  reviewsDoneToday: options?.reviewsDoneToday ?? 0,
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

  it('counts down and clears new and review queues as items are completed today', () => {
    const partial = makeQueue(10, 20, { newDoneToday: 3, reviewsDoneToday: 5 });
    const res1 = computeEffectiveQueue(partial, null, false);
    expect(res1.visibleNew).toHaveLength(2);
    expect(res1.visibleDue).toHaveLength(10);

    const done = makeQueue(30, 20, { newDoneToday: 5, reviewsDoneToday: 20 });
    const res2 = computeEffectiveQueue(done, null, false);
    expect(res2.visibleNew).toHaveLength(0);
    expect(res2.visibleDue).toHaveLength(0);
  });

  it('halves caps in light mode', () => {
    const q = makeQueue(30, 10);
    const light = computeEffectiveQueue(q, 'light', false);
    expect(light.visibleDue).toHaveLength(10);
    expect(light.visibleNew).toHaveLength(2);
  });

  describe('Bare Minimum (2 revisions + 1 new, 3 slots total)', () => {
    it('selects 2 revisions + 1 new when >=2 due reviews and new questions exist', () => {
      const q = makeQueue(5, 10);
      const bm = computeEffectiveQueue(q, 'bare_minimum', false);
      expect(bm.bareMinimumDue).toHaveLength(2);
      expect(bm.bareMinimumNewItems).toHaveLength(1);
      expect(bm.bareMinimumTotal).toBe(3);
      expect(bm.bareMinimumCompleted).toBe(0);
      expect(bm.bareMinimumNewUnavailable).toBe(false);
    });

    it('selects 1 revision + 2 new when 1 due review and new questions exist', () => {
      const q = makeQueue(1, 10);
      const bm = computeEffectiveQueue(q, 'bare_minimum', false);
      expect(bm.bareMinimumDue).toHaveLength(1);
      expect(bm.bareMinimumNewItems).toHaveLength(2);
      expect(bm.bareMinimumTotal).toBe(3);
    });

    it('selects 3 new when 0 due reviews and >=3 new questions exist', () => {
      const q = makeQueue(0, 10);
      const bm = computeEffectiveQueue(q, 'bare_minimum', false);
      expect(bm.bareMinimumDue).toHaveLength(0);
      expect(bm.bareMinimumNewItems).toHaveLength(3);
      expect(bm.bareMinimumTotal).toBe(3);
    });

    it('handles no new questions available by showing up to 2 revisions with unavailable flag', () => {
      const q2 = makeQueue(4, 0);
      const bm2 = computeEffectiveQueue(q2, 'bare_minimum', false);
      expect(bm2.bareMinimumDue).toHaveLength(2);
      expect(bm2.bareMinimumNewItems).toHaveLength(0);
      expect(bm2.bareMinimumTotal).toBe(2);
      expect(bm2.bareMinimumNewUnavailable).toBe(true);

      const q1 = makeQueue(1, 0);
      const bm1 = computeEffectiveQueue(q1, 'bare_minimum', false);
      expect(bm1.bareMinimumDue).toHaveLength(1);
      expect(bm1.bareMinimumTotal).toBe(1);
      expect(bm1.bareMinimumNewUnavailable).toBe(true);
    });

    it('tracks Bare Minimum progress without duplicating or exceeding 2 revisions', () => {
      const q = makeQueue(4, 5, { reviewsDoneToday: 1, newDoneToday: 1 });
      const bm = computeEffectiveQueue(q, 'bare_minimum', false);
      expect(bm.bareMinimumDue).toHaveLength(1);
      expect(bm.bareMinimumNewItems).toHaveLength(0);
      expect(bm.bareMinimumCompleted).toBe(2);
      expect(bm.bareMinimumTotal).toBe(3);
    });
  });
});
