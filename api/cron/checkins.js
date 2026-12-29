// Vercel function: GET or POST /api/cron/checkins
// Called every 15 minutes by a scheduled job in Supabase (pg_cron, see supabase/cron_checkins.sql).
// Sends each user's morning check-in and evening reflection notification at their local time,
// once per day, to every device they turned notifications on for.
//
// Server env vars (Vercel): CRON_SECRET, SUPABASE_SERVICE_ROLE_KEY, VITE_VAPID_PUBLIC_KEY,
// VAPID_PRIVATE_KEY, optional VAPID_SUBJECT and APP_URL.

import { createECDH, createHash, timingSafeEqual } from 'node:crypto';
import webpush from 'web-push';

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

/** Env values pasted with spaces, new lines or quotes around them still work. */
const cleanEnv = (v) => String(v || '').trim().replace(/^["']+|["']+$/g, '').trim();

/** VAPID subject must be a URL or mailto:. Accept a bare email too. */
const vapidSubject = () => {
  const s = cleanEnv(process.env.VAPID_SUBJECT);
  if (!s) return APP_URL;
  if (/^(https?:|mailto:)/i.test(s)) return s;
  return s.includes('@') ? `mailto:${s}` : APP_URL;
};

/**
 * Explains what is wrong with the VAPID key pair, without revealing either key:
 * wrong format, wrong length, or a private key that doesn't belong to the public key.
 */
const vapidProblem = (publicKey, privateKey) => {
  const b64 = /^[A-Za-z0-9_-]+$/;
  if (!b64.test(publicKey)) return 'VITE_VAPID_PUBLIC_KEY has characters a key cannot have (check for spaces or "=").';
  if (!b64.test(privateKey)) return 'VAPID_PRIVATE_KEY has characters a key cannot have (check for spaces or "=").';
  const pub = Buffer.from(publicKey, 'base64url');
  const priv = Buffer.from(privateKey, 'base64url');
  if (pub.length !== 65) return 'VITE_VAPID_PUBLIC_KEY is the wrong length. It should be the public key (about 87 characters).';
  if (priv.length !== 32) {
    return priv.length === 65
      ? 'VAPID_PRIVATE_KEY looks like the public key. Paste the private key (about 43 characters).'
      : 'VAPID_PRIVATE_KEY is the wrong length. It should be the private key (about 43 characters).';
  }
  try {
    const ecdh = createECDH('prime256v1');
    ecdh.setPrivateKey(priv);
    if (!ecdh.getPublicKey().equals(pub)) {
      return 'VAPID_PRIVATE_KEY and VITE_VAPID_PUBLIC_KEY are from different key pairs. Use both halves of the same pair.';
    }
  } catch {
    return 'VAPID_PRIVATE_KEY is not a valid key.';
  }
  return null;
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
    webpush.setVapidDetails(vapidSubject(), publicKey, privateKey);
  } catch (err) {
    // web-push messages describe the format problem and never include the key itself.
    return res.status(503).json({ error: 'Notification keys are not valid.', problem: String(err?.message || err) });
  }

  const result = { checked: 0, sent: 0, removed: 0, failed: 0 };
  try {
    const subs = await rest('push_subscriptions?select=endpoint,user_id,p256dh,auth', serviceKey);
    if (!subs?.length) return res.status(200).json(result);
    const userIds = [...new Set(subs.map((s) => s.user_id))];

    const profiles = await rest(
      `profiles?select=id,full_name,timezone,wake_time,morning_checkin_time,evening_reflection_time,` +
        `morning_checkin_enabled,evening_reflection_enabled,last_morning_push,last_evening_push&id=in.${inList(userIds)}`,
      serviceKey,
    );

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

      for (const sub of subs.filter((s) => s.user_id === profile.id)) {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify(message),
            { TTL: 60 * 60 * 3, urgency: 'normal' },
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
    }
    return res.status(200).json(result);
  } catch (err) {
    console.error('Check-in notifications failed:', err.message);
    return res.status(500).json({ error: 'Check-in notifications failed.', detail: String(err?.message || err).slice(0, 200), ...result });
  }
}
