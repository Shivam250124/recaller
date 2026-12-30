-- 008_daily_queue_roadmap_metadata.sql
-- Include per-roadmap metadata (membershipId, customTitle, customUrl, tags, roadmapNumber)
-- in get_daily_queue so Today's Tasks (Review, New Questions, Bare Minimum, Completed Today)
-- display the exact same question title, URL, tags, and sequential roadmap number as RoadmapDetailPage.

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

  with roadmap_numbered as (
    select
      rq.id as membership_id,
      rq.roadmap_id,
      r.name as roadmap_name,
      r.created_at as roadmap_created_at,
      rq.topic_id,
      t.name as topic_name,
      t.position as topic_pos,
      rq.question_id,
      rq.position as rq_pos,
      rq.custom_title,
      rq.custom_url,
      coalesce(rq.tags, '{}') as tags,
      row_number() over (
        partition by rq.roadmap_id
        order by t.position asc, rq.position asc, rq.id asc
      )::int as roadmap_number
    from public.roadmap_questions rq
    join public.roadmaps r on r.id = rq.roadmap_id and r.user_id = v_uid and r.is_archived = false
    join public.roadmap_topics t on t.id = rq.topic_id
  ),
  roadmaps_for_q as (
    select
      rn.question_id,
      jsonb_agg(
        jsonb_build_object(
          'membershipId', rn.membership_id,
          'roadmapId', rn.roadmap_id,
          'roadmapName', rn.roadmap_name,
          'topicId', rn.topic_id,
          'topicName', rn.topic_name,
          'customTitle', rn.custom_title,
          'customUrl', rn.custom_url,
          'tags', rn.tags,
          'roadmapNumber', rn.roadmap_number
        )
        order by rn.roadmap_created_at asc, rn.topic_pos asc, rn.rq_pos asc, rn.membership_id asc
      ) as roadmaps
    from roadmap_numbered rn
    group by rn.question_id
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

  with roadmap_numbered as (
    select
      rq.id as membership_id,
      rq.roadmap_id,
      r.name as roadmap_name,
      r.created_at as roadmap_created_at,
      rq.topic_id,
      t.name as topic_name,
      t.position as topic_pos,
      rq.question_id,
      rq.position as rq_pos,
      rq.custom_title,
      rq.custom_url,
      coalesce(rq.tags, '{}') as tags,
      row_number() over (
        partition by rq.roadmap_id
        order by t.position asc, rq.position asc, rq.id asc
      )::int as roadmap_number
    from public.roadmap_questions rq
    join public.roadmaps r on r.id = rq.roadmap_id and r.user_id = v_uid and r.is_archived = false
    join public.roadmap_topics t on t.id = rq.topic_id
  ),
  eligible_new as (
    select distinct on (rn.question_id)
      rn.question_id,
      q.title,
      q.canonical_url,
      q.external_id,
      q.slug,
      rn.roadmap_created_at,
      rn.topic_pos,
      rn.rq_pos,
      rn.membership_id as rq_id
    from roadmap_numbered rn
    join public.questions q on q.id = rn.question_id
    left join public.user_question_progress uqp
      on uqp.user_id = v_uid and uqp.question_id = rn.question_id
    where uqp.id is null or (uqp.status = 'active' and uqp.first_solved_at is null)
    order by rn.question_id, rn.roadmap_created_at asc, rn.topic_pos asc, rn.rq_pos asc, rn.membership_id asc
  ),
  ordered_new as (
    select
      en.*,
      (
        select jsonb_agg(
          jsonb_build_object(
            'membershipId', rn2.membership_id,
            'roadmapId', rn2.roadmap_id,
            'roadmapName', rn2.roadmap_name,
            'topicId', rn2.topic_id,
            'topicName', rn2.topic_name,
            'customTitle', rn2.custom_title,
            'customUrl', rn2.custom_url,
            'tags', rn2.tags,
            'roadmapNumber', rn2.roadmap_number
          )
          order by rn2.roadmap_created_at asc, rn2.topic_pos asc, rn2.rq_pos asc, rn2.membership_id asc
        )
        from roadmap_numbered rn2
        where rn2.question_id = en.question_id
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

  with roadmap_numbered as (
    select
      rq.id as membership_id,
      rq.roadmap_id,
      r.name as roadmap_name,
      r.created_at as roadmap_created_at,
      rq.topic_id,
      t.name as topic_name,
      t.position as topic_pos,
      rq.question_id,
      rq.position as rq_pos,
      rq.custom_title,
      rq.custom_url,
      coalesce(rq.tags, '{}') as tags,
      row_number() over (
        partition by rq.roadmap_id
        order by t.position asc, rq.position asc, rq.id asc
      )::int as roadmap_number
    from public.roadmap_questions rq
    join public.roadmaps r on r.id = rq.roadmap_id and r.user_id = v_uid and r.is_archived = false
    join public.roadmap_topics t on t.id = rq.topic_id
  ),
  roadmaps_for_q as (
    select
      rn.question_id,
      jsonb_agg(
        jsonb_build_object(
          'membershipId', rn.membership_id,
          'roadmapId', rn.roadmap_id,
          'roadmapName', rn.roadmap_name,
          'topicId', rn.topic_id,
          'topicName', rn.topic_name,
          'customTitle', rn.custom_title,
          'customUrl', rn.custom_url,
          'tags', rn.tags,
          'roadmapNumber', rn.roadmap_number
        )
        order by rn.roadmap_created_at asc, rn.topic_pos asc, rn.rq_pos asc, rn.membership_id asc
      ) as roadmaps
    from roadmap_numbered rn
    group by rn.question_id
  )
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
          'dueAtAfter', rh.due_at_after,
          'roadmaps', coalesce(rfq.roadmaps, '[]'::jsonb)
        )
        order by rh.reviewed_at desc
      ),
      '[]'::jsonb
    )
  into v_new_done_today, v_reviews_done_today, v_completed_today
  from public.review_history rh
  join public.questions q on q.id = rh.question_id
  left join roadmaps_for_q rfq on rfq.question_id = rh.question_id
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
