-- 001_core.sql
create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.user_settings (
  user_id             uuid primary key references public.profiles(id) on delete cascade,
  timezone            text not null default 'UTC',
  max_new_per_day     int  not null default 5  check (max_new_per_day between 0 and 100),
  max_reviews_per_day int  not null default 50 check (max_reviews_per_day between 0 and 500),
  workload_mode       text not null default 'standard'
                      check (workload_mode in ('standard','light','bare_minimum')),
  desired_retention   numeric(3,2) not null default 0.90
                      check (desired_retention between 0.70 and 0.98),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tz_valid check (timezone is not null and now() at time zone timezone is not null)
);

create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

create table public.questions (
  id               uuid primary key default gen_random_uuid(),
  platform         text not null default 'leetcode' check (platform = 'leetcode'),
  external_id      text null check (external_id ~ '^[0-9]{1,5}$'),
  slug             text null check (slug ~ '^[a-z0-9-]{1,120}$'),
  title            text not null check (char_length(btrim(title)) between 1 and 200),
  title_normalized text generated always as (lower(btrim(title))) stored,
  canonical_url    text null check (canonical_url ~ '^https://'),
  metadata_source  text not null default 'user_input'
                   check (metadata_source in ('user_input','licensed_dataset','approved_provider')),
  created_by       uuid null references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint shared_rows_are_resolved check (
    (created_by is null  and (slug is not null or external_id is not null)) or
    (created_by is not null and slug is null and external_id is null)
  )
);

create trigger questions_set_updated_at
  before update on public.questions
  for each row execute function public.set_updated_at();

create table public.roadmaps (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  name            text not null check (char_length(btrim(name)) between 1 and 120),
  name_normalized text generated always as (lower(btrim(name))) stored,
  description     text null check (char_length(description) <= 1000),
  is_archived     boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger roadmaps_set_updated_at
  before update on public.roadmaps
  for each row execute function public.set_updated_at();

create table public.roadmap_topics (
  id              uuid primary key default gen_random_uuid(),
  roadmap_id      uuid not null references public.roadmaps(id) on delete cascade,
  name            text not null check (char_length(btrim(name)) between 1 and 120),
  name_normalized text generated always as (lower(btrim(name))) stored,
  position        int  not null check (position >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint topics_roadmap_id_uq unique (roadmap_id, id),
  constraint topics_name_uq unique (roadmap_id, name_normalized),
  constraint topics_position_uq unique (roadmap_id, position) deferrable initially deferred
);

create trigger roadmap_topics_set_updated_at
  before update on public.roadmap_topics
  for each row execute function public.set_updated_at();

create table public.roadmap_questions (
  id          uuid primary key default gen_random_uuid(),
  roadmap_id  uuid not null references public.roadmaps(id) on delete cascade,
  topic_id    uuid not null,
  question_id uuid not null references public.questions(id) on delete restrict,
  position    int  not null check (position >= 0),
  created_at  timestamptz not null default now(),
  constraint rq_topic_belongs_to_roadmap
    foreign key (roadmap_id, topic_id) references public.roadmap_topics(roadmap_id, id) on delete cascade,
  constraint rq_once_per_roadmap unique (roadmap_id, question_id),
  constraint rq_position_uq unique (topic_id, position) deferrable initially deferred
);

create table public.user_question_progress (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles(id) on delete cascade,
  question_id        uuid not null references public.questions(id) on delete restrict,
  status             text not null default 'active' check (status in ('active','suspended')),
  first_solved_at    timestamptz null,
  last_review_at     timestamptz null,
  due_at             timestamptz null,
  reps               int not null default 0 check (reps >= 0),
  lapses             int not null default 0 check (lapses >= 0),
  card_state         text null,
  fsrs_state         jsonb not null default '{}'::jsonb,
  fsrs_lib_version   text not null default '',
  fsrs_model_version text not null default '',
  state_version      int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint uqp_unique unique (user_id, question_id)
);

create trigger uqp_set_updated_at
  before update on public.user_question_progress
  for each row execute function public.set_updated_at();

create table public.review_history (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  progress_id     uuid not null references public.user_question_progress(id) on delete cascade,
  question_id     uuid not null references public.questions(id) on delete restrict,
  event_type      text not null check (event_type in ('initial_solve','review')),
  rating          smallint not null check (rating between 1 and 4),
  reviewed_at     timestamptz not null,
  due_at_after    timestamptz null,
  scheduled_days  numeric(10,4) null,
  elapsed_seconds int null check (elapsed_seconds between 0 and 36000),
  used_hint       boolean not null default false,
  viewed_solution boolean not null default false,
  notes           text null check (char_length(notes) <= 2000),
  revlog          jsonb not null default '{}'::jsonb,
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 128),
  created_at      timestamptz not null default now(),
  constraint rh_idem_uq unique (user_id, idempotency_key)
);

create table public.question_notes (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  body        text not null default '' check (char_length(body) <= 20000),
  updated_at  timestamptz not null default now(),
  primary key (user_id, question_id)
);

create trigger question_notes_set_updated_at
  before update on public.question_notes
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
