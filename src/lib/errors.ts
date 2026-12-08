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

export function getUserErrorMessage(error: unknown): string {
  if (error instanceof AppError) {
    return error.message || DEFAULT_MESSAGES[error.code];
  }
  if (error instanceof Error) {
    if (error.message.includes('LIMIT_EXCEEDED')) {
      return error.message;
    }
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
      return DEFAULT_MESSAGES.UPSTREAM_UNAVAILABLE;
    }
    return error.message;
  }
  return DEFAULT_MESSAGES.INTERNAL;
}
