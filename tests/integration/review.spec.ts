import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const PUBLISHABLE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';
const ALICE_Q1_ID = 'q1111111-1111-4111-8111-111111111111';
const ALICE_PROGRESS_ID = 'p1111111-1111-4111-8111-111111111111';

let isLocalSupabaseUp = false;
let aliceClient: SupabaseClient;
let accessToken = '';

beforeAll(async () => {
  if (!PUBLISHABLE_KEY) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/submit-review`, { method: 'OPTIONS' });
    isLocalSupabaseUp = res.ok || res.status === 204;
  } catch {
    isLocalSupabaseUp = false;
  }
  if (!isLocalSupabaseUp) return;

  aliceClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY);
  const { data } = await aliceClient.auth.signInWithPassword({
    email: 'alice@example.test',
    password: 'Test1234!',
  });
  accessToken = data.session?.access_token ?? '';
});

describe.skipIf(!isLocalSupabaseUp)('submit-review Edge Function & apply_review RPC', () => {
  it('processes a review and replays idempotently with the same idempotencyKey', async () => {
    const key = crypto.randomUUID();
    const payload = {
      questionId: ALICE_Q1_ID,
      progressId: ALICE_PROGRESS_ID,
      eventType: 'review',
      rating: 'Good',
      idempotencyKey: key,
    };

    const res1 = await fetch(`${SUPABASE_URL}/functions/v1/submit-review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        apikey: PUBLISHABLE_KEY,
      },
      body: JSON.stringify(payload),
    });
    expect(res1.status).toBe(200);
    const body1 = await res1.json();
    expect(body1.replayed).toBe(false);

    const res2 = await fetch(`${SUPABASE_URL}/functions/v1/submit-review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        apikey: PUBLISHABLE_KEY,
      },
      body: JSON.stringify(payload),
    });
    expect(res2.status).toBe(200);
    const body2 = await res2.json();
    expect(body2.replayed).toBe(true);
    expect(body2.reviewId).toBe(body1.reviewId);
  });
});
