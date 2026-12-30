-- Coach chat history in the cloud, so conversations follow the person to every device.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste all of this > Run.
-- Safe to run more than once. Deleting an account removes its messages (on delete cascade).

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
