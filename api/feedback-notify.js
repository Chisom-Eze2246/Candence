// Emails the founder each new feedback report.
//
// A database trigger (supabase/migrations/20261217_feedback_email.sql) posts each new row of the
// feedback table here, with `Authorization: Bearer CRON_SECRET`. This function sends the email
// through Resend (https://resend.com).
//
// Server env vars (Vercel): CRON_SECRET, RESEND_API_KEY, FEEDBACK_EMAIL (where to send),
// optional FEEDBACK_FROM (default "Candence <onboarding@resend.dev>", which Resend only delivers to
// the address that owns the Resend account; verify your own domain in Resend to change it).

import { createHash, timingSafeEqual } from 'node:crypto';

const KIND_LABEL = { problem: 'Problem report', idea: 'Idea', other: 'Feedback' };

const sameSecret = (given, expected) =>
  timingSafeEqual(
    createHash('sha256').update(given).digest(),
    createHash('sha256').update(expected).digest(),
  );

const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const clean = (s, max) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);

const isEmail = (s) => typeof s === 'string' && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s) && s.length <= 254;

export function buildEmail(record) {
  const kind = KIND_LABEL[record.kind] || 'Feedback';
  const message = String(record.message ?? '').slice(0, 2000);
  const preview = clean(message, 60);
  const when = record.created_at ? new Date(record.created_at).toUTCString() : new Date().toUTCString();
  const details = [
    ['From', record.email || 'Unknown'],
    ['Screen', record.page || 'Unknown'],
    ['Device', record.device || 'Not shared'],
    ['App version', record.app_version || 'Unknown'],
    ['Sent', when],
    ['Report #', record.id ?? ''],
  ];

  const text = `${kind}\n\n${message}\n\n${details.map(([k, v]) => `${k}: ${v}`).join('\n')}\n`;
  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1d1d1f;max-width:560px">
<p style="font-size:13px;color:#6e6e73;margin:0 0 4px">Candence · ${escapeHtml(kind)}</p>
<div style="font-size:16px;line-height:1.5;white-space:pre-wrap;background:#f2f2f7;border-radius:12px;padding:16px;margin:8px 0 16px">${escapeHtml(message)}</div>
<table style="font-size:13px;color:#3a3a3c;border-collapse:collapse">${details
    .map(
      ([k, v]) =>
        `<tr><td style="padding:2px 12px 2px 0;color:#6e6e73">${escapeHtml(k)}</td><td style="padding:2px 0">${escapeHtml(v)}</td></tr>`,
    )
    .join('')}</table>
<p style="font-size:12px;color:#6e6e73;margin-top:16px">Reply to this email to answer the user directly.</p></div>`;

  return { subject: `[Candence] ${kind}: ${preview}${message.length > 60 ? '...' : ''}`, text, html };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const secret = process.env.CRON_SECRET;
  if (!secret || !sameSecret(req.headers.authorization || '', `Bearer ${secret}`)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.FEEDBACK_EMAIL;
  if (!apiKey || !to) return res.status(503).json({ error: 'Feedback email is not configured.' });

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  const record = body?.record;
  if (!record || typeof record.message !== 'string') return res.status(400).json({ error: 'No report.' });

  const { subject, text, html } = buildEmail(record);
  const email = {
    from: process.env.FEEDBACK_FROM || 'Candence <onboarding@resend.dev>',
    to: to.split(',').map((s) => s.trim()).filter(Boolean),
    subject,
    text,
    html,
  };
  if (isEmail(record.email)) email.reply_to = record.email;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(email),
    });
    if (!r.ok) {
      console.warn('Feedback email failed:', r.status, (await r.text()).slice(0, 200));
      return res.status(502).json({ error: 'Email service error.' });
    }
    return res.status(200).json({ sent: true });
  } catch (err) {
    console.warn('Feedback email failed:', err.message);
    return res.status(502).json({ error: 'Email service unreachable.' });
  }
}
