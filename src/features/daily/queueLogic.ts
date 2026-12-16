import type { DailyQueuePayload, DueQueueItem, NewQueueItem, WorkloadMode } from '@/types/domain';

export interface EffectiveQueueView {
  visibleDue: DueQueueItem[];
  visibleNew: NewQueueItem[];
  bareMinimumDue: DueQueueItem[];
  bareMinimumNewItems: NewQueueItem[];
  bareMinimumTotal: number;
  bareMinimumCompleted: number;
  bareMinimumNewUnavailable: boolean;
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

  const newDoneToday =
    queue.newDoneToday ??
    queue.completedToday.filter((c) => c.eventType === 'initial_solve').length;
  const reviewsDoneToday =
    queue.reviewsDoneToday ?? queue.completedToday.filter((c) => c.eventType === 'review').length;

  // Bare Minimum: 3 slots total; priority: >=1 new question, up to 2 due revisions, fill remainder with new
  const totalDueToday = queue.dueItems.length + reviewsDoneToday;
  const totalNewToday = queue.newItems.length + newDoneToday;

  const targetNewMin = totalNewToday > 0 ? 1 : 0;
  const targetBareMinRevs = Math.min(2, totalDueToday, 3 - targetNewMin);
  const targetBareMinNew = Math.min(totalNewToday, 3 - targetBareMinRevs);

  const remainingBareMinRevs = Math.max(0, targetBareMinRevs - reviewsDoneToday);
  const remainingBareMinNew = Math.max(0, targetBareMinNew - newDoneToday);

  const bareMinimumDue = queue.dueItems.slice(0, remainingBareMinRevs);
  const bareMinimumNewItems = queue.newItems.slice(0, remainingBareMinNew);

  const bareMinimumCompleted =
    Math.min(reviewsDoneToday, targetBareMinRevs) + Math.min(newDoneToday, targetBareMinNew);
  const bareMinimumTotal = targetBareMinRevs + targetBareMinNew;
  const bareMinimumNewUnavailable = totalNewToday === 0 && targetBareMinRevs > 0;

  let visibleDue: DueQueueItem[];
  let visibleNew: NewQueueItem[];

  if (mode === 'bare_minimum') {
    visibleDue = showAllDue ? queue.dueItems : bareMinimumDue;
    visibleNew = bareMinimumNewItems;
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
    bareMinimumNewItems,
    bareMinimumTotal,
    bareMinimumCompleted,
    bareMinimumNewUnavailable,
    newDoneToday,
    reviewsDoneToday,
    plannedTotal,
    completedCount,
  };
}
