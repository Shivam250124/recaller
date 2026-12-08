-- 004_indexes.sql
create unique index questions_platform_external_id_uq
  on public.questions(platform, external_id) where external_id is not null;

create unique index questions_platform_slug_uq
  on public.questions(platform, slug) where slug is not null;

create unique index questions_private_title_uq
  on public.questions(platform, created_by, title_normalized) where created_by is not null;

create unique index roadmaps_user_name_uq
  on public.roadmaps(user_id, name_normalized) where is_archived = false;

create index roadmaps_user_idx
  on public.roadmaps(user_id) where is_archived = false;

create index rq_roadmap_idx
  on public.roadmap_questions(roadmap_id);

create index rq_question_idx
  on public.roadmap_questions(question_id);

create index uqp_due_idx
  on public.user_question_progress(user_id, due_at)
  where status = 'active' and due_at is not null;

create index rh_user_time_idx
  on public.review_history(user_id, reviewed_at desc);

create index rh_progress_time_idx
  on public.review_history(progress_id, reviewed_at desc);
