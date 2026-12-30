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
- Phone notifications (web push): `public/sw.js` service worker; `src/services/push.ts` subscribes
  and stores rows in `push_subscriptions`. `api/cron/checkins.js` sends the morning check-in and
  evening reflection pushes, and task reminders (20 min before to 10 min after a task's time, once
  per task and time via `tasks.reminder_sent_for`; off with `profiles.task_reminders_enabled`). Supabase pg_cron (`supabase/cron_checkins.sql`) calls it every 15
  minutes with `Authorization: Bearer CRON_SECRET` (Vercel Hobby cron is daily only).
  Env vars: `VITE_VAPID_PUBLIC_KEY` (public, build time, so redeploy after changing it),
  `VAPID_PRIVATE_KEY`, `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` (server only), optional
  `VAPID_SUBJECT`, `APP_URL`. iPhone needs iOS 16.4+ and the app added to the Home Screen.

## Layout
```
api/plan.js                 Vercel serverless AI planner
api/cron/checkins.js        push sender for morning check-ins and evening reflections
api/feedback-notify.js      emails each new feedback report (Resend), called by a DB trigger
api/_lib/vapid.js           VAPID key checks shared by the push sender and admin (not an endpoint)
api/admin/stats.js          owner-only numbers for /admin (needs ADMIN_USER_IDS + SUPABASE_SERVICE_ROLE_KEY)
design/share-image.html     source for the link-share image public/candence-og.png
public/screens/             real app screenshots (WebP) used on the landing page; regenerate when screens change
public/                     favicon.svg (+ PNG icons: favicon-32, apple-touch-icon, icon-192/512,
                            icon-maskable-512, badge-96 for push), candence-og.png, mindmate-mascot.jpg
                            (in-app logo), manifest, robots, sitemap, sw.js
supabase/cron_checkins.sql  pg_cron schedule that calls the push sender (paste CRON_SECRET first)
supabase_schema.sql         full schema + RLS (idempotent; reconstructed from the app's queries)
supabase/migrations/        incremental SQL to run in the Supabase SQL editor, oldest first
src/main.tsx                entry + error boundary ("Reload Page" screen)
src/App.tsx                 state, routing (view state, not URLs), auth listener, all mutations
src/types/index.ts          shared types
src/services/supabase.ts    Supabase client, row mappers, CRUD, auth
src/services/storage.ts     local workspace (localStorage per user), date/id helpers
src/services/aiCoach.ts     /api/plan client, fallback planner, coach chat text
src/services/rhythm.ts      circadian windows from wake/sleep times, which check-in is due
src/services/push.ts        service worker registration, push subscribe/unsubscribe
src/services/outbox.ts      offline-safe saving: failed task/goal/habit writes wait in localStorage
                            and retry (online, foreground, every 30 s, on load); SyncStatus shows it
src/services/chat.ts        coach chat across devices: merge cloud + device history, upload what's missing
src/services/weekReview.ts  weekly review: last 7 days summed up, coach message, when to suggest it
src/services/goals.ts       goalProgress(): one progress number for a goal (linked tasks + steps)
src/services/analytics.ts   Vercel Web Analytics filter: drops /admin, keeps only utm_*/ref/src query params
src/services/theme.ts       Appearance choice (system/light/dark), applies data-theme + theme-color
src/components/common/motion.tsx  small feedback animations: DrawCheck, Burst (sparks), Bump, useFlip
                            (rows slide when reordered), useSwipeRight (swipe a task row to check it), useFirstShow
src/components/common/      AppIcon, TaskRow (the one task row used by Today and Planner), Navbar, MobileBottomNav, ReminderBanner, MascotAvatar, FloatingCoachWidget,
                            AuthModal, AIPlanModal, OnboardingModal (4 steps incl. daily
                            rhythm), GuidedTour (targets `data-tour` attributes), CheckInModal,
                            DailyRhythmModal (Navbar bell / mobile menu), RhythmFields,
                            FeedbackModal, SettingsModal (Navbar gear / "Settings" in mobile menu:
                            Appearance, daily rhythm, tour, feedback, legal, sign out, delete
                            account), DeleteAccountModal, WeeklyReviewModal (Today card on Sun/Mon
                            + "Look back at your week"), ResetPasswordModal (opens on the
                            PASSWORD_RECOVERY auth event), SyncStatus
src/views/                  Landing, Dashboard, Plan (Planner), Goals, Habits, Coach, Privacy, Terms, Admin
```
Data flow: App holds one `UserState`, saved to localStorage on every change, but only once that
account's own data is loaded (`stateOwner` ref), so the empty startup state never overwrites it.
Cloud writes for tasks, goals and habits go through `services/outbox.ts` (import them from there,
not from supabase.ts); a failed load keeps the device copy and pending changes are laid on top. Tasks, goals,
milestones, habits (with check-ins in `habits.completed_dates`) and profile also sync to Supabase.
If the `completed_dates` column is missing, habits still sync and check-ins stay on the device.
Daily rhythm (wake/sleep, check-in times, timezone, tour_completed) lives on `profiles`; morning
check-ins and evening reflections go in `checkins` (one per user, kind and day). The check-in modal
opens when due while the app is open, or from `?checkin=morning|evening` (notification tap).
Missing rhythm columns make `saveProfile` fall back to the base columns.
Coach chat is saved to `chat_messages` as each message is sent (migration 20261230); on load the
latest 300 are merged with the device copy by id and anything only the device has is uploaded. The
greeting stays on the device. If the table is missing, chat keeps working on the device only.
Feedback reports go to the `feedback` table (insert-only for the signed-in user, 10 per hour by
trigger; read them in the Supabase dashboard). Each build records its commit as VITE_APP_VERSION.
Account deletion: Settings > Delete Account calls the `delete_my_account()` RPC (migration
20261218), which deletes the caller's rows in every table and then their auth user; the app then
clears that account's localStorage keys. A device holding a session for a deleted account clears
its copy at startup (`getStartupUser`). Password reset: "Forgot password?" in the sign-in sheet
sends a Supabase reset email that returns to the site root.
Each new report is emailed: trigger `feedback_email_notify` (migration 20261217, needs CRON_SECRET
pasted in) posts the row via pg_net to `/api/feedback-notify`, which sends it with Resend
(env `RESEND_API_KEY`, `FEEDBACK_EMAIL`, optional `FEEDBACK_FROM`; Reply goes to the user).

