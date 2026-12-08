import { supabase } from '@/lib/supabase';
import { AppError } from '@/lib/errors';
import type { SubmitReviewRequest, SubmitReviewResponse } from '@/types/domain';

export async function submitReviewRequest(
  payload: SubmitReviewRequest,
): Promise<SubmitReviewResponse> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new AppError('UNAUTHENTICATED', 'Your session expired. Please sign in again.', 401);
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321';
  const publishableKey =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_placeholder';

  let response: Response;
  try {
    response = await fetch(`${supabaseUrl}/functions/v1/submit-review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: publishableKey,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new AppError('UPSTREAM_UNAVAILABLE', "We couldn't reach the server.", 503);
  }

  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;

  if (!response.ok) {
    const code = (typeof body.code === 'string' ? body.code : 'INTERNAL') as AppError['code'];
    const retryAfter = Number(response.headers.get('Retry-After') ?? '0') || undefined;
    const fieldErrors =
      body.fieldErrors && typeof body.fieldErrors === 'object'
        ? (body.fieldErrors as Record<string, string[]>)
        : undefined;

    throw new AppError(
      code,
      typeof body.message === 'string' ? body.message : 'Failed to submit review.',
      response.status,
      { fieldErrors, retryAfterSeconds: retryAfter },
    );
  }

  return body as unknown as SubmitReviewResponse;
}
