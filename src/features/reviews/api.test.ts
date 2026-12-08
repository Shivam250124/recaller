import { describe, expect, it, vi, beforeEach } from 'vitest';
import { submitReviewRequest } from './api';
import { supabase } from '@/lib/supabase';
import { AppError } from '@/lib/errors';

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
    },
  },
}));

describe('submitReviewRequest', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('throws UNAUTHENTICATED when no session exists', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    } as never);

    await expect(
      submitReviewRequest({
        questionId: 'q-1',
        progressId: null,
        eventType: 'initial_solve',
        rating: 'Good',
        idempotencyKey: '12345678-1234-4123-8123-123456789012',
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED', status: 401 });
  });

  it('posts to submit-review and maps non-OK errors into AppError', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { access_token: 'tok' } },
      error: null,
    } as never);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        headers: new Headers(),
        json: async () => ({ code: 'CONCURRENT_UPDATE', message: 'Conflict' }),
      }),
    );

    await expect(
      submitReviewRequest({
        questionId: 'q-1',
        progressId: 'p-1',
        eventType: 'review',
        rating: 'Good',
        idempotencyKey: '12345678-1234-4123-8123-123456789012',
      }),
    ).rejects.toBeInstanceOf(AppError);
  });

  it('returns parsed SubmitReviewResponse on 200', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { access_token: 'tok' } },
      error: null,
    } as never);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({
          success: true,
          reviewId: 'r-1',
          progressId: 'p-1',
          rating: 'Good',
          dueAt: '2026-12-14T00:00:00.000Z',
          scheduledDays: 5,
          cardState: 'Review',
          stateVersion: 1,
          replayed: false,
        }),
      }),
    );

    const res = await submitReviewRequest({
      questionId: 'q-1',
      progressId: null,
      eventType: 'initial_solve',
      rating: 'Good',
      idempotencyKey: '12345678-1234-4123-8123-123456789012',
    });
    expect(res.reviewId).toBe('r-1');
  });
});
