-- supabase/seed.sql
-- Fixed UUIDs for deterministic integration & analytics tests
-- Alice: 11111111-1111-4111-8111-111111111111 (alice@example.test / Test1234!)
-- Bob:   22222222-2222-4222-8222-222222222222 (bob@example.test / Test1234!)

do $$
declare
  v_alice uuid := '11111111-1111-4111-8111-111111111111';
  v_bob   uuid := '22222222-2222-4222-8222-222222222222';
  v_alice_roadmap uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_bob_roadmap   uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  v_alice_t1 uuid := 'aa111111-1111-4111-8111-111111111111';
  v_alice_t2 uuid := 'aa222222-2222-4222-8222-222222222222';
  v_bob_t1   uuid := 'bb111111-1111-4111-8111-111111111111';
  v_bob_t2   uuid := 'bb222222-2222-4222-8222-222222222222';

  v_q1 uuid := 'q1111111-1111-4111-8111-111111111111';
  v_q2 uuid := 'q2222222-2222-4222-8222-222222222222';
  v_q3 uuid := 'q3333333-3333-4333-8333-333333333333';
  v_q4 uuid := 'q4444444-4444-4444-8444-444444444444';
  v_q5 uuid := 'q5555555-5555-4555-8555-555555555555';
  v_q6 uuid := 'q6666666-6666-4666-8666-666666666666';

  v_alice_prog uuid := 'p1111111-1111-4111-8111-111111111111';
begin
  -- Insert confirmed auth users (triggers handle_new_user)
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token
  ) values
  (
    v_alice, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'alice@example.test', extensions.crypt('Test1234!', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{"display_name":"Alice"}', now(), now(), ''
  ),
  (
    v_bob, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'bob@example.test', extensions.crypt('Test1234!', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{"display_name":"Bob"}', now(), now(), ''
  )
  on conflict (id) do nothing;

  -- Shared resolved questions
  insert into public.questions (id, platform, external_id, slug, title, canonical_url, metadata_source, created_by)
  values
    (v_q1, 'leetcode', '1', 'two-sum', 'Two Sum', 'https://leetcode.com/problems/two-sum/', 'user_input', null),
    (v_q2, 'leetcode', '15', '3sum', '3Sum', 'https://leetcode.com/problems/3sum/', 'user_input', null),
    (v_q3, 'leetcode', '200', 'number-of-islands', 'Number of Islands', 'https://leetcode.com/problems/number-of-islands/', 'user_input', null),
    (v_q4, 'leetcode', '146', 'lru-cache', 'LRU Cache', 'https://leetcode.com/problems/lru-cache/', 'user_input', null)
  on conflict (id) do nothing;

  -- Private title-only questions (1 for Alice, 1 for Bob)
  insert into public.questions (id, platform, external_id, slug, title, canonical_url, metadata_source, created_by)
  values
    (v_q5, 'leetcode', null, null, 'Custom Sliding Window Practice', null, 'user_input', v_alice),
    (v_q6, 'leetcode', null, null, 'Bob Custom Graph Drill', null, 'user_input', v_bob)
  on conflict (id) do nothing;

  -- Roadmaps
  insert into public.roadmaps (id, user_id, name, description)
  values
    (v_alice_roadmap, v_alice, 'Blind 75 Core', 'Alice core DSA revision roadmap'),
    (v_bob_roadmap, v_bob, 'Bob Interview Prep', 'Bob private roadmap')
  on conflict (id) do nothing;

  -- Topics
  insert into public.roadmap_topics (id, roadmap_id, name, position)
  values
    (v_alice_t1, v_alice_roadmap, 'Arrays & Hashing', 0),
    (v_alice_t2, v_alice_roadmap, 'Graphs & Design', 1),
    (v_bob_t1, v_bob_roadmap, 'Arrays', 0),
    (v_bob_t2, v_bob_roadmap, 'Graphs', 1)
  on conflict (id) do nothing;

  -- Memberships (6 for Alice? 5 for Alice + 1 more shared = 6; let's give Alice q1..q5 and Bob q1..q4, q6)
  insert into public.roadmap_questions (roadmap_id, topic_id, question_id, position)
  values
    (v_alice_roadmap, v_alice_t1, v_q1, 0),
    (v_alice_roadmap, v_alice_t1, v_q2, 1),
    (v_alice_roadmap, v_alice_t1, v_q5, 2),
    (v_alice_roadmap, v_alice_t2, v_q3, 0),
    (v_alice_roadmap, v_alice_t2, v_q4, 1),
    (v_bob_roadmap, v_bob_t1, v_q1, 0),
    (v_bob_roadmap, v_bob_t1, v_q2, 1),
    (v_bob_roadmap, v_bob_t2, v_q3, 0),
    (v_bob_roadmap, v_bob_t2, v_q6, 1)
  on conflict (roadmap_id, question_id) do nothing;

  -- Alice has 1 solved question (v_q1) with 2 review rows (yesterday & 3 days ago -> due now)
  insert into public.user_question_progress (
    id, user_id, question_id, status, first_solved_at, last_review_at, due_at,
    reps, lapses, card_state, fsrs_state, fsrs_lib_version, fsrs_model_version, state_version
  ) values (
    v_alice_prog, v_alice, v_q1, 'active', now() - interval '3 days', now() - interval '1 day',
    now() - interval '1 hour', 2, 0, 'Review', '{"state":2,"reps":2,"lapses":0}'::jsonb,
    '6.0.1', 'FSRS-6', 2
  )
  on conflict (user_id, question_id) do nothing;

  insert into public.review_history (
    user_id, progress_id, question_id, event_type, rating, reviewed_at, due_at_after,
    scheduled_days, idempotency_key
  ) values
  (
    v_alice, v_alice_prog, v_q1, 'initial_solve', 3, now() - interval '3 days',
    now() - interval '1 day', 2, 'seed-alice-review-1'
  ),
  (
    v_alice, v_alice_prog, v_q1, 'review', 3, now() - interval '1 day',
    now() - interval '1 hour', 1, 'seed-alice-review-2'
  )
  on conflict (user_id, idempotency_key) do nothing;
end $$;
