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

describe.skipIf(!isLocalSupabaseUp)('get_daily_queue RPC', () => {
  it('returns deduplicated dueItems and newItems for Alice', async () => {
    const { data, error } = await aliceClient.rpc('get_daily_queue', {});
    expect(error).toBeNull();
    const queue = data as unknown as {
      dueCount: number;
      dueItems: Array<{ questionId: string }>;
      newItems: Array<{ questionId: string }>;
    };
    expect(queue.dueCount).toBeGreaterThanOrEqual(1);
    const dueIds = queue.dueItems.map((i) => i.questionId);
    expect(new Set(dueIds).size).toBe(dueIds.length);
  });
});
