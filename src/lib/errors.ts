export type ErrorCode =
  | 'UNAUTHENTICATED'
  | 'NOT_FOUND'
  | 'INVALID_REQUEST'
  | 'LIMIT_EXCEEDED'
  | 'CONCURRENT_UPDATE'
  | 'RATE_LIMITED'
  | 'UPSTREAM_UNAVAILABLE'
  | 'INTERNAL';

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly fieldErrors?: Record<string, string[]>;
  readonly retryAfterSeconds?: number;

  constructor(
    code: ErrorCode,
    message: string,
    status = 500,
    options?: {
      fieldErrors?: Record<string, string[]>;
      retryAfterSeconds?: number;
    },
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.fieldErrors = options?.fieldErrors;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

const DEFAULT_MESSAGES: Record<ErrorCode, string> = {
  UNAUTHENTICATED: 'Your session expired. Please sign in again.',
  NOT_FOUND: "We couldn't find that.",
  INVALID_REQUEST: 'Please check the highlighted fields.',
  LIMIT_EXCEEDED: 'You have reached the maximum allowed limit.',
  CONCURRENT_UPDATE: 'This item changed elsewhere. Refreshing.',
  RATE_LIMITED: 'Too many submissions. Try again in a moment.',
  UPSTREAM_UNAVAILABLE: "We couldn't reach the server.",
  INTERNAL: 'Something went wrong on our side.',
};

interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string | null;
}

function mapRawDatabaseMessage(rawMessage: string, code?: string): string {
  if (code === '23505' || rawMessage.includes('duplicate key')) {
    if (rawMessage.includes('rq_once_per_roadmap')) {
      return 'This question (or LeetCode URL) is already in this roadmap.';
    }
    if (rawMessage.includes('topics_name_uq')) {
      return 'A checkpoint with this name already exists in this roadmap.';
    }
    if (rawMessage.includes('roadmaps_user_name_uq')) {
      return 'You already have an active roadmap with this name.';
    }
    return 'This item already exists.';
  }
  if (code === '23514') {
    return 'Invalid input format. Please check the title or URL.';
  }
  if (rawMessage.includes('LIMIT_EXCEEDED')) {
    return rawMessage;
  }
  if (rawMessage.includes('Failed to fetch') || rawMessage.includes('NetworkError')) {
    return DEFAULT_MESSAGES.UPSTREAM_UNAVAILABLE;
  }
  return rawMessage || DEFAULT_MESSAGES.INTERNAL;
}

export function getUserErrorMessage(error: unknown): string {
  if (error instanceof AppError) {
    return error.message || DEFAULT_MESSAGES[error.code];
  }
  if (error instanceof Error) {
    return mapRawDatabaseMessage(error.message);
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const pg = error as PostgrestLikeError;
    if (typeof pg.message === 'string' && pg.message.trim().length > 0) {
      return mapRawDatabaseMessage(pg.message, pg.code);
    }
  }
  return DEFAULT_MESSAGES.INTERNAL;
}