Admin page: `/admin` (signed in) shows sign-ups, active people, AI use, feedback and the newest
accounts from `api/admin/stats.js`. Access is by Supabase user ID in the Vercel env var
`ADMIN_USER_IDS` (comma list; IDs, not emails, because email confirmation is off). A signed-in
non-admin sees their own ID so the owner can copy it into Vercel. No admin data ships in the bundle.
It also shows whether the notification keys are valid (`api/_lib/vapid.js`, shared with the push
sender) and can make a new VAPID pair in the browser (WebCrypto, never sent anywhere). After a key
change, `syncPushForUser` replaces subscriptions made with the old public key when the app opens.

Visitor analytics: Vercel Web Analytics (`<Analytics>` in main.tsx, cookieless, page views only;
enable it in Vercel > Analytics). Share links with `?utm_source=tiktok` or `?ref=<name>` to see
which channel brings visitors. Views are not URLs, so in-app screens don't appear as separate pages.

## Commands (run from the project root)
- Install: `npm install`
- Dev: `npm run dev`
- Type check: `npm run typecheck` (must be 0 errors)
- Build: `npm run build` (type check + vite build into dist/). CSS should be about 30 KB; a ~4 KB
  CSS file means Tailwind did not scan src/ (config paths are pinned to avoid this).
- Tests: none yet.
- Deploy: Vercel builds from GitHub (framework preset Vite, output `dist`).

