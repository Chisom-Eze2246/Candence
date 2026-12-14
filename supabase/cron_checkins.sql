-- Schedules Candence's morning check-in and evening reflection notifications.
-- Run once in Supabase: Dashboard > SQL Editor > New query.
-- BEFORE running: replace PASTE_YOUR_CRON_SECRET_HERE with the same CRON_SECRET you
-- saved in Vercel. Do not commit the edited version anywhere.
-- Every 15 minutes it asks the app to send whatever notifications are due.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('candence-checkins')
where exists (select 1 from cron.job where jobname = 'candence-checkins');

select cron.schedule(
  'candence-checkins',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://candence-app.vercel.app/api/cron/checkins',
    headers := jsonb_build_object(
      'Authorization', 'Bearer PASTE_YOUR_CRON_SECRET_HERE',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
  $$
);

-- To check it is running later:  select * from cron.job_run_details order by start_time desc limit 5;
-- To stop it:                     select cron.unschedule('candence-checkins');
