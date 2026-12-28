-- 007_allow_duplicate_roadmap_questions.sql
-- 1. Allow the same question to appear multiple times within a roadmap (same or different checkpoints).
--    Preserves global public.questions uniqueness and shared user_question_progress / review_history.
alter table public.roadmap_questions
  drop constraint if exists rq_once_per_roadmap;

-- 2. Membership-ID based reordering so duplicate question_ids in the same checkpoint reorder safely.
create or replace function public.reorder_roadmap_questions(
  p_topic_id        uuid,
  p_membership_ids  uuid[],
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
  from unnest(p_membership_ids) with ordinality as u(membership_id, ord)
  where rq.id = u.membership_id
    and rq.topic_id in (p_topic_id, v_dest_topic);
end;
$$;

revoke all on function public.reorder_roadmap_questions(uuid, uuid[], uuid) from public, anon;
grant execute on function public.reorder_roadmap_questions(uuid, uuid[], uuid) to authenticated;