## Rules
- No finance or skill-tracking features, and no finance wording in copy.
- No em dashes in user-facing copy.
- New accounts start empty: no seed or demo data.
- No waitlist: it was removed on 2026-12-14. The `waitlist` table in Supabase only holds past signups.
- AI plans are review-before-saving: nothing is written until the user clicks "Add to my plan".
- The Gemini key stays server-side only.
- Never commit `.env`, tokens or keys. Never paste secrets into chat.
- Design: Apple-style (iOS/macOS Human Interface Guidelines), light and dark mode following the
  system setting by default; Settings > Appearance can force Light or Dark (`src/services/theme.ts`
  sets `data-theme` on `<html>`, saved in localStorage `candence-theme`; `public/theme-init.js`
  applies it before first paint, as an external file because the CSP blocks inline scripts).
  Never use Tailwind `dark:` classes; colors come from the CSS variables, which handle both. Token names in `tailwind.config.js` are kept from the
  old theme but now point to CSS variables in `src/index.css`: parchment = grouped background,
  paper = card, ink = label, stone = secondary label, mist = fill (border-mist = separator),
  wine = system blue accent (text-wine uses a darker blue for contrast), violet = indigo,
  lilac = blue tint, lagoon = dark band. System font stack (no web fonts). Type scale follows
  iOS text styles (text-xs 13, sm 15, base 17 ...; nothing under 11px). Every text pair must
  reach 4.5:1 in both modes; recheck when changing colors. Everything should feel like Apple made
  it (iOS look and behavior first). Liquid Glass (`.glass`, plus `.glass-float` for free-floating
  pieces, `.glass-lens` for the selected tab, `.glass-press` for a spring on tap, `.glass-edge-bottom`
  for the top bar's scroll edge) only on the floating layer: top bar, tab bar, floating coach button,
  toasts. Never behind body text, cards, lists or sheets. Reduce Transparency and Increase Contrast
  fall back to solid bars. Modals are bottom sheets on phones (`sheet-in`,
  `sheet-grabber`). Overlays use bg-black/40, never bg-ink (ink turns white in dark mode).
  Branding: the app icon (`AppIcon`, public/favicon.svg) is the logo in the top bar, sign-in,
  onboarding and footer. The mascot (`MascotAvatar`) is only for the AI coach: Coach view, floating
  coach widget (hidden on the Coach view), landing coach card, check-ins and the dashboard greeting.
- Plain words in all copy: no jargon ("deep work", "circadian", "calibrate", "life OS", "action items").
  Section names are Today, Planner, Goals, Habits, Coach; energy levels are High, Steady, Low;
  goal milestones are called "steps". Show dates with `relativeDay()` / `formatShortDate()`, never raw ISO.
- Today (DashboardView) is the home screen for signed-in users: "Up next" first, then the day by
  morning/afternoon/evening. Phones: top bar is logo + Settings only, sections are in the bottom tab bar
  (below md); the floating coach widget is md+ only; the reminder banner is hidden on Today and Coach.
- Dates: use `todayISO()` / `toLocalISODate()` from storage.ts (local time), never
  `toISOString().split('T')[0]` (UTC, wrong day near midnight).
- Schema changes go in `supabase_schema.sql` and must be applied in Supabase before deploying code
  that depends on them.

## Design references
- open-ui library (github.com/21ar/open-ui, MIT; same content as openui.lol, whose MCP is not out yet):
  phone recordings of app interactions with a DESIGN.md guide each. Fetch only what you need with a
  sparse, blob-less clone into the scratchpad (`guides/index.json` maps app names to guides), and pull
  frames from `video.mp4` with ffmpeg. Planner and habit apps in it: Things 3, Tiimo, Clear, Days,
  Superlist, Twodos, Sortd, Gentler Streak, Not Boring Habits, Habitastic. Study, don't copy.
- Mobbin MCP needs a paid Mobbin plan (the account is on the free plan).

## Known gaps
- No URL routing beyond /privacy and /terms.
- Task reminders are pushed only to devices that turned on phone notifications; reminder timing
  follows the 15-minute schedule, so one arrives up to 20 minutes before the task's time.
- Push needs the VAPID keys, CRON_SECRET, service role key and the pg_cron job to be set up.
- The AI limit counts a request even if Gemini then fails.
