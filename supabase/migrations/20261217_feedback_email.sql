-- Emails you each new feedback report.
-- Run once in Supabase: Dashboard > SQL Editor > New query.
-- BEFORE running: replace PASTE_YOUR_CRON_SECRET_HERE with the same CRON_SECRET you saved in
-- Vercel. Do not commit the edited version anywhere.
-- Needs 20261216_feedback.sql first. Safe to run more than once.
-- The app's server then sends the email (Vercel env vars RESEND_API_KEY and FEEDBACK_EMAIL).

create extension if not exists pg_net;

create or replace function public.feedback_email_notify()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  -- Queued in the background: saving the report never waits for, or fails because of, the email.
  perform net.http_post(
    url := 'https://candence-app.vercel.app/api/feedback-notify',
    headers := jsonb_build_object(
      'Authorization', 'Bearer PASTE_YOUR_CRON_SECRET_HERE',
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object('record', to_jsonb(new))
  );
  return new;
exception when others then
  return new;
end;
$$;

revoke all on function public.feedback_email_notify() from public, anon, authenticated;

drop trigger if exists feedback_email_notify on public.feedback;
create trigger feedback_email_notify after insert on public.feedback
  for each row execute function public.feedback_email_notify();

-- To check emails are being sent:
--   select status_code, content, created from net._http_response order by created desc limit 5;
-- To stop the emails:
--   drop trigger if exists feedback_email_notify on public.feedback;
