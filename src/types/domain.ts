export type WorkloadMode = 'standard' | 'light' | 'bare_minimum';
export type RatingLabel = 'Again' | 'Hard' | 'Good' | 'Easy';
export type RatingInt = 1 | 2 | 3 | 4;
export type AnalyticsPeriod = '7d' | '30d' | '90d' | 'all';

export interface RoadmapChip {
  membershipId?: string;
  roadmapId: string;
  roadmapName: string;
  topicId: string;
  topicName: string;
  customTitle?: string | null;
  customUrl?: string | null;
  tags?: string[];
  roadmapNumber?: number;
}

export interface DueQueueItem {
  progressId: string;
  questionId: string;
  title: string;
  canonicalUrl: string | null;
  externalId: string | null;
  slug: string | null;
  dueAt: string;
  firstSolvedAt: string | null;
  reps: number;
  lapses: number;
  cardState: string | null;
  stateVersion: number;
  isOverdue: boolean;
  roadmaps: RoadmapChip[];
}

export interface NewQueueItem {
  questionId: string;
  title: string;
  canonicalUrl: string | null;
  externalId: string | null;
  slug: string | null;
  roadmaps: RoadmapChip[];
}

export interface CompletedTodayItem {
  reviewId: string;
  questionId: string;
  title: string;
  rating: RatingInt;
  eventType: 'initial_solve' | 'review';
  reviewedAt: string;
  dueAtAfter: string | null;
  roadmaps?: RoadmapChip[];
}

export interface DailyQueuePayload {
  localDate: string;
  timezone: string;
  workloadMode: WorkloadMode;
  maxNewPerDay: number;
  maxReviewsPerDay: number;
  dueCount: number;
  overdueCount: number;
  newDoneToday?: number;
  reviewsDoneToday?: number;
  dueItems: DueQueueItem[];
  newItems: NewQueueItem[];
  completedToday: CompletedTodayItem[];
}

export interface AnalyticsPayload {
  uniqueSolved: number;
  reviewsCompleted: number;
  dueNow: number;
  overdue: number;
  currentStreak: number;
  longestStreak: number;
  weeklyActivity: Array<{ date: string; count: number }>;
  ratingDistribution: {
    '1': number;
    '2': number;
    '3': number;
    '4': number;
  };
  retentionProxy: number | null;
  roadmapProgress: Array<{
    roadmapId: string;
    name: string;
    totalQuestions: number;
    solvedQuestions: number;
  }>;
}

export interface SubmitReviewRequest {
  questionId: string;
  progressId: string | null;
  eventType: 'initial_solve' | 'review';
  rating: RatingLabel;
  elapsedSeconds?: number | null;
  usedHint?: boolean;
  viewedSolution?: boolean;
  notes?: string | null;
  idempotencyKey: string;
  expectedStateVersion?: number | null;
}

export interface SubmitReviewResponse {
  success: true;
  reviewId: string;
  progressId: string;
  rating: RatingLabel;
  dueAt: string;
  scheduledDays: number;
  cardState: string;
  stateVersion: number;
  replayed: boolean;
}
