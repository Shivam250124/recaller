import type { DailyQueuePayload, DueQueueItem, NewQueueItem, WorkloadMode } from '@/types/domain';

export interface EffectiveQueueView {
  visibleDue: DueQueueItem[];
  visibleNew: NewQueueItem[];
  bareMinimumDue: DueQueueItem[];
  bareMinimumNew: NewQueueItem | null;
  newDoneToday: number;
  reviewsDoneToday: number;
  plannedTotal: number;
  completedCount: number;
}

export function computeEffectiveQueue(
  queue: DailyQueuePayload,
  modeOverride: WorkloadMode | null,
  showAllDue: boolean,
): EffectiveQueueView {
  const mode = modeOverride ?? queue.workloadMode;
  const dueCount = queue.dueItems.length;

  const newDoneToday =
    queue.newDoneToday ??
    queue.completedToday.filter((c) => c.eventType === 'initial_solve').length;
  const reviewsDoneToday =
    queue.reviewsDoneToday ?? queue.completedToday.filter((c) => c.eventType === 'review').length;

  const bareMinimumDue = queue.dueItems.slice(0, Math.min(5, dueCount));
  const bareMinimumNew = dueCount === 0 && newDoneToday === 0 ? (queue.newItems[0] ?? null) : null;

  let visibleDue: DueQueueItem[];
  let visibleNew: NewQueueItem[];

  if (mode === 'bare_minimum') {
    const remainingDueCap = Math.max(0, Math.min(5, dueCount) - reviewsDoneToday);
    visibleDue = showAllDue ? queue.dueItems : queue.dueItems.slice(0, remainingDueCap);
    visibleNew = dueCount === 0 && bareMinimumNew ? [bareMinimumNew] : [];
  } else if (mode === 'light') {
    const revCap = Math.max(0, Math.floor(queue.maxReviewsPerDay / 2) - reviewsDoneToday);
    const newCap = Math.max(0, Math.floor(queue.maxNewPerDay / 2) - newDoneToday);
    visibleDue = showAllDue ? queue.dueItems : queue.dueItems.slice(0, revCap);
    visibleNew = queue.newItems.slice(0, newCap);
  } else {
    const revCap = Math.max(0, queue.maxReviewsPerDay - reviewsDoneToday);
    const newCap = Math.max(0, queue.maxNewPerDay - newDoneToday);
    visibleDue = showAllDue ? queue.dueItems : queue.dueItems.slice(0, revCap);
    visibleNew = queue.newItems.slice(0, newCap);
  }

  const completedCount = queue.completedToday.length;
  const plannedTotal = visibleDue.length + visibleNew.length + completedCount;

  return {
    visibleDue,
    visibleNew,
    bareMinimumDue,
    bareMinimumNew,
    newDoneToday,
    reviewsDoneToday,
    plannedTotal,
    completedCount,
  };
}
