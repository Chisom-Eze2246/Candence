-- Feedback and problem reports sent from the app ("Send feedback").
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste all of this > Run.
-- Safe to run more than once. Read reports in Table Editor > feedback.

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
