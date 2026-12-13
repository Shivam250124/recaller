import { DefaultScheduler, Rating, type Card } from 'npm:ts-fsrs@6.0.1';

export const FSRS_LIB_VERSION = '6.0.1';
export const FSRS_MODEL_VERSION = 'FSRS-6';

export type RatingLabel = 'Again' | 'Hard' | 'Good' | 'Easy';

const RATING_LABEL_TO_ENUM: Record<RatingLabel, Rating> = {
  Again: Rating.Again,
  Hard: Rating.Hard,
  Good: Rating.Good,
  Easy: Rating.Easy,
};

const RATING_LABEL_TO_INT: Record<RatingLabel, 1 | 2 | 3 | 4> = {
  Again: 1,
  Hard: 2,
  Good: 3,
  Easy: 4,
};

const INT_TO_RATING_LABEL: Record<number, RatingLabel> = {
  1: 'Again',
  2: 'Hard',
  3: 'Good',
  4: 'Easy',
};

export function toFsrsRating(label: RatingLabel): Rating {
  return RATING_LABEL_TO_ENUM[label];
}

export function toDbRating(label: RatingLabel): 1 | 2 | 3 | 4 {
  return RATING_LABEL_TO_INT[label];
}

export function fromDbRating(val: number): RatingLabel {
  return INT_TO_RATING_LABEL[val] ?? 'Good';
}

function toDateIfPresent(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (value instanceof Date) return value;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function hydrateCard(raw: Record<string, unknown>): Card {
  const hydrated: Record<string, unknown> = { ...raw };
  if ('dueAt' in hydrated) {
    hydrated.dueAt = toDateIfPresent(hydrated.dueAt) ?? new Date();
  }
  if ('lastReviewAt' in hydrated) {
    hydrated.lastReviewAt = toDateIfPresent(hydrated.lastReviewAt) ?? null;
  }
  if ('due' in hydrated) {
    hydrated.due = toDateIfPresent(hydrated.due) ?? new Date();
  }
  if ('last_review' in hydrated) {
    hydrated.last_review = toDateIfPresent(hydrated.last_review) ?? undefined;
  }
  return hydrated as unknown as Card;
}

type SchedulerInstance = Awaited<ReturnType<typeof DefaultScheduler>>;
const schedulerCache = new Map<number, Promise<SchedulerInstance>>();

export function getScheduler(desiredRetention: number): Promise<SchedulerInstance> {
  const key = Math.round(desiredRetention * 100) / 100;
  let pending = schedulerCache.get(key);
  if (!pending) {
    pending = DefaultScheduler({ desiredRetention: key });
    schedulerCache.set(key, pending);
  }
  return pending;
}

export async function scheduleReview(params: {
  desiredRetention: number;
  existingCard: Card | null;
  rating: RatingLabel;
  now: Date;
}) {
  const scheduler = await getScheduler(params.desiredRetention);
  const card = params.existingCard
    ? hydrateCard(params.existingCard as unknown as Record<string, unknown>)
    : scheduler.newCard({ now: params.now });
  const grade = toFsrsRating(params.rating);
  const result = scheduler.review({ card, grade, now: params.now });
  return result;
}
