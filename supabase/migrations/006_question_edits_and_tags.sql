-- 006_question_edits_and_tags.sql
-- Backward-compatible per-roadmap question overrides and tags on public.roadmap_questions.
-- Preserves shared public.questions rows, question_id, progress, review_history, notes, and ordering.

alter table public.roadmap_questions
  add column if not exists custom_title text null
    check (custom_title is null or char_length(btrim(custom_title)) between 1 and 200),
  add column if not exists custom_url text null
    check (custom_url is null or custom_url = '' or custom_url ~ '^https://'),
  add column if not exists tags text[] not null default '{}'
    check (cardinality(tags) <= 20);
