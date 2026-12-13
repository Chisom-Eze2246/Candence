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
