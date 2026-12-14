// Vercel serverless function: POST /api/plan
// Turns a user's prompt into a reviewable plan using Google Gemini.
// The API key lives only in the server environment (GEMINI_API_KEY), never in the browser.
// If Gemini fails, it returns 503 and the browser uses its built-in fallback planner.
// Only signed-in users can call it, and each user gets AI_DAILY_LIMIT plans per day.

const PRIMARY_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const MAX_PROMPT_CHARS = 800;
const PRIORITIES = ['high', 'medium', 'low'];
const CATEGORIES = ['work', 'learning', 'health', 'personal'];
const GOAL_CATEGORIES = ['career', 'health', 'mindset', 'learning', 'personal'];
const DAILY_LIMIT = Math.max(1, parseInt(process.env.AI_DAILY_LIMIT, 10) || 20);
// Public values (the same ones the browser uses); Row-Level Security protects the data.
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://tvggcdlmnomeotvibzki.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY || 'sb_publishable_hzbVPFQ005i1WhVvHHS07A_xqZZov3J';

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    goal: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        title: { type: 'STRING' },
        description: { type: 'STRING' },
        category: { type: 'STRING', enum: GOAL_CATEGORIES },
        targetDate: { type: 'STRING' },
      },
      required: ['title'],
    },
    tasks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          notes: { type: 'STRING' },
          dueDate: { type: 'STRING' },
          dueTime: { type: 'STRING' },
          priority: { type: 'STRING', enum: PRIORITIES },
          energy: { type: 'STRING', enum: PRIORITIES },
          category: { type: 'STRING', enum: CATEGORIES },
          durationMinutes: { type: 'INTEGER' },
        },
        required: ['title', 'dueDate', 'dueTime', 'priority', 'energy', 'category', 'durationMinutes'],
      },
    },
    suggestions: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['reply', 'tasks'],
};

const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = (s) => typeof s === 'string' && /^\d{2}:\d{2}$/.test(s);
const clip = (s, n) => (typeof s === 'string' ? s.slice(0, n) : undefined);

/** Validate and normalise the model's JSON. Returns null if it is unusable. */
function normalisePlan(raw, today) {
  if (!raw || typeof raw !== 'object' || typeof raw.reply !== 'string' || !Array.isArray(raw.tasks)) {
    return null;
  }
  const tasks = raw.tasks
    .filter((t) => t && typeof t.title === 'string' && t.title.trim())
    .slice(0, 8)
    .map((t) => ({
      title: clip(t.title.trim(), 120),
      notes: clip(t.notes, 300),
      dueDate: isDate(t.dueDate) ? t.dueDate : today,
      dueTime: isTime(t.dueTime) ? t.dueTime : '10:00',
      priority: pick(t.priority, PRIORITIES, 'medium'),
      energy: pick(t.energy, PRIORITIES, 'medium'),
      category: pick(t.category, CATEGORIES, 'work'),
      durationMinutes: Math.min(240, Math.max(5, parseInt(t.durationMinutes, 10) || 30)),
    }));
  if (tasks.length === 0 && !raw.goal) return null;

  const goal =
    raw.goal && typeof raw.goal.title === 'string' && raw.goal.title.trim()
      ? {
          title: clip(raw.goal.title.trim(), 120),
          description: clip(raw.goal.description, 300) || '',
          category: pick(raw.goal.category, GOAL_CATEGORIES, 'career'),
          targetDate: isDate(raw.goal.targetDate) ? raw.goal.targetDate : '',
        }
      : null;

  return {
    reply: clip(raw.reply, 600),
    goal,
    tasks,
    suggestions: Array.isArray(raw.suggestions)
      ? raw.suggestions.filter((s) => typeof s === 'string').slice(0, 3).map((s) => clip(s, 100))
      : [],
  };
}

function buildPrompt(prompt, context, today) {
  const energy = pick(context?.currentEnergy, PRIORITIES, 'medium');
  const tasks = Array.isArray(context?.tasks) ? context.tasks.slice(0, 8) : [];
  const goals = Array.isArray(context?.goals) ? context.goals.slice(0, 8) : [];
  return [
    'You are Candence, a warm, practical AI personal planner for students, young professionals and founders.',
    'Turn the request into a short plan of concrete tasks. Schedule demanding tasks in high-energy morning',
    'windows (08:00 to 12:00), routine work in the afternoon (13:00 to 17:30) and light tasks in the evening.',
    'Only propose a goal if the request describes a longer-term outcome; otherwise set goal to null.',
    'Never plan anything about money, budgets, investing or finances. Never use em dashes.',
    'Keep the reply to one or two friendly sentences. Use 2 to 6 tasks.',
    `Today is ${today}. Dates are YYYY-MM-DD, times are 24-hour HH:MM.`,
    `The user's current energy is ${energy}.`,
    tasks.length ? `Existing tasks: ${JSON.stringify(tasks)}` : 'The user has no existing tasks.',
    goals.length ? `Existing goals: ${JSON.stringify(goals)}` : 'The user has no existing goals.',
    '',
    `User request: ${prompt}`,
  ].join('\n');
}

async function callGemini(model, text, apiKey) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: {
          temperature: 0.6,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
      signal: AbortSignal.timeout(20000),
    },
  );
  if (!res.ok) {
    const err = new Error(`Gemini ${model} responded ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const out = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  return JSON.parse(out);
}

/** Returns the signed-in user for this access token, or null. */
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

/**
 * Adds one to the user's AI count for today and returns the new total.
 * Returns null when the counter is unavailable (e.g. the Phase 5 SQL has not
 * been run yet): the planner then stays open rather than breaking.
 */
async function consumeCredit(token) {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/consume_ai_credit`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) {
      console.warn('AI usage counter unavailable:', r.status, (await r.text()).slice(0, 200));
      return null;
    }
    const n = await r.json();
    return typeof n === 'number' ? n : null;
  } catch (err) {
    console.warn('AI usage counter failed:', err.message);
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) return res.status(400).json({ error: 'Please enter what you would like to plan.' });
  if (prompt.length > MAX_PROMPT_CHARS) {
    return res
      .status(400)
      .json({ error: `Please keep your request under ${MAX_PROMPT_CHARS} characters.` });
  }

  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !(await getUser(token))) {
    return res.status(401).json({ error: 'Please sign in to use the AI planner.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'AI planner is not configured.' });

  const used = await consumeCredit(token);
  const usage = used === null ? null : { used: Math.min(used, DAILY_LIMIT), limit: DAILY_LIMIT };
  if (used !== null && used > DAILY_LIMIT) {
    return res.status(429).json({
      error: `You've used all ${DAILY_LIMIT} AI plans for today. Your plans reset tomorrow.`,
      usage,
    });
  }

  const today = typeof body.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.today)
    ? body.today
    : new Date().toISOString().split('T')[0];
  const text = buildPrompt(prompt, body.context, today);

  // Primary model, one retry for invalid JSON, then the lighter fallback model.
  const attempts = [PRIMARY_MODEL, PRIMARY_MODEL, FALLBACK_MODEL];
  for (let i = 0; i < attempts.length; i++) {
    try {
      const plan = normalisePlan(await callGemini(attempts[i], text, apiKey), today);
      if (plan) return res.status(200).json({ ...plan, usage });
    } catch (err) {
      console.warn(`Plan attempt ${i + 1} failed:`, err.message);
      // A busy or missing model will not recover on an immediate retry: skip to the fallback.
      if (i === 0 && err.status && err.status !== 200) i = 1;
    }
  }
  return res.status(503).json({ error: 'AI planner is busy. Please try again shortly.' });
}

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
