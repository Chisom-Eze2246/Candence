# CLAUDE.md: Candence

Candence is an AI-powered personal planning web app ("personal life OS") for students, young
professionals, founders and everyday people. Production: https://candence-app.vercel.app
(Vercel project `candence`).

This source was rebuilt on 2026-12-13 from the deployed production bundle, because the original
source (written in Antigravity) was never pushed to git. Phase 5 (reminders, mobile bottom nav,
daily AI limit, habit cloud sync) was then rebuilt on top of it.

## Stack
- React 19 + TypeScript, Vite 8, Tailwind CSS 3 (`tailwind.config.js`), lucide-react, canvas-confetti
- Supabase (database + auth: email/password and Google OAuth). Project ref `tvggcdlmnomeotvibzki`.
  Client in `src/services/supabase.ts`. The publishable key defaults to the live one and can be
  overridden with `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (see `.env.example`).
  - The Supabase project connected to Claude Code sessions (`cqxicmmgmntmnehygsbi`) is a
    **different, unrelated app**. Never run queries or migrations for Candence against it.
- AI: Google Gemini via the Vercel function `api/plan.js` (primary `GEMINI_MODEL`, default
  `gemini-3.5-flash`, fallback `gemini-3.1-flash-lite`, 800-char limit, JSON schema + validation,
  one retry). On failure it returns 503 and the browser uses `fallbackPlan()` in `aiCoach.ts`.
  It requires a signed-in user (Supabase access token in `Authorization: Bearer`) and enforces a
  per-user daily limit through the `consume_ai_credit()` RPC; if that RPC is missing it fails open.
- Vercel server env vars: `GEMINI_API_KEY`, `GEMINI_MODEL`, optional `AI_DAILY_LIMIT` (default 20).
  Never prefix them with `VITE_`.

## Layout
```
api/plan.js                 Vercel serverless AI planner
public/                     favicon.svg, candence-og.svg, mindmate-mascot.jpg (logo), manifest, robots, sitemap
supabase_schema.sql         full schema + RLS (idempotent; reconstructed from the app's queries)
supabase/migrations/        incremental SQL to run in the Supabase SQL editor, oldest first
src/main.tsx                entry + error boundary ("Reload Page" screen)
src/App.tsx                 state, routing (view state, not URLs), auth listener, all mutations
src/types/index.ts          shared types
src/services/supabase.ts    Supabase client, row mappers, CRUD, auth
src/services/storage.ts     local workspace (localStorage per user), date/id helpers
src/services/aiCoach.ts     /api/plan client, fallback planner, coach chat text
src/components/common/      Navbar, MobileBottomNav, ReminderBanner, MascotAvatar, FloatingCoachWidget,
                            AuthModal, WaitlistModal, AIPlanModal, OnboardingModal
src/views/                  Landing, Dashboard, Plan (Planner), Goals, Habits, Coach, Privacy, Terms
```
Data flow: App holds one `UserState`, saved to localStorage on every change. Tasks, goals,
milestones, habits (with check-ins in `habits.completed_dates`) and profile also sync to Supabase.
If the `completed_dates` column is missing, habits still sync and check-ins stay on the device.

## Commands (run from the project root)
- Install: `npm install`
- Dev: `npm run dev`
- Type check: `npm run typecheck` (must be 0 errors)
- Build: `npm run build` (type check + vite build into dist/). CSS should be about 26 KB; a ~4 KB
  CSS file means Tailwind did not scan src/ (config paths are pinned to avoid this).
- Tests: none yet.
- Deploy: Vercel builds from GitHub (framework preset Vite, output `dist`).

## Rules
- No finance or skill-tracking features, and no finance wording in copy.
- No em dashes in user-facing copy.
- New accounts start empty: no seed or demo data.
- AI plans are review-before-saving: nothing is written until the user clicks "Add to my plan".
- The Gemini key stays server-side only.
- Never commit `.env`, tokens or keys. Never paste secrets into chat.
- Design: Superhuman-style editorial light theme. Tokens in `tailwind.config.js`: parchment
  #f2f0eb, paper #fff, ink #292827, stone #666, wine #421d24, violet #714cb6, lilac #d4c7ff,
  lagoon #0c4243, mist #e3e3e2. Font Inter. Mascot image used for logo, avatar and widget.
- Dates: use `todayISO()` / `toLocalISODate()` from storage.ts (local time), never
  `toISOString().split('T')[0]` (UTC, wrong day near midnight).
- Schema changes go in `supabase_schema.sql` and must be applied in Supabase before deploying code
  that depends on them.

## Known gaps
- Chat history lives in localStorage only.
- New goals created in the Goals view get four starter milestones.
- No URL routing beyond /privacy and /terms.
- Reminders only fire while the app is open (no push service worker).
- The AI limit counts a request even if Gemini then fails.
