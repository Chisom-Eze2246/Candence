// Vercel function: GET or POST /api/cron/checkins
// Called every 15 minutes by a scheduled job in Supabase (pg_cron, see supabase/cron_checkins.sql).
// Sends each user's morning check-in and evening reflection notification at their local time,
// once per day, and a reminder shortly before each task that has a time, to every device they
// turned notifications on for.
//
// Server env vars (Vercel): CRON_SECRET, SUPABASE_SERVICE_ROLE_KEY, VITE_VAPID_PUBLIC_KEY,
// VAPID_PRIVATE_KEY, optional VAPID_SUBJECT and APP_URL.

import { createHash, timingSafeEqual } from 'node:crypto';
import webpush from 'web-push';
import { cleanEnv, vapidProblem, vapidSubject } from '../_lib/vapid.js';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://tvggcdlmnomeotvibzki.supabase.co';
const APP_URL = process.env.APP_URL || 'https://candence-app.vercel.app';
/** Send when the local time is within this many minutes after the chosen time. */
const SEND_WINDOW_MIN = 90;

const toMinutes = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  return Number.isFinite(h) ? h * 60 + (m || 0) : null;
};
const fmt = (mins) => {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** The user's local date ("YYYY-MM-DD") and minutes since midnight. */
export function localNow(timezone, now = new Date()) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now);
  } catch {
    return localNow('UTC', now);
  }
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** Which notification (if any) is due for this profile right now. */
export function dueKind(profile, local) {
  const inWindow = (time) => {
    const t = toMinutes(time);
    if (t === null) return false;
    const diff = (local.minutes - t + 1440) % 1440;
    return diff < SEND_WINDOW_MIN;
  };
  if (
    profile.morning_checkin_enabled !== false &&
    profile.last_morning_push !== local.date &&
    inWindow(profile.morning_checkin_time || '07:30')
  ) return 'morning';
  if (
    profile.evening_reflection_enabled !== false &&
    profile.last_evening_push !== local.date &&
    inWindow(profile.evening_reflection_time || '21:30')
  ) return 'evening';
  return null;
}

/** Remind from this many minutes before a task's time until this many minutes after it.
 *  The window is wider than the 15-minute schedule, so every task gets one chance. */
const TASK_BEFORE_MIN = 20;
const TASK_AFTER_MIN = 10;
/** At most this many task alerts per person per run, so a busy hour is not a wall of buzzes. */
const TASK_ALERTS_PER_RUN = 3;

/** Minutes from now until the task's time, if it is inside the reminder window, else null. */
export function taskReminderOffset(task, local) {
  if (task.completed || !task.due_time || task.due_date !== local.date) return null;
  const due = toMinutes(task.due_time);
  if (due === null) return null;
  const diff = due - local.minutes;
  return diff <= TASK_BEFORE_MIN && diff >= -TASK_AFTER_MIN ? diff : null;
}

/** The value saved on a task once reminded. A task moved to a new day or time is reminded again. */
export const reminderKey = (task) => `${task.due_date} ${String(task.due_time).slice(0, 5)}`;

export function taskMessage(task, diff) {
  const time = String(task.due_time).slice(0, 5);
  const title = String(task.title || 'Your task').slice(0, 80);
  const when = diff > 0 ? `Starts in ${diff} min` : diff === 0 ? 'Starting now' : `Was due at ${time}`;
  return {
    title: `Coming up: ${title}`,
    body: diff >= 0 ? `${when} · ${time}` : when,
    url: '/',
    tag: `candence-task-${task.id}`,
    renotify: false,
  };
}

/** Notification text, tuned to the time of day and the user's own day. */
export function buildMessage(kind, profile, stats) {
  const name = (profile.full_name || '').split(' ')[0] || 'there';
  if (kind === 'morning') {
    const wake = toMinutes(profile.wake_time || '07:00');
    const focus = `${fmt(wake + 120)} to ${fmt(wake + 300)}`;
    const tasks = stats.total === 0
      ? 'Pick one thing that would make today great.'
      : `You have ${stats.total} task${stats.total === 1 ? '' : 's'} today. Choose your top 3.`;
    return {
      title: `Good morning, ${name}`,
      body: `Your focus window is ${focus}. ${tasks}`,
      url: '/?checkin=morning',
      tag: 'candence-morning',
    };
  }
  const done = stats.total > 0 ? `You finished ${stats.done} of ${stats.total} tasks today. ` : '';
  return {
    title: `Time to wind down, ${name}`,
    body: `${done}Take 2 minutes to reflect and set up tomorrow.`,
    url: '/?checkin=evening',
    tag: 'candence-evening',
  };
}

const serviceHeaders = (key) => ({
  apikey: key,
  // New "sb_secret_" keys go in apikey only; legacy service_role JWTs also need Authorization.
  ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }),
  'Content-Type': 'application/json',
});

