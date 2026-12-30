-- Task reminders as phone notifications.
-- Run once in Supabase: Dashboard > SQL Editor > New query. Safe to run more than once.

-- 1. Each person can turn task reminders off (Settings > Reminders and check-ins). On by default.
alter table public.profiles
  add column if not exists task_reminders_enabled boolean not null default true;

-- 2. Written only by the notification sender: the day and time a task was last reminded for,
--    e.g. '2026-12-31 09:30'. A task moved to a new day or time gets a new reminder.
alter table public.tasks
  add column if not exists reminder_sent_for text;

-- 3. Lets the sender find today's open tasks with a time quickly.
create index if not exists tasks_reminder_idx
  on public.tasks (due_date, user_id)
  where completed = false and due_time is not null;
