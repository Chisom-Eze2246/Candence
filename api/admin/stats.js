// Admin dashboard data for the owner of Candence: users, activity, AI use and feedback.
//
// Security: the caller must be signed in, and their account ID must be listed in the
// ADMIN_USER_IDS server env var (comma separated). IDs are used instead of emails because
// email sign-ups are not confirmed, so an email address alone does not prove who someone is.
// The service role key never leaves the server.
//
// Server env vars (Vercel): ADMIN_USER_IDS, SUPABASE_SERVICE_ROLE_KEY.

import { cleanEnv, vapidProblem } from '../_lib/vapid.js';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://tvggcdlmnomeotvibzki.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY || 'sb_publishable_hzbVPFQ005i1WhVvHHS07A_xqZZov3J';

const DAY = 86_400_000;

const serviceHeaders = (key) => ({
  apikey: key,
  // New "sb_secret_" keys go in apikey only; legacy service_role JWTs also need Authorization.
  ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }),
  'Content-Type': 'application/json',
});

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

async function getUser(token) {
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** Rows from a table, or null if the table is missing or the request fails. */
async function rows(key, path) {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      headers: serviceHeaders(key),
      signal: AbortSignal.timeout(8000),
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** Exact row count for a table and filter, or null if unavailable. */
async function count(key, table, filter = '') {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*${filter ? `&${filter}` : ''}&limit=1`, {
      method: 'HEAD',
      headers: { ...serviceHeaders(key), Prefer: 'count=exact' },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    const total = (r.headers.get('content-range') || '').split('/')[1];
    return total && total !== '*' ? Number(total) : null;
  } catch {
    return null;
  }
}

/** Every login (up to 10,000), newest first. */
async function listUsers(key) {
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=1000`, {
      headers: serviceHeaders(key),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw new Error(`auth admin ${r.status}`);
    const data = await r.json();
    const users = data.users || [];
    all.push(...users);
    if (users.length < 1000) break;
  }
  return all.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
}

/** Whether phone notifications can be sent: which settings are missing, and any key problem. Never the keys. */
const notificationStatus = () => {
  const publicKey = cleanEnv(process.env.VITE_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY);
  const privateKey = cleanEnv(process.env.VAPID_PRIVATE_KEY);
  const missing = [
    !publicKey && 'VITE_VAPID_PUBLIC_KEY',
    !privateKey && 'VAPID_PRIVATE_KEY',
    !cleanEnv(process.env.CRON_SECRET) && 'CRON_SECRET',
  ].filter(Boolean);
  const problem = publicKey && privateKey ? vapidProblem(publicKey, privateKey) : null;
  return { ok: !missing.length && !problem, missing, problem };
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const user = token ? await getUser(token) : null;
  if (!user?.id) return res.status(401).json({ error: 'Please sign in.' });

  const admins = (process.env.ADMIN_USER_IDS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (!admins.includes(String(user.id).toLowerCase())) {
    // Only ever tells people their own ID, so the owner can add it in Vercel.
    return res.status(403).json({ error: 'not_admin', yourId: user.id, configured: admins.length > 0 });
  }

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY is not set in Vercel.' });

  try {
    const now = Date.now();
    const since7 = new Date(now - 7 * DAY).toISOString();
    const since30Day = isoDay(now - 29 * DAY);

    const [users, onboarded, tasks, tasksDone, goals, habits, checkins, pushSubs, feedbackCount, recentTasks, ai, feedback] =
      await Promise.all([
        listUsers(key),
        count(key, 'profiles', 'onboarding_completed=eq.true'),
        count(key, 'tasks'),
        count(key, 'tasks', 'completed=eq.true'),
        count(key, 'goals'),
        count(key, 'habits'),
        count(key, 'checkins'),
        count(key, 'push_subscriptions'),
        count(key, 'feedback'),
        rows(key, `tasks?select=user_id,created_at&created_at=gte.${encodeURIComponent(since7)}&limit=10000`),
        rows(key, `ai_usage?select=user_id,day,count&day=gte.${since30Day}&limit=10000`),
        rows(key, 'feedback?select=id,kind,message,email,page,status,created_at&order=created_at.desc&limit=30'),
      ]);

    // Sign-ups per day for the last 30 days (UTC days).
    const signupsByDay = {};
    for (let i = 29; i >= 0; i--) signupsByDay[isoDay(now - i * DAY)] = 0;
    for (const u of users) {
      const d = (u.created_at || '').slice(0, 10);
      if (d in signupsByDay) signupsByDay[d]++;
    }

    const aiByDay = {};
    for (const d of Object.keys(signupsByDay)) aiByDay[d] = 0;
    const aiUsersToday = new Set();
    const today = isoDay(now);
    for (const r of ai || []) {
      if (r.day in aiByDay) aiByDay[r.day] += r.count || 0;
      if (r.day === today) aiUsersToday.add(r.user_id);
    }

    const signedIn7 = users.filter((u) => u.last_sign_in_at && u.last_sign_in_at >= since7).length;
    const madeTasks7 = recentTasks ? new Set(recentTasks.map((t) => t.user_id)).size : null;

    return res.status(200).json({
      generatedAt: new Date(now).toISOString(),
      notifications: notificationStatus(),
      totals: {
        users: users.length,
        newUsers7: users.filter((u) => (u.created_at || '') >= since7).length,
        onboarded,
        signedIn7,
        madeTasks7,
        tasks,
        tasksDone,
        goals,
        habits,
        checkins,
        pushSubs,
        feedback: feedbackCount,
        aiToday: aiByDay[today] || 0,
        aiUsersToday: aiUsersToday.size,
      },
      signupsByDay,
      aiByDay,
      recentUsers: users.slice(0, 50).map((u) => ({
        id: u.id,
        email: u.email || '',
        provider: u.app_metadata?.provider || 'email',
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at || null,
      })),
      feedback, // null when the feedback table has not been created yet
    });
  } catch (err) {
    console.error('admin stats failed', err);
    return res.status(500).json({ error: 'Could not load admin data. Check the service role key in Vercel.' });
  }
}
