import type { DailyQueuePayload, DueQueueItem, NewQueueItem, WorkloadMode } from '@/types/domain';

export interface EffectiveQueueView {
  visibleDue: DueQueueItem[];
  visibleNew: NewQueueItem[];
  bareMinimumDue: DueQueueItem[];
  bareMinimumNew: NewQueueItem | null;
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
  const bareMinimumDue = queue.dueItems.slice(0, Math.min(5, dueCount));
  const bareMinimumNew = dueCount === 0 ? (queue.newItems[0] ?? null) : null;

  let visibleDue: DueQueueItem[];
  let visibleNew: NewQueueItem[];

  if (mode === 'bare_minimum') {
    visibleDue = showAllDue ? queue.dueItems : bareMinimumDue;
    visibleNew = dueCount === 0 && bareMinimumNew ? [bareMinimumNew] : [];
  } else if (mode === 'light') {
    const revCap = Math.floor(queue.maxReviewsPerDay / 2);
    const newCap = Math.floor(queue.maxNewPerDay / 2);
    visibleDue = showAllDue ? queue.dueItems : queue.dueItems.slice(0, revCap);
    visibleNew = queue.newItems.slice(0, newCap);
  } else {
    visibleDue = showAllDue ? queue.dueItems : queue.dueItems.slice(0, queue.maxReviewsPerDay);
    visibleNew = queue.newItems.slice(0, queue.maxNewPerDay);
  }

  const completedCount = queue.completedToday.length;
  const plannedTotal = visibleDue.length + visibleNew.length + completedCount;

  return {
    visibleDue,
    visibleNew,
    bareMinimumDue,
    bareMinimumNew,
    plannedTotal,
    completedCount,
  };
}
