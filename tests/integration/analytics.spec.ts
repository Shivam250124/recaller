import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const PUBLISHABLE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';

let isLocalSupabaseUp = false;
let aliceClient: SupabaseClient;

beforeAll(async () => {
  if (!PUBLISHABLE_KEY) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/`, { method: 'HEAD' });
    isLocalSupabaseUp = res.ok || res.status === 401;
  } catch {
    isLocalSupabaseUp = false;
  }
  if (!isLocalSupabaseUp) return;

  aliceClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY);
  await aliceClient.auth.signInWithPassword({
    email: 'alice@example.test',
    password: 'Test1234!',
  });
});

describe.skipIf(!isLocalSupabaseUp)('get_analytics RPC reconciliation', () => {
  it('reconciles uniqueSolved, reviewsCompleted, and roadmapProgress against seed data', async () => {
    const { data, error } = await aliceClient.rpc('get_analytics', {
      p_period: 'all',
      p_roadmap_id: null,
    });
    expect(error).toBeNull();
    const analytics = data as unknown as {
      uniqueSolved: number;
      reviewsCompleted: number;
      weeklyActivity: Array<{ date: string; count: number }>;
      roadmapProgress: Array<{ totalQuestions: number; solvedQuestions: number }>;
    };

    expect(analytics.uniqueSolved).toBe(1);
    expect(analytics.reviewsCompleted).toBeGreaterThanOrEqual(2);
    expect(analytics.weeklyActivity).toHaveLength(7);
    expect(analytics.roadmapProgress[0]?.totalQuestions).toBe(5);
    expect(analytics.roadmapProgress[0]?.solvedQuestions).toBe(1);
  });
});
