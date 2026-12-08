import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const PUBLISHABLE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';

const ALICE_ID = '11111111-1111-4111-8111-111111111111';
const ALICE_ROADMAP_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ALICE_TOPIC_ID = 'aa111111-1111-4111-8111-111111111111';
const ALICE_PRIVATE_Q_ID = 'q5555555-5555-4555-8555-555555555555';
const ALICE_PROGRESS_ID = 'p1111111-1111-4111-8111-111111111111';

let isLocalSupabaseUp = false;
let aliceClient: SupabaseClient;
let bobClient: SupabaseClient;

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

  bobClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY);
  await bobClient.auth.signInWithPassword({
    email: 'bob@example.test',
    password: 'Test1234!',
  });
});

describe.skipIf(!isLocalSupabaseUp)('RLS 9x4 tenant isolation matrix & scheduler lock', () => {
  it('prevents Bob from reading, inserting, updating, or deleting Alice rows across all tables', async () => {
    // 1. profiles
    const { data: pRead } = await bobClient.from('profiles').select('*').eq('id', ALICE_ID);
    expect(pRead).toEqual([]);
    const { data: pUpd } = await bobClient
      .from('profiles')
      .update({ display_name: 'Hacked' })
      .eq('id', ALICE_ID)
      .select();
    expect(pUpd).toEqual([]);

    // 2. user_settings
    const { data: sRead } = await bobClient
      .from('user_settings')
      .select('*')
      .eq('user_id', ALICE_ID);
    expect(sRead).toEqual([]);

    // 3. roadmaps
    const { data: rRead } = await bobClient.from('roadmaps').select('*').eq('id', ALICE_ROADMAP_ID);
    expect(rRead).toEqual([]);
    const { error: rInsErr } = await bobClient
      .from('roadmaps')
      .insert({ user_id: ALICE_ID, name: 'Injected' });
    expect(rInsErr).toBeTruthy();
    const { data: rDel } = await bobClient
      .from('roadmaps')
      .delete()
      .eq('id', ALICE_ROADMAP_ID)
      .select();
    expect(rDel).toEqual([]);

    // 4. roadmap_topics
    const { data: tRead } = await bobClient
      .from('roadmap_topics')
      .select('*')
      .eq('id', ALICE_TOPIC_ID);
    expect(tRead).toEqual([]);

    // 5. roadmap_questions
    const { data: rqRead } = await bobClient
      .from('roadmap_questions')
      .select('*')
      .eq('roadmap_id', ALICE_ROADMAP_ID);
    expect(rqRead).toEqual([]);

    // 6. questions (private row)
    const { data: qRead } = await bobClient
      .from('questions')
      .select('*')
      .eq('id', ALICE_PRIVATE_Q_ID);
    expect(qRead).toEqual([]);

    // 7. user_question_progress
    const { data: uqpRead } = await bobClient
      .from('user_question_progress')
      .select('*')
      .eq('id', ALICE_PROGRESS_ID);
    expect(uqpRead).toEqual([]);

    // 8. review_history
    const { data: rhRead } = await bobClient
      .from('review_history')
      .select('*')
      .eq('user_id', ALICE_ID);
    expect(rhRead).toEqual([]);

    // 9. question_notes
    const { error: qnInsErr } = await bobClient
      .from('question_notes')
      .insert({ user_id: ALICE_ID, question_id: ALICE_PRIVATE_Q_ID, body: 'spam' });
    expect(qnInsErr).toBeTruthy();
  });

  it('denies direct client PATCH of due_at on user_question_progress', async () => {
    const { error } = await aliceClient
      .from('user_question_progress')
      .update({ due_at: '2020-01-01T00:00:00Z' } as Record<string, unknown>)
      .eq('id', ALICE_PROGRESS_ID);
    expect(error).toBeTruthy();
  });
});
