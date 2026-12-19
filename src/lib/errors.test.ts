import { describe, expect, it } from 'vitest';
import { AppError, getUserErrorMessage } from './errors';

describe('errors', () => {
  it('formats AppError and generic network errors cleanly', () => {
    const appErr = new AppError(
      'CONCURRENT_UPDATE',
      'This item changed elsewhere. Refreshing.',
      409,
    );
    expect(appErr.code).toBe('CONCURRENT_UPDATE');
    expect(appErr.status).toBe(409);
    expect(getUserErrorMessage(appErr)).toBe('This item changed elsewhere. Refreshing.');

    expect(getUserErrorMessage(new Error('Failed to fetch'))).toBe("We couldn't reach the server.");
    expect(getUserErrorMessage(new Error('LIMIT_EXCEEDED: max 100'))).toBe(
      'LIMIT_EXCEEDED: max 100',
    );
    expect(getUserErrorMessage('unknown')).toBe('Something went wrong on our side.');
  });

  it('maps PostgREST plain error objects to meaningful user messages', () => {
    expect(
      getUserErrorMessage({
        code: '23505',
        message: 'duplicate key value violates unique constraint "rq_once_per_roadmap"',
      }),
    ).toBe('This question (or LeetCode URL) is already in this roadmap.');

    expect(
      getUserErrorMessage({
        code: '23505',
        message: 'duplicate key value violates unique constraint "topics_name_uq"',
      }),
    ).toBe('A checkpoint with this name already exists in this roadmap.');
  });
});
