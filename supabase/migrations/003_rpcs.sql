-- 003_rpcs.sql

create or replace function public.resolve_or_create_question(
  p_user_id         uuid,
  p_platform        text,
  p_external_id     text,
  p_slug            text,
  p_title           text,
  p_canonical_url   text,
  p_metadata_source text default 'user_input'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_title text := btrim(p_title);
  v_slug text := nullif(btrim(coalesce(p_slug, '')), '');
  v_ext_id text := nullif(btrim(coalesce(p_external_id, '')), '');
begin
  if v_slug is not null or v_ext_id is not null then
    if v_slug is not null then
      select q.id into v_id
      from public.questions q
      where q.platform = p_platform and q.slug = v_slug
      limit 1;
    end if;

    if v_id is null and v_ext_id is not null then
      select q.id into v_id
      from public.questions q
      where q.platform = p_platform and q.external_id = v_ext_id
      limit 1;
    end if;

    if v_id is not null then
      return v_id;
    end if;

    begin
      insert into public.questions (
        platform, external_id, slug, title, canonical_url, metadata_source, created_by
      ) values (
        p_platform, v_ext_id, v_slug, v_title, p_canonical_url, coalesce(p_metadata_source, 'user_input'), null
      )
      returning id into v_id;
      return v_id;
    exception when unique_violation then
      if v_slug is not null then
        select q.id into v_id from public.questions q where q.platform = p_platform and q.slug = v_slug limit 1;
      end if;
      if v_id is null and v_ext_id is not null then
        select q.id into v_id from public.questions q where q.platform = p_platform and q.external_id = v_ext_id limit 1;
      end if;
      if v_id is not null then
        return v_id;
      end if;
      raise;
    end;
  end if;

  -- Title-only private row
  select q.id into v_id
  from public.questions q
  where q.platform = p_platform
    and q.created_by = p_user_id
    and q.title_normalized = lower(v_title)
  limit 1;

  if v_id is not null then
    return v_id;
  end if;

  insert into public.questions (
    platform, external_id, slug, title, canonical_url, metadata_source, created_by
  ) values (
    p_platform, null, null, v_title, null, coalesce(p_metadata_source, 'user_input'), p_user_id
  )
  on conflict (platform, created_by, title_normalized) where created_by is not null
  do update set title = excluded.title
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.resolve_or_create_question(uuid, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.resolve_or_create_question(uuid, text, text, text, text, text, text) to service_role;

create or replace function public.resolve_question_for_current_user(
  p_platform        text,
  p_external_id     text,
  p_slug            text,
  p_title           text,
  p_canonical_url   text,
  p_metadata_source text default 'user_input'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  return public.resolve_or_create_question(
    v_uid, p_platform, p_external_id, p_slug, p_title, p_canonical_url, p_metadata_source
  );
end;
$$;

revoke all on function public.resolve_question_for_current_user(text, text, text, text, text, text) from public, anon;
grant execute on function public.resolve_question_for_current_user(text, text, text, text, text, text) to authenticated;

create or replace function public.upgrade_private_question_to_shared(
  p_question_id   uuid,
  p_slug          text,
  p_external_id   text,
  p_canonical_url text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_old public.questions%rowtype;
  v_new_id uuid;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_old
  from public.questions
  where id = p_question_id and created_by = v_uid;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  v_new_id := public.resolve_or_create_question(
    v_uid,
    v_old.platform,
    p_external_id,
    p_slug,
    v_old.title,
    p_canonical_url,
    'user_input'
  );

  if v_new_id <> p_question_id then
    -- Repoint memberships (delete duplicate if target already in same roadmap)
    delete from public.roadmap_questions rq
    where rq.question_id = p_question_id
      and exists (
        select 1 from public.roadmap_questions rq2
        where rq2.roadmap_id = rq.roadmap_id and rq2.question_id = v_new_id
      );

    update public.roadmap_questions
    set question_id = v_new_id
    where question_id = p_question_id
      and exists (
        select 1 from public.roadmaps r where r.id = roadmap_questions.roadmap_id and r.user_id = v_uid
      );

    -- Repoint progress if user doesn't already have progress on v_new_id
    if not exists (
      select 1 from public.user_question_progress where user_id = v_uid and question_id = v_new_id
    ) then
      update public.user_question_progress
      set question_id = v_new_id
      where user_id = v_uid and question_id = p_question_id;

      update public.review_history
      set question_id = v_new_id
      where user_id = v_uid and question_id = p_question_id;
    end if;

    -- Repoint notes
    if not exists (
      select 1 from public.question_notes where user_id = v_uid and question_id = v_new_id
    ) then
      update public.question_notes
      set question_id = v_new_id
      where user_id = v_uid and question_id = p_question_id;
    end if;

    delete from public.questions where id = p_question_id and created_by = v_uid;
  end if;

  return v_new_id;
end;
$$;

revoke all on function public.upgrade_private_question_to_shared(uuid, text, text, text) from public, anon;
grant execute on function public.upgrade_private_question_to_shared(uuid, text, text, text) to authenticated;

create or replace function public.apply_review(
  p_user_id                uuid,
  p_question_id            uuid,
  p_progress_id            uuid,
  p_event_type             text,
  p_rating                 smallint,
  p_reviewed_at            timestamptz,
  p_due_at                 timestamptz,
  p_scheduled_days         numeric,
  p_reps                   int,
  p_lapses                 int,
  p_card_state             text,
  p_fsrs_state             jsonb,
  p_fsrs_lib_version       text,
  p_fsrs_model_version     text,
  p_revlog                 jsonb,
  p_elapsed_seconds        int,
  p_used_hint              boolean,
  p_viewed_solution        boolean,
  p_notes                  text,
  p_idempotency_key        text,
  p_expected_state_version int default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_progress public.user_question_progress%rowtype;
  v_review_id uuid;
  v_new_version int;
begin
  select * into v_progress
  from public.user_question_progress
  where user_id = p_user_id and question_id = p_question_id
  for update;

  if found then
    if p_progress_id is not null and v_progress.id <> p_progress_id then
      raise exception 'NOT_FOUND' using errcode = 'P0002';
    end if;

    if p_expected_state_version is not null and v_progress.state_version <> p_expected_state_version then
      raise exception 'CONCURRENT_UPDATE' using errcode = '40001';
    end if;

    update public.user_question_progress
    set
      first_solved_at    = coalesce(first_solved_at, p_reviewed_at),
      last_review_at     = p_reviewed_at,
      due_at             = p_due_at,
      reps               = p_reps,
      lapses             = p_lapses,
      card_state         = p_card_state,
      fsrs_state         = p_fsrs_state,
      fsrs_lib_version   = p_fsrs_lib_version,
      fsrs_model_version = p_fsrs_model_version,
      state_version      = state_version + 1
    where id = v_progress.id
    returning id, state_version into v_progress.id, v_new_version;
  else
    if p_progress_id is not null then
      raise exception 'NOT_FOUND' using errcode = 'P0002';
    end if;

    insert into public.user_question_progress (
      user_id, question_id, status, first_solved_at, last_review_at, due_at,
      reps, lapses, card_state, fsrs_state, fsrs_lib_version, fsrs_model_version, state_version
    ) values (
      p_user_id, p_question_id, 'active', p_reviewed_at, p_reviewed_at, p_due_at,
      p_reps, p_lapses, p_card_state, p_fsrs_state, p_fsrs_lib_version, p_fsrs_model_version, 1
    )
    returning id, state_version into v_progress.id, v_new_version;
  end if;

  insert into public.review_history (
    user_id, progress_id, question_id, event_type, rating, reviewed_at,
    due_at_after, scheduled_days, elapsed_seconds, used_hint, viewed_solution,
    notes, revlog, idempotency_key
  ) values (
    p_user_id, v_progress.id, p_question_id, p_event_type, p_rating, p_reviewed_at,
    p_due_at, p_scheduled_days, p_elapsed_seconds, coalesce(p_used_hint, false), coalesce(p_viewed_solution, false),
    p_notes, p_revlog, p_idempotency_key
  )
  returning id into v_review_id;

  return jsonb_build_object(
    'reviewId', v_review_id,
    'progressId', v_progress.id,
    'dueAt', p_due_at,
    'scheduledDays', p_scheduled_days,
    'cardState', p_card_state,
    'stateVersion', v_new_version
  );
end;
$$;

revoke all on function public.apply_review(uuid, uuid, uuid, text, smallint, timestamptz, timestamptz, numeric, int, int, text, jsonb, text, text, jsonb, int, boolean, boolean, text, text, int) from public, anon, authenticated;
grant execute on function public.apply_review(uuid, uuid, uuid, text, smallint, timestamptz, timestamptz, numeric, int, int, text, jsonb, text, text, jsonb, int, boolean, boolean, text, text, int) to service_role;

create or replace function public.save_imported_roadmap(
  p_name        text,
  p_description text,
  p_topics      jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_roadmap_count int;
  v_topic_count int;
  v_total_questions int := 0;
  v_roadmap_id uuid;
  v_topic jsonb;
  v_topic_id uuid;
  v_topic_pos int := 0;
  v_q jsonb;
  v_q_id uuid;
  v_q_pos int;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  select count(*) into v_roadmap_count
  from public.roadmaps
  where user_id = v_uid and is_archived = false;

  if v_roadmap_count >= 100 then
    raise exception 'LIMIT_EXCEEDED: maximum 100 active roadmaps' using errcode = 'P0001';
  end if;

  v_topic_count := coalesce(jsonb_array_length(p_topics), 0);
  if v_topic_count > 200 then
    raise exception 'LIMIT_EXCEEDED: maximum 200 topics per roadmap' using errcode = 'P0001';
  end if;

  insert into public.roadmaps (user_id, name, description)
  values (v_uid, btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''))
  returning id into v_roadmap_id;

  for v_topic in select value from jsonb_array_elements(p_topics)
  loop
    insert into public.roadmap_topics (roadmap_id, name, position)
    values (v_roadmap_id, btrim(v_topic->>'name'), v_topic_pos)
    returning id into v_topic_id;

    v_topic_pos := v_topic_pos + 1;
    v_q_pos := 0;

    for v_q in select value from jsonb_array_elements(coalesce(v_topic->'questions', '[]'::jsonb))
    loop
      v_total_questions := v_total_questions + 1;
      if v_total_questions > 2000 then
        raise exception 'LIMIT_EXCEEDED: maximum 2000 questions per roadmap' using errcode = 'P0001';
      end if;

      v_q_id := public.resolve_question_for_current_user(
        'leetcode',
        nullif(v_q->>'externalId', ''),
        nullif(v_q->>'slug', ''),
        v_q->>'title',
        nullif(v_q->>'canonicalUrl', ''),
        'user_input'
      );

      insert into public.roadmap_questions (roadmap_id, topic_id, question_id, position)
      values (v_roadmap_id, v_topic_id, v_q_id, v_q_pos)
      on conflict (roadmap_id, question_id) do nothing;

      v_q_pos := v_q_pos + 1;
    end loop;
  end loop;

  return v_roadmap_id;
end;
$$;

create or replace function public.reorder_topics(
  p_roadmap_id uuid,
  p_topic_ids  uuid[]
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.roadmap_topics t
  set position = u.ord - 1
  from unnest(p_topic_ids) with ordinality as u(id, ord)
  where t.id = u.id
    and t.roadmap_id = p_roadmap_id;
end;
$$;

create or replace function public.reorder_questions(
  p_topic_id        uuid,
  p_question_ids    uuid[],
  p_target_topic_id uuid default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_dest_topic uuid := coalesce(p_target_topic_id, p_topic_id);
begin
  update public.roadmap_questions rq
  set
    topic_id = v_dest_topic,
    position = u.ord - 1
  from unnest(p_question_ids) with ordinality as u(question_id, ord)
  where rq.question_id = u.question_id
    and rq.topic_id in (p_topic_id, v_dest_topic);
end;
$$;

create or replace function public.add_question_to_roadmap(
  p_roadmap_id  uuid,
  p_topic_id    uuid,
  p_title       text,
  p_url         text default null,
  p_external_id text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_slug text;
  v_canonical_url text;
  v_q_id uuid;
  v_next_pos int;
  v_rq_id uuid;
begin
  if p_url is not null and btrim(p_url) <> '' then
    v_slug := (regexp_match(btrim(p_url), '^https?://(?:www\.)?leetcode\.com(?:/[a-z]{2})?/problems/([a-z0-9-]+)/?'))[1];
    if v_slug is not null then
      v_canonical_url := 'https://leetcode.com/problems/' || v_slug || '/';
    end if;
  end if;

  v_q_id := public.resolve_question_for_current_user(
    'leetcode',
    nullif(btrim(coalesce(p_external_id, '')), ''),
    v_slug,
    p_title,
    v_canonical_url,
    'user_input'
  );

  select coalesce(max(position), -1) + 1 into v_next_pos
  from public.roadmap_questions
  where topic_id = p_topic_id;

  insert into public.roadmap_questions (roadmap_id, topic_id, question_id, position)
  values (p_roadmap_id, p_topic_id, v_q_id, v_next_pos)
  returning id into v_rq_id;

  return v_rq_id;
end;
$$;

create or replace function public.get_daily_queue(
  p_local_date date default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_settings public.user_settings%rowtype;
  v_now timestamptz := now();
  v_local_date date;
  v_start_of_day timestamptz;
  v_end_of_day timestamptz;
  v_due_items jsonb;
  v_new_items jsonb;
  v_completed_today jsonb;
  v_due_count int;
  v_overdue_count int;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  select * into v_settings
  from public.user_settings
  where user_id = v_uid;

  v_local_date := coalesce(p_local_date, (v_now at time zone v_settings.timezone)::date);
  v_start_of_day := v_local_date::timestamp at time zone v_settings.timezone;
  v_end_of_day := (v_local_date + 1)::timestamp at time zone v_settings.timezone;

  with roadmaps_for_q as (
    select
      rq.question_id,
      jsonb_agg(
        jsonb_build_object(
          'roadmapId', r.id,
          'roadmapName', r.name,
          'topicId', t.id,
          'topicName', t.name
        )
        order by r.created_at asc, t.position asc
      ) as roadmaps
    from public.roadmap_questions rq
    join public.roadmaps r on r.id = rq.roadmap_id and r.user_id = v_uid
    join public.roadmap_topics t on t.id = rq.topic_id
    group by rq.question_id
  ),
  due_base as (
    select
      uqp.id as progress_id,
      uqp.question_id,
      q.title,
      q.canonical_url,
      q.external_id,
      q.slug,
      uqp.due_at,
      uqp.first_solved_at,
      uqp.reps,
      uqp.lapses,
      uqp.card_state,
      uqp.state_version,
      (uqp.due_at < v_start_of_day) as is_overdue,
      coalesce(rfq.roadmaps, '[]'::jsonb) as roadmaps
    from public.user_question_progress uqp
    join public.questions q on q.id = uqp.question_id
    left join roadmaps_for_q rfq on rfq.question_id = uqp.question_id
    where uqp.user_id = v_uid
      and uqp.status = 'active'
      and uqp.due_at is not null
      and uqp.due_at <= v_now
    order by uqp.due_at asc, uqp.first_solved_at asc nulls first, q.title asc, uqp.id asc
  )
  select
    count(*)::int,
    count(*) filter (where is_overdue)::int,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'progressId', progress_id,
          'questionId', question_id,
          'title', title,
          'canonicalUrl', canonical_url,
          'externalId', external_id,
          'slug', slug,
          'dueAt', due_at,
          'firstSolvedAt', first_solved_at,
          'reps', reps,
          'lapses', lapses,
          'cardState', card_state,
          'stateVersion', state_version,
          'isOverdue', is_overdue,
          'roadmaps', roadmaps
        )
      ),
      '[]'::jsonb
    )
  into v_due_count, v_overdue_count, v_due_items
  from due_base;

  with eligible_new as (
    select distinct on (rq.question_id)
      rq.question_id,
      q.title,
      q.canonical_url,
      q.external_id,
      q.slug,
      r.created_at as roadmap_created_at,
      t.position as topic_pos,
      rq.position as rq_pos,
      rq.id as rq_id
    from public.roadmap_questions rq
    join public.roadmaps r on r.id = rq.roadmap_id and r.user_id = v_uid and r.is_archived = false
    join public.roadmap_topics t on t.id = rq.topic_id
    join public.questions q on q.id = rq.question_id
    left join public.user_question_progress uqp
      on uqp.user_id = v_uid and uqp.question_id = rq.question_id
    where uqp.id is null or (uqp.status = 'active' and uqp.first_solved_at is null)
    order by rq.question_id, r.created_at asc, t.position asc, rq.position asc, rq.id asc
  ),
  ordered_new as (
    select
      en.*,
      (
        select jsonb_agg(
          jsonb_build_object(
            'roadmapId', r2.id,
            'roadmapName', r2.name,
            'topicId', t2.id,
            'topicName', t2.name
          )
          order by r2.created_at asc, t2.position asc
        )
        from public.roadmap_questions rq2
        join public.roadmaps r2 on r2.id = rq2.roadmap_id and r2.user_id = v_uid and r2.is_archived = false
        join public.roadmap_topics t2 on t2.id = rq2.topic_id
        where rq2.question_id = en.question_id
      ) as roadmaps
    from eligible_new en
    order by en.roadmap_created_at asc, en.topic_pos asc, en.rq_pos asc, en.rq_id asc
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'questionId', question_id,
        'title', title,
        'canonicalUrl', canonical_url,
        'externalId', external_id,
        'slug', slug,
        'roadmaps', coalesce(roadmaps, '[]'::jsonb)
      )
    ),
    '[]'::jsonb
  )
  into v_new_items
  from ordered_new;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'reviewId', rh.id,
        'questionId', rh.question_id,
        'title', q.title,
        'rating', rh.rating,
        'eventType', rh.event_type,
        'reviewedAt', rh.reviewed_at,
        'dueAtAfter', rh.due_at_after
      )
      order by rh.reviewed_at desc
    ),
    '[]'::jsonb
  )
  into v_completed_today
  from public.review_history rh
  join public.questions q on q.id = rh.question_id
  where rh.user_id = v_uid
    and rh.reviewed_at >= v_start_of_day
    and rh.reviewed_at < v_end_of_day;

  return jsonb_build_object(
    'localDate', v_local_date,
    'timezone', v_settings.timezone,
    'workloadMode', v_settings.workload_mode,
    'maxNewPerDay', v_settings.max_new_per_day,
    'maxReviewsPerDay', v_settings.max_reviews_per_day,
    'dueCount', v_due_count,
    'overdueCount', v_overdue_count,
    'dueItems', v_due_items,
    'newItems', v_new_items,
    'completedToday', v_completed_today
  );
end;
$$;

create or replace function public.get_analytics(
  p_period     text default '30d',
  p_roadmap_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tz text;
  v_now timestamptz := now();
  v_today date;
  v_start_of_today timestamptz;
  v_period_start timestamptz;
  v_unique_solved int;
  v_reviews_completed int;
  v_due_now int;
  v_overdue int;
  v_current_streak int := 0;
  v_longest_streak int := 0;
  v_weekly_activity jsonb;
  v_rating_dist jsonb;
  v_retention_proxy numeric;
  v_roadmap_progress jsonb;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  select timezone into v_tz from public.user_settings where user_id = v_uid;
  v_tz := coalesce(v_tz, 'UTC');
  v_today := (v_now at time zone v_tz)::date;
  v_start_of_today := v_today::timestamp at time zone v_tz;

  v_period_start := case p_period
    when '7d'  then (v_today - 6)::timestamp at time zone v_tz
    when '30d' then (v_today - 29)::timestamp at time zone v_tz
    when '90d' then (v_today - 89)::timestamp at time zone v_tz
    else '-infinity'::timestamptz
  end;

  select count(distinct question_id)::int into v_unique_solved
  from public.user_question_progress
  where user_id = v_uid
    and first_solved_at is not null
    and (
      p_roadmap_id is null or exists (
        select 1 from public.roadmap_questions rq
        where rq.roadmap_id = p_roadmap_id and rq.question_id = user_question_progress.question_id
      )
    );

  select count(*)::int into v_reviews_completed
  from public.review_history rh
  where rh.user_id = v_uid
    and rh.reviewed_at >= v_period_start
    and rh.reviewed_at <= v_now
    and (
      p_roadmap_id is null or exists (
        select 1 from public.roadmap_questions rq
        where rq.roadmap_id = p_roadmap_id and rq.question_id = rh.question_id
      )
    );

  select
    count(*)::int,
    count(*) filter (where due_at < v_start_of_today)::int
  into v_due_now, v_overdue
  from public.user_question_progress uqp
  where uqp.user_id = v_uid
    and uqp.status = 'active'
    and uqp.due_at is not null
    and uqp.due_at <= v_now;

  -- Streak computation in local calendar days
  with active_days as (
    select distinct (reviewed_at at time zone v_tz)::date as d
    from public.review_history
    where user_id = v_uid
  ),
  grouped as (
    select
      d,
      d - (row_number() over (order by d))::int as grp
    from active_days
  ),
  streaks as (
    select
      min(d) as start_d,
      max(d) as end_d,
      count(*)::int as len
    from grouped
    group by grp
  )
  select
    coalesce((select len from streaks where end_d in (v_today, v_today - 1) order by end_d desc limit 1), 0),
    coalesce((select max(len) from streaks), 0)
  into v_current_streak, v_longest_streak;

  -- Weekly activity (last 7 local days, zero-filled)
  with days as (
    select generate_series(v_today - 6, v_today, interval '1 day')::date as d
  ),
  counts as (
    select
      (reviewed_at at time zone v_tz)::date as d,
      count(*)::int as cnt
    from public.review_history
    where user_id = v_uid
      and reviewed_at >= (v_today - 6)::timestamp at time zone v_tz
    group by 1
  )
  select jsonb_agg(
    jsonb_build_object('date', days.d, 'count', coalesce(counts.cnt, 0))
    order by days.d asc
  )
  into v_weekly_activity
  from days
  left join counts on counts.d = days.d;

  -- Rating distribution & retention proxy
  with ratings as (
    select rating
    from public.review_history rh
    where rh.user_id = v_uid
      and rh.reviewed_at >= v_period_start
      and rh.reviewed_at <= v_now
      and (
        p_roadmap_id is null or exists (
          select 1 from public.roadmap_questions rq
          where rq.roadmap_id = p_roadmap_id and rq.question_id = rh.question_id
        )
      )
  )
  select
    jsonb_build_object(
      '1', count(*) filter (where rating = 1),
      '2', count(*) filter (where rating = 2),
      '3', count(*) filter (where rating = 3),
      '4', count(*) filter (where rating = 4)
    ),
    case
      when count(*) = 0 then null
      else round((count(*) filter (where rating >= 3))::numeric / count(*)::numeric, 4)
    end
  into v_rating_dist, v_retention_proxy
  from ratings;

  -- Roadmap progress
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'roadmapId', r.id,
        'name', r.name,
        'totalQuestions', (
          select count(*)::int from public.roadmap_questions rq where rq.roadmap_id = r.id
        ),
        'solvedQuestions', (
          select count(*)::int
          from public.roadmap_questions rq
          join public.user_question_progress uqp
            on uqp.question_id = rq.question_id and uqp.user_id = v_uid and uqp.first_solved_at is not null
          where rq.roadmap_id = r.id
        )
      )
      order by r.created_at asc
    ),
    '[]'::jsonb
  )
  into v_roadmap_progress
  from public.roadmaps r
  where r.user_id = v_uid and r.is_archived = false;

  return jsonb_build_object(
    'uniqueSolved', v_unique_solved,
    'reviewsCompleted', v_reviews_completed,
    'dueNow', v_due_now,
    'overdue', v_overdue,
    'currentStreak', v_current_streak,
    'longestStreak', v_longest_streak,
    'weeklyActivity', v_weekly_activity,
    'ratingDistribution', v_rating_dist,
    'retentionProxy', v_retention_proxy,
    'roadmapProgress', v_roadmap_progress
  );
end;
$$;
