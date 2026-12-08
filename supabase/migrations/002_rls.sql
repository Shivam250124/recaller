-- 002_rls.sql
alter table public.profiles               enable row level security;
alter table public.user_settings          enable row level security;
alter table public.questions              enable row level security;
alter table public.roadmaps               enable row level security;
alter table public.roadmap_topics         enable row level security;
alter table public.roadmap_questions      enable row level security;
alter table public.user_question_progress enable row level security;
alter table public.review_history         enable row level security;
alter table public.question_notes         enable row level security;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- user_settings
create policy user_settings_select on public.user_settings for select to authenticated
  using (user_id = (select auth.uid()));
create policy user_settings_update on public.user_settings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- roadmaps
create policy roadmaps_select on public.roadmaps for select to authenticated
  using (user_id = (select auth.uid()));
create policy roadmaps_insert on public.roadmaps for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy roadmaps_update on public.roadmaps for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy roadmaps_delete on public.roadmaps for delete to authenticated
  using (user_id = (select auth.uid()));

-- roadmap_topics
create policy topics_all on public.roadmap_topics for all to authenticated
  using (
    exists (
      select 1 from public.roadmaps r
      where r.id = roadmap_topics.roadmap_id and r.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.roadmaps r
      where r.id = roadmap_topics.roadmap_id and r.user_id = (select auth.uid())
    )
  );

-- roadmap_questions
create policy rq_all on public.roadmap_questions for all to authenticated
  using (
    exists (
      select 1 from public.roadmaps r
      where r.id = roadmap_questions.roadmap_id and r.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.roadmaps r
      where r.id = roadmap_questions.roadmap_id and r.user_id = (select auth.uid())
    )
  );

-- questions: shared rows readable by all authenticated; private rows only by owner
create policy questions_select on public.questions for select to authenticated
  using (created_by is null or created_by = (select auth.uid()));
create policy questions_update_private on public.questions for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));

-- question_notes
create policy qn_select on public.question_notes for select to authenticated
  using (user_id = (select auth.uid()));
create policy qn_insert on public.question_notes for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy qn_update on public.question_notes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy qn_delete on public.question_notes for delete to authenticated
  using (user_id = (select auth.uid()));

-- Scheduler tables: READ ONLY for the client (except status column on progress)
create policy uqp_select on public.user_question_progress for select to authenticated
  using (user_id = (select auth.uid()));
create policy uqp_update_status on public.user_question_progress for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy rh_select on public.review_history for select to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update, delete on public.user_question_progress from authenticated;
revoke insert, update, delete on public.review_history         from authenticated;
grant  update (status) on public.user_question_progress to authenticated;
