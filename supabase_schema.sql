-- Candence database schema (Supabase / Postgres).
-- Rebuilt from the columns the app reads and writes. Safe to run on an existing
-- project: every statement is "if not exists" / idempotent. Run it in the
-- Supabase dashboard: SQL Editor > New query > paste > Run.
--
-- Ids are text because the app creates them in the browser (e.g. "task-1734...").

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  onboarding_completed boolean not null default false,
  primary_focus text,
  preferred_energy text check (preferred_energy in ('high', 'medium', 'low')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.goals (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text default '',
  category text default 'career',
  progress integer not null default 0,
  target_date date,
  color text default '#421d24',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.milestones (
  id text primary key,
  goal_id text not null references public.goals (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  completed boolean not null default false,
  target_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id text references public.goals (id) on delete set null,
  title text not null,
  energy text default 'medium',
  time text default '09:00',
  duration_minutes integer default 30,
  completed boolean not null default false,
  category text default 'work',
  notes text,
  due_date date,
  due_time text,
  priority text default 'medium',
  status text default 'pending',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.habits (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  streak integer not null default 0,
  best_streak integer not null default 0,
  target_per_week integer not null default 7,
  category text,
  icon text,
  completed_dates text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  email text not null,
  role text,
  created_at timestamptz not null default now()
);

create index if not exists tasks_user_idx on public.tasks (user_id);
create index if not exists goals_user_idx on public.goals (user_id);
create index if not exists milestones_user_idx on public.milestones (user_id);
create index if not exists habits_user_idx on public.habits (user_id);

-- Row-Level Security: each user can only see and change their own rows.
alter table public.profiles enable row level security;
alter table public.goals enable row level security;
alter table public.milestones enable row level security;
alter table public.tasks enable row level security;
alter table public.habits enable row level security;
alter table public.waitlist enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "own goals" on public.goals;
create policy "own goals" on public.goals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own milestones" on public.milestones;
create policy "own milestones" on public.milestones
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own tasks" on public.tasks;
create policy "own tasks" on public.tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own habits" on public.habits;
create policy "own habits" on public.habits
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Anyone (even signed out) may join the waitlist, but nobody can read it from the app.
drop policy if exists "anyone can join waitlist" on public.waitlist;
create policy "anyone can join waitlist" on public.waitlist
  for insert to anon, authenticated with check (true);

-- Daily AI usage limit (added in Phase 5; see supabase/migrations/20261214_phase5.sql).
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  count integer not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
drop policy if exists "read own ai usage" on public.ai_usage;
create policy "read own ai usage" on public.ai_usage
  for select using (auth.uid() = user_id);

create or replace function public.consume_ai_credit()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  new_count integer;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  insert into public.ai_usage (user_id, day, count)
  values (uid, current_date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count into new_count;
  return new_count;
end;
$$;
revoke all on function public.consume_ai_credit() from public, anon;
grant execute on function public.consume_ai_credit() to authenticated;

-- Daily rhythm, check-ins and push subscriptions (see supabase/migrations/20261215_rhythm_checkins_push.sql).
-- 1. Daily rhythm settings on each profile.
alter table public.profiles
  add column if not exists tour_completed boolean not null default false,
  add column if not exists wake_time text,
  add column if not exists sleep_time text,
  add column if not exists morning_checkin_time text,
  add column if not exists evening_reflection_time text,
  add column if not exists morning_checkin_enabled boolean not null default true,
  add column if not exists evening_reflection_enabled boolean not null default true,
  add column if not exists timezone text,
  -- Written only by the notification sender, so nobody gets the same alert twice a day.
  add column if not exists last_morning_push date,
  add column if not exists last_evening_push date;

-- 2. Check-ins: one morning and one evening entry per user per day.
create table if not exists public.checkins (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('morning', 'evening')),
  day date not null,
  energy text check (energy in ('high', 'medium', 'low')),
  mood smallint check (mood between 1 and 5),
  intention text,
  priorities text[],
  wins text,
  reflection text,
  created_at timestamptz not null default now(),
  unique (user_id, kind, day)
);
create index if not exists checkins_user_day_idx on public.checkins (user_id, day);

alter table public.checkins enable row level security;
drop policy if exists "own checkins" on public.checkins;
create policy "own checkins" on public.checkins
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Coach chat history (migration 20261230).
create table if not exists public.chat_messages (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  sender text not null check (sender in ('user', 'assistant')),
  text text not null check (char_length(text) between 1 and 8000),
  suggestions text[],
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_user_created_idx on public.chat_messages (user_id, created_at desc);

-- Each person can read, add and remove only their own messages.
alter table public.chat_messages enable row level security;
drop policy if exists "own chat messages" on public.chat_messages;
create policy "own chat messages" on public.chat_messages
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3. Phone and browser push subscriptions, one row per device.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
drop policy if exists "own push subscriptions" on public.push_subscriptions;
create policy "own push subscriptions" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- Feedback (supabase/migrations/20261216_feedback.sql) ----------
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text,
  kind text not null check (kind in ('problem', 'idea', 'other')),
  message text not null check (char_length(message) between 3 and 2000),
  page text,
  device text,
  app_version text,
  status text not null default 'new',
  created_at timestamptz not null default now()
);
create index if not exists feedback_created_idx on public.feedback (created_at desc);

-- Signed-in users can send feedback as themselves. Nobody can read it from the app;
-- you read it in the Supabase dashboard.
alter table public.feedback enable row level security;
drop policy if exists "send own feedback" on public.feedback;
create policy "send own feedback" on public.feedback
  for insert to authenticated with check (auth.uid() = user_id);

-- At most 10 reports per person per hour, so the table can't be flooded.
create or replace function public.feedback_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.feedback
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Too much feedback in the last hour. Please try again later.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists feedback_rate_limit on public.feedback;
create trigger feedback_rate_limit before insert on public.feedback
  for each row execute function public.feedback_rate_limit();

-- ---------- Feedback emails (supabase/migrations/20261217_feedback_email.sql) ----------
-- Not repeated here because it needs your CRON_SECRET pasted in: run that file on its own.

-- ---------- Account deletion (supabase/migrations/20261218_delete_account.sql) ----------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  uemail text;
  t text;
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select email into uemail from auth.users where id = uid;

  -- Children first (milestones point at goals, tasks may point at goals).
  foreach t in array array[
    'milestones', 'tasks', 'goals', 'habits', 'checkins',
    'push_subscriptions', 'ai_usage', 'feedback', 'chat_messages'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('delete from public.%I where user_id = $1', t) using uid;
    end if;
  end loop;

  if to_regclass('public.profiles') is not null then
    delete from public.profiles where id = uid;
  end if;

  -- Past waitlist signups are keyed by email, not by account.
  if uemail is not null and to_regclass('public.waitlist') is not null then
    execute 'delete from public.waitlist where lower(email) = lower($1)' using uemail;
  end if;

  -- Finally the login itself (also ends every session for this account).
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Task reminders as phone notifications (see supabase/migrations/20261231_task_reminders.sql).
alter table public.profiles
  add column if not exists task_reminders_enabled boolean not null default true;
alter table public.tasks
  add column if not exists reminder_sent_for text;
create index if not exists tasks_reminder_idx
  on public.tasks (due_date, user_id)
  where completed = false and due_time is not null;
