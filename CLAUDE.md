# CLAUDE.md: Candence

Candence is an AI-powered personal planning web app ("personal life OS") for students, young
professionals, founders and everyday people. Production: https://candence-app.vercel.app
(Vercel project `candence`).

This source was rebuilt on 2026-12-13 from the deployed production bundle, because the original
source (written in Antigravity) was never pushed to git. It matches the live site (Phase 4) screen
for screen, plus the small fixes listed under "Known gaps". The Phase 5 work from Antigravity was
never deployed and is lost; see "Next up".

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
- Vercel server env vars: `GEMINI_API_KEY`, `GEMINI_MODEL`. Never prefix them with `VITE_`.

## Layout
```
api/plan.js                 Vercel serverless AI planner
public/                     favicon.svg, candence-og.svg, mindmate-mascot.jpg (logo), manifest, robots, sitemap
supabase_schema.sql         tables + RLS (idempotent; reconstructed from the app's queries)
src/main.tsx                entry + error boundary ("Reload Page" screen)
src/App.tsx                 state, routing (view state, not URLs), auth listener, all mutations
src/types/index.ts          shared types
src/services/supabase.ts    Supabase client, row mappers, CRUD, auth
src/services/storage.ts     local workspace (localStorage per user), date/id helpers
src/services/aiCoach.ts     /api/plan client, fallback planner, coach chat text
src/components/common/      Navbar, MascotAvatar, FloatingCoachWidget, AuthModal, WaitlistModal,
                            AIPlanModal, OnboardingModal
src/views/                  Landing, Dashboard, Plan (Planner), Goals, Habits, Coach, Privacy, Terms
```
Data flow: App holds one `UserState`, saved to localStorage on every change. Tasks, goals,
milestones and profile also sync to Supabase. Habits are created in Supabase but check-ins are
local only.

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

## Known gaps (inherited from the live app)
- Habit check-ins and habit deletes are not synced to Supabase; habits are not loaded from it.
- Chat history lives in localStorage only.
- New goals created in the Goals view get four starter milestones.
- No URL routing beyond /privacy and /terms; no mobile bottom nav; no reminders; no AI rate limit.

## Next up (the lost Phase 5)
Due-time reminders, mobile bottom navigation, daily AI usage limit, habit cloud sync.
