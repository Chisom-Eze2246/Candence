-- Candence: let a signed-in person permanently delete their own account and data.
-- Run once in the Supabase SQL Editor (click "Run", not "Run selected"). Safe to run again.
--
-- The app calls this from Settings > Delete Account. It removes every row that belongs to
-- the caller, then the login itself. It deletes table by table instead of relying on
-- "on delete cascade", because the older tables were created before this repository existed.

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
    'push_subscriptions', 'ai_usage', 'feedback'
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

-- Check it exists:
--   select proname from pg_proc where proname = 'delete_my_account';
