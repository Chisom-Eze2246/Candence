import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Copy, RefreshCw } from 'lucide-react';
import { supabase } from '../services/supabase';
import { formatShortDate } from '../services/storage';

interface AdminStats {
  generatedAt: string;
  totals: Record<string, number | null>;
  signupsByDay: Record<string, number>;
  aiByDay: Record<string, number>;
  recentUsers: { id: string; email: string; provider: string; createdAt: string; lastSignInAt: string | null }[];
  feedback: { id: number; kind: string; message: string; email: string | null; page: string | null; status: string; created_at: string }[] | null;
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ok'; data: AdminStats }
  | { kind: 'not-admin'; yourId: string; configured: boolean }
  | { kind: 'error'; message: string };

const fmt = (n: number | null | undefined) => (n === null || n === undefined ? 'n/a' : n.toLocaleString());

const when = (iso?: string | null) => {
  if (!iso) return 'Never';
  const d = new Date(iso);
  return `${formatShortDate(iso.slice(0, 10))}, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
};

const Tile = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div className="bg-paper rounded-2xl border border-mist p-4">
    <p className="text-xs text-stone">{label}</p>
    <p className="text-2xl font-bold text-ink mt-1 tabular-nums">{value}</p>
    {hint && <p className="text-[11px] text-stone mt-0.5">{hint}</p>}
  </div>
);

/** One series of daily counts as thin bars, with a hover label and a table for screen readers. */
const DailyBars = ({ title, data, unit }: { title: string; data: Record<string, number>; unit: string }) => {
  const entries = Object.entries(data);
  const max = Math.max(1, ...entries.map(([, v]) => v));
  const total = entries.reduce((s, [, v]) => s + v, 0);
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover === null ? null : entries[hover];
  return (
    <section className="bg-paper rounded-2xl border border-mist p-5 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold text-ink">{title}</h2>
        <p className="text-xs text-stone tabular-nums" aria-live="polite">
          {shown ? `${formatShortDate(shown[0])}: ${shown[1]} ${unit}` : `${total} ${unit} in 30 days`}
        </p>
      </div>
      <div className="flex items-end gap-[2px] h-28" aria-hidden="true" onMouseLeave={() => setHover(null)}>
        {entries.map(([day, v], i) => (
          <div
            key={day}
            className="flex-1 h-full flex items-end cursor-default"
            onMouseEnter={() => setHover(i)}
          >
            <div
              className={`w-full rounded-t-[4px] transition-colors ${hover === i ? 'bg-ink' : 'bg-wine'}`}
              style={{ height: v ? `${Math.max(4, (v / max) * 100)}%` : '2px', opacity: v ? 1 : 0.25 }}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-stone" aria-hidden="true">
        <span>{formatShortDate(entries[0]?.[0])}</span>
        <span>Today</span>
      </div>
      <details className="text-xs text-stone">
        <summary className="cursor-pointer">Show as a table</summary>
        <table className="mt-2 w-full">
          <tbody>
            {entries
              .filter(([, v]) => v > 0)
              .map(([day, v]) => (
                <tr key={day} className="border-t border-mist">
                  <td className="py-1">{formatShortDate(day)}</td>
                  <td className="py-1 text-right tabular-nums text-ink">{v}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </section>
  );
};

export const AdminView = ({ onBack }: { onBack: () => void }) => {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const { data } = supabase ? await supabase.auth.getSession() : { data: null };
      const token = data?.session?.access_token;
      if (!token) return setState({ kind: 'error', message: 'Please sign in first.' });
      const res = await fetch('/api/admin/stats', { headers: { Authorization: `Bearer ${token}` } });
      const body = await res.json().catch(() => ({}));
      if (res.status === 403 && body.error === 'not_admin') {
        return setState({ kind: 'not-admin', yourId: body.yourId, configured: !!body.configured });
      }
      if (!res.ok) return setState({ kind: 'error', message: body.error || `Could not load (${res.status}).` });
      setState({ kind: 'ok', data: body as AdminStats });
    } catch {
      setState({ kind: 'error', message: 'Could not reach the server. Check your connection.' });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const header = (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <button
          onClick={onBack}
          aria-label="Back to the app"
          className="w-10 h-10 flex items-center justify-center rounded-full text-stone hover:text-ink hover:bg-mist/70"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">Admin</h1>
      </div>
      <button
        onClick={load}
        className="min-h-[40px] px-3 rounded-xl bg-paper border border-mist text-sm font-semibold text-ink inline-flex items-center gap-2 hover:border-wine"
      >
        <RefreshCw className={`w-4 h-4 ${state.kind === 'loading' ? 'animate-spin' : ''}`} />
        Refresh
      </button>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {header}

      {state.kind === 'loading' && <p className="text-sm text-stone">Loading...</p>}

      {state.kind === 'error' && (
        <div className="p-5 bg-paper rounded-2xl border border-mist text-sm text-ink">{state.message}</div>
      )}

      {state.kind === 'not-admin' && (
        <div className="p-6 bg-paper rounded-2xl border border-mist space-y-3 max-w-xl">
          <h2 className="font-semibold text-ink">This page is only for the owner</h2>
          <p className="text-sm text-stone leading-relaxed">
            {state.configured
              ? "Your account isn't on the admin list."
              : 'No admin has been set up yet.'}{' '}
            If this is your app, add your account ID below to <strong className="text-ink">ADMIN_USER_IDS</strong>{' '}
            in Vercel (Settings, Environment Variables), then redeploy.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 min-w-0 truncate px-3 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink">
              {state.yourId}
            </code>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(state.yourId).then(() => setCopied(true));
              }}
              className="min-h-[40px] px-3 rounded-xl bg-wine text-white text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Copy className="w-4 h-4" />
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      {state.kind === 'ok' && (
        <>
          <p className="text-xs text-stone">Updated {when(state.data.generatedAt)}. Days are in UTC.</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Tile label="People signed up" value={fmt(state.data.totals.users)} hint={`${fmt(state.data.totals.newUsers7)} in the last 7 days`} />
            <Tile label="Finished the welcome setup" value={fmt(state.data.totals.onboarded)} />
            <Tile label="Signed in, last 7 days" value={fmt(state.data.totals.signedIn7)} />
            <Tile label="Added tasks, last 7 days" value={fmt(state.data.totals.madeTasks7)} hint="People, not tasks" />
            <Tile label="Tasks" value={fmt(state.data.totals.tasks)} hint={`${fmt(state.data.totals.tasksDone)} done`} />
            <Tile label="Goals and habits" value={`${fmt(state.data.totals.goals)} / ${fmt(state.data.totals.habits)}`} />
            <Tile label="AI requests today" value={fmt(state.data.totals.aiToday)} hint={`${fmt(state.data.totals.aiUsersToday)} people`} />
            <Tile label="Phone notifications on" value={fmt(state.data.totals.pushSubs)} hint={`${fmt(state.data.totals.checkins)} check-ins done`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <DailyBars title="Sign-ups per day" data={state.data.signupsByDay} unit="sign-ups" />
            <DailyBars title="AI requests per day" data={state.data.aiByDay} unit="requests" />
          </div>

          <section className="bg-paper rounded-2xl border border-mist p-5 space-y-3">
            <h2 className="font-semibold text-ink">
              Feedback {state.data.feedback ? `(${fmt(state.data.totals.feedback)})` : ''}
            </h2>
            {state.data.feedback === null ? (
              <p className="text-sm text-stone">
                The feedback table doesn't exist yet. Run supabase/migrations/20261216_feedback.sql in the Supabase SQL
                Editor.
              </p>
            ) : state.data.feedback.length === 0 ? (
              <p className="text-sm text-stone">No feedback yet.</p>
            ) : (
              <ul className="divide-y divide-mist">
                {state.data.feedback.map((f) => (
                  <li key={f.id} className="py-3 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone">
                      <span className="px-2 py-0.5 rounded-pill bg-lilac text-ink font-semibold capitalize">{f.kind}</span>
                      <span>{when(f.created_at)}</span>
                      {f.page && <span>on {f.page}</span>}
                      {f.email && (
                        <a className="text-wine font-semibold" href={`mailto:${f.email}`}>
                          {f.email}
                        </a>
                      )}
                    </div>
                    <p className="text-sm text-ink whitespace-pre-line">{f.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-paper rounded-2xl border border-mist p-5 space-y-3">
            <h2 className="font-semibold text-ink">Newest people (last 50)</h2>
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-left text-xs text-stone">
                    <th className="py-2 font-medium">Email</th>
                    <th className="py-2 font-medium">Signed up with</th>
                    <th className="py-2 font-medium">Joined</th>
                    <th className="py-2 font-medium">Last sign-in</th>
                  </tr>
                </thead>
                <tbody>
                  {state.data.recentUsers.map((u) => (
                    <tr key={u.id} className="border-t border-mist">
                      <td className="py-2 text-ink truncate max-w-[240px]">{u.email || '(no email)'}</td>
                      <td className="py-2 text-stone capitalize">{u.provider}</td>
                      <td className="py-2 text-stone">{when(u.createdAt)}</td>
                      <td className="py-2 text-stone">{when(u.lastSignInAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
