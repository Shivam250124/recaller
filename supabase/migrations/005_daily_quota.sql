-- 005_daily_quota.sql
-- Include newDoneToday and reviewsDoneToday in get_daily_queue so daily caps count down as items are completed.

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
  v_new_done_today int := 0;
  v_reviews_done_today int := 0;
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

  select
    count(*) filter (where rh.event_type = 'initial_solve')::int,
    count(*) filter (where rh.event_type = 'review')::int,
    coalesce(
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
  into v_new_done_today, v_reviews_done_today, v_completed_today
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
    'newDoneToday', v_new_done_today,
    'reviewsDoneToday', v_reviews_done_today,
    'dueItems', v_due_items,
    'newItems', v_new_items,
    'completedToday', v_completed_today
  );
end;
$$;
