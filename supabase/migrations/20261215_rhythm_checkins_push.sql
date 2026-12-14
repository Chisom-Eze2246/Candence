-- Daily rhythm, morning check-ins, evening reflections and phone notifications.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste all of this > Run.
-- Safe to run more than once. Run 20261214_phase5.sql first if you have not yet.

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
