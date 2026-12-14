-- Phase 5: daily AI usage limit and habit cloud sync.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste all of this > Run.
-- Safe to run more than once. The app keeps working if this has not been run yet
-- (no AI limit, habit check-ins stay on the device).

-- 1. Habit check-ins: store the dates each habit was done.
alter table public.habits
  add column if not exists completed_dates text[] not null default '{}';

-- Deleting habits needs a delete rule if the habits table only had insert/update rules.
drop policy if exists "own habits" on public.habits;
create policy "own habits" on public.habits
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 2. AI usage: one row per user per day (UTC).
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  count integer not null default 0,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;

-- Users can see their own usage but cannot change it directly.
drop policy if exists "read own ai usage" on public.ai_usage;
create policy "read own ai usage" on public.ai_usage
  for select using (auth.uid() = user_id);

-- Called by /api/plan with the signed-in user's token. Adds one to today's count
-- and returns the new total. Runs with owner rights so it can write the row.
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
