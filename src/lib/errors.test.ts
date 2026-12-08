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
});
