# CLAUDE.md: Candence

> **Status of this file:** written from a handoff brief of earlier Antigravity/Gemini work.
> As of 2026-12-13 the app source code is **not in this repository yet** (only README.md).
> Treat everything below as unverified until the code is pushed and checked. Update this
> file once it is.

## What Candence is
An AI-powered personal planning web app ("personal OS") for students, young professionals,
founders and builders. Features: landing page + waitlist, email and Google sign-in, 3-step
onboarding, dashboard with live stats, planner (tasks), goals with progress bars, habits,
AI Life Coach, "Plan with AI" generator, floating coach widget.
Production: https://candence-app.vercel.app (Vercel project `candence`).

## Stack
- React + TypeScript, Vite, Tailwind CSS (`tailwind.config.js`), lucide icons, canvas-confetti
- Supabase for database and auth (email + password, Google OAuth). Project ref
  `tvggcdlmnomeotvibzki`. Schema in `supabase_schema.sql`. Tables: profiles, tasks, goals,
  milestones, habits, waitlist, plus a habit check-in table. RLS by `user_id`.
  - Note: the Supabase project connected to Claude Code sessions (`cqxicmmgmntmnehygsbi`)
    is a **different, unrelated app**. Never run queries or migrations for Candence against it.
- AI: Google Gemini through the Vercel serverless function `api/plan.js`
  (primary `gemini-3.5-flash`, fallback `gemini-3.1-flash-lite`, 800-char input limit,
  JSON validation with one retry, then a built-in fallback planner).
- Hosting: Vercel. Server-side env vars: `GEMINI_API_KEY`, `GEMINI_MODEL`.
  Supabase client env var names: unknown (check `.env.example`).

## Expected layout
```
api/plan.js                  Vercel serverless AI planner
public/                      manifest.json, favicon.svg, candence-og.svg, robots.txt,
                             sitemap.xml, mindmate-mascot.jpg (logo/mascot)
src/main.tsx                 entry, with a fallback error screen
src/App.tsx                  routing, auth listener, protected routes, onboarding trigger
src/index.css                design tokens
src/types/index.ts           shared types
src/services/                storage.ts (data layer), supabase.ts (client, auth, profiles),
                             aiCoach.ts (coach responses)
src/views/                   Landing, Dashboard, Plan, Goals, Habits, Coach, Privacy, Terms
src/components/common/       Navbar, AuthModal, AIPlanModal, OnboardingModal, WaitlistModal,
                             FloatingCoachWidget, MascotAvatar, ReminderBanner, MobileBottomNav
supabase_schema.sql, vercel.json, .env.example
```
`src/views/FinanceSkillsView.tsx` is a leftover from a removed feature and should be deleted.

## Commands (run from the project root)
- Install: `npm install` (unconfirmed)
- Dev: `npm run dev -- --host 127.0.0.1 --port 3000`
- Type check: `npx tsc --noEmit -p tsconfig.app.json` (must be 0 errors)
- Build: `npx vite build`
- Tests: none exist yet.
- Always build from inside the project root. Building from elsewhere made Tailwind skip its
  utilities (CSS around 4 KB instead of around 25 KB) and caused a blank page in production.

## Rules
- No finance or skill-tracking features, and no finance wording anywhere in the copy.
- No em dashes in user-facing copy.
- New accounts start empty: no seed or demo data.
- AI plans are review-before-saving: nothing is written until the user clicks "Add to my plan".
- The Gemini key stays server-side only: no `VITE_` prefix, never in the browser bundle.
- Never commit `.env`, tokens or keys. Never paste secrets into chat.
- Design: Superhuman-style editorial light theme. Parchment `#f2f0eb`, ink `#292827`,
  hairline borders `#e3e3e2`. Token names: parchment, paper, ink, stone, wine, violet, lilac,
  lagoon, mist. The mascot image is used for favicon, navbar badge, hero, coach avatar and widget.
- Any schema change goes into `supabase_schema.sql` and must be applied to Supabase
  before the code that depends on it is deployed.

## Current state (per brief)
- Phases 1 to 4 done and deployed (auth, RLS, tasks, goals, dashboard, server-side Gemini,
  Plan with AI, Google sign-in, mobile drawer, onboarding).
- Phase 5 written and built but NOT deployed or tested: due-time reminders, mobile bottom
  nav, daily AI rate limiting, habit cloud sync, goal-linking fixes.