async function rest(path, key, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...options, headers: { ...serviceHeaders(key), ...options.headers } });
  if (!res.ok) throw new Error(`Supabase ${path.split('?')[0]} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.status === 204 ? null : res.json().catch(() => null);
}

const inList = (values) => `(${values.map((v) => `"${String(v).replace(/"/g, '')}"`).join(',')})`;

/** Compare secrets in constant time, so response timing reveals nothing about the secret. */
const sameSecret = (given, expected) => {
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
};


export default async function handler(req, res) {
  const secret = cleanEnv(process.env.CRON_SECRET);
  const auth = req.headers.authorization || '';
  if (!secret || !sameSecret(auth, `Bearer ${secret}`)) return res.status(401).json({ error: 'Unauthorized' });

  const serviceKey = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const publicKey = cleanEnv(process.env.VITE_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY);
  const privateKey = cleanEnv(process.env.VAPID_PRIVATE_KEY);
  const missing = [
    !serviceKey && 'SUPABASE_SERVICE_ROLE_KEY',
    !publicKey && 'VITE_VAPID_PUBLIC_KEY',
    !privateKey && 'VAPID_PRIVATE_KEY',
  ].filter(Boolean);
  if (missing.length) return res.status(503).json({ error: 'Notifications are not configured.', missing });
  const keyProblem = vapidProblem(publicKey, privateKey);
  if (keyProblem) return res.status(503).json({ error: 'Notification keys are not valid.', problem: keyProblem });
  try {
    webpush.setVapidDetails(vapidSubject(APP_URL), publicKey, privateKey);
  } catch (err) {
    // web-push messages describe the format problem and never include the key itself.
    return res.status(503).json({ error: 'Notification keys are not valid.', problem: String(err?.message || err) });
  }

  const result = { checked: 0, sent: 0, removed: 0, failed: 0, taskReminders: 0 };

  /** Send one message to every device of one person. */
  const sendTo = async (subs, userId, message, ttl) => {
    for (const sub of subs.filter((s) => s.user_id === userId)) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(message),
          { TTL: ttl, urgency: 'normal' },
        );
        result.sent++;
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          // The device unsubscribed or the browser was reset: forget it.
          await rest(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, serviceKey, { method: 'DELETE' });
          result.removed++;
        } else {
          console.warn('Push failed:', err.statusCode, err.body || err.message);
          result.failed++;
        }
      }
    }
  };

  /** Remind each person about tasks whose time is coming up, once per task and time. */
  const sendTaskReminders = async (profiles, subs) => {
    const people = profiles
      .filter((p) => p.task_reminders_enabled !== false)
      .map((p) => ({ profile: p, local: localNow(p.timezone) }));
    if (people.length === 0) return;
    const dates = [...new Set(people.map((x) => x.local.date))];
    let tasks;
    try {
      tasks = await rest(
        `tasks?select=id,user_id,title,due_date,due_time,completed,reminder_sent_for` +
          `&user_id=in.${inList(people.map((x) => x.profile.id))}&completed=eq.false` +
          `&due_date=in.${inList(dates)}&due_time=not.is.null`,
        serviceKey,
      );
    } catch (err) {
      // Most likely the reminder_sent_for column is not added yet: check-ins still go out.
      result.taskReminderError = String(err?.message || err).slice(0, 200);
      return;
    }
    for (const { profile, local } of people) {
      const dueNow = (tasks || [])
        .filter((t) => t.user_id === profile.id && t.reminder_sent_for !== reminderKey(t))
        .map((t) => ({ task: t, diff: taskReminderOffset(t, local) }))
        .filter((x) => x.diff !== null)
        .sort((a, b) => a.diff - b.diff)
        .slice(0, TASK_ALERTS_PER_RUN);
      for (const { task, diff } of dueNow) {
        // Claim the reminder first, only if no other run did, so it is never sent twice.
        const key = reminderKey(task);
        const claimed = await rest(
          `tasks?id=eq.${encodeURIComponent(task.id)}&user_id=eq.${profile.id}` +
            `&or=(reminder_sent_for.is.null,reminder_sent_for.neq.${encodeURIComponent(`"${key}"`)})`,
          serviceKey,
          { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ reminder_sent_for: key }) },
        );
        if (!claimed?.length) continue;
        result.taskReminders++;
        await sendTo(subs, profile.id, taskMessage(task, diff), 60 * 30);
      }
    }
  };

  try {
    const subs = await rest('push_subscriptions?select=endpoint,user_id,p256dh,auth', serviceKey);
    if (!subs?.length) return res.status(200).json(result);
    const userIds = [...new Set(subs.map((s) => s.user_id))];

    // "*" so this still works before newer columns (like task_reminders_enabled) exist.
    const profiles = await rest(`profiles?select=*&id=in.${inList(userIds)}`, serviceKey);

    await sendTaskReminders(profiles || [], subs);

    const due = [];
    for (const p of profiles || []) {
      result.checked++;
      const local = localNow(p.timezone);
      const kind = dueKind(p, local);
      if (kind) due.push({ profile: p, kind, local });
    }
    if (due.length === 0) return res.status(200).json(result);

    const dueIds = due.map((d) => d.profile.id);
    const dates = [...new Set(due.map((d) => d.local.date))];
    const [tasks, checkins] = await Promise.all([
      rest(`tasks?select=user_id,due_date,completed&user_id=in.${inList(dueIds)}&due_date=in.${inList(dates)}`, serviceKey),
      rest(`checkins?select=user_id,kind,day&user_id=in.${inList(dueIds)}&day=in.${inList(dates)}`, serviceKey),
    ]);

    for (const { profile, kind, local } of due) {
      // Mark first so a slow or failing send never causes repeats.
      await rest(`profiles?id=eq.${profile.id}`, serviceKey, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify(kind === 'morning' ? { last_morning_push: local.date } : { last_evening_push: local.date }),
      });
      const alreadyDone = (checkins || []).some((c) => c.user_id === profile.id && c.kind === kind && c.day === local.date);
      if (alreadyDone) continue;

      const mine = (tasks || []).filter((t) => t.user_id === profile.id && t.due_date === local.date);
      const message = buildMessage(kind, profile, { total: mine.length, done: mine.filter((t) => t.completed).length });
      await sendTo(subs, profile.id, message, 60 * 60 * 3);
    }
    return res.status(200).json(result);
  } catch (err) {
    console.error('Notifications failed:', err.message);
    return res.status(500).json({ error: 'Check-in notifications failed.', detail: String(err?.message || err).slice(0, 200), ...result });
  }
}
