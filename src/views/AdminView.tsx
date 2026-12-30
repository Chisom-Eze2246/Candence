import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BellRing, Check, Copy, KeyRound, RefreshCw } from 'lucide-react';
import { supabase } from '../services/supabase';
import { formatShortDate } from '../services/storage';

interface NotificationStatus {
  ok: boolean;
  missing: string[];
  problem: string | null;
}

interface AdminStats {
  generatedAt: string;
  notifications?: NotificationStatus;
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

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** One key to copy into Vercel. */
const KeyField = ({ name, value, note }: { name: string; value: string; note: string }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-stone">
        Vercel name: <strong className="text-ink font-mono">{name}</strong> · {note}
      </p>
      <div className="flex items-center gap-2">
        <code className="flex-1 min-w-0 break-all px-3 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink font-mono">
          {value}
        </code>
        <button
          onClick={() => navigator.clipboard?.writeText(value).then(() => setCopied(true))}
          className="shrink-0 min-h-[40px] px-3 rounded-xl bg-wine text-white text-sm font-semibold inline-flex items-center gap-1.5"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
};

/** Phone notification status, and a button that makes a new key pair in this browser only. */
const NotificationKeys = ({ status }: { status?: NotificationStatus }) => {
  const [keys, setKeys] = useState<{ publicKey: string; privateKey: string } | null>(null);
  const [error, setError] = useState('');

  const makeKeys = async () => {
    setError('');
    try {
      const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
      const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
      if (raw.length !== 65 || !jwk.d) throw new Error('bad key');
      setKeys({ publicKey: toBase64Url(raw), privateKey: jwk.d });
    } catch {
      setError("This browser couldn't make keys. Try Chrome, Safari or Edge on a computer.");
    }
  };

  return (
    <section className="bg-paper rounded-2xl border border-mist p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-semibold text-ink flex items-center gap-2">
          <BellRing className="w-5 h-5 text-wine" />
          Phone notifications
        </h2>
        {status && (
          <span
            className={`shrink-0 px-2.5 py-1 rounded-pill text-xs font-semibold ${
              status.ok ? 'bg-success/10 text-ink' : 'bg-danger/[0.07] text-ink'
            }`}
          >
            {status.ok ? 'Keys look right' : 'Needs fixing'}
          </span>
        )}
      </div>
      {status && !status.ok && (
        <p className="text-sm text-ink">
          {status.missing.length > 0 && <>Missing in Vercel: {status.missing.join(', ')}. </>}
          {status.problem}
        </p>
      )}

      {!keys ? (
        <div className="space-y-2">
          <p className="text-sm text-stone leading-relaxed">
            Lost your keys, or they don't match? Make a new pair here. They're created in this browser and never sent
            anywhere, so only you see them. Anyone who already turned on notifications will need to turn them on again
            (Candence does this by itself the next time they open the app).
          </p>
          <button
            onClick={makeKeys}
            className="min-h-[44px] px-4 rounded-xl bg-paper border border-mist text-sm font-semibold text-ink inline-flex items-center gap-2 hover:border-wine"
          >
            <KeyRound className="w-4 h-4" />
            Make new notification keys
          </button>
          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
      ) : (
        <div className="space-y-4">
          <KeyField name="VITE_VAPID_PUBLIC_KEY" value={keys.publicKey} note="the long one" />
          <KeyField name="VAPID_PRIVATE_KEY" value={keys.privateKey} note="the short one, keep it secret" />
          <ol className="list-decimal pl-5 text-sm text-ink space-y-1.5 leading-relaxed">
            <li>
              In Vercel, open <strong>candence &gt; Settings &gt; Environment Variables</strong>.
            </li>
            <li>
              Edit <strong className="font-mono">VITE_VAPID_PUBLIC_KEY</strong> and paste the long key. Do it for every row
              (Production, Preview, Development).
            </li>
            <li>
              Edit <strong className="font-mono">VAPID_PRIVATE_KEY</strong> and paste the short key, again in every row.
            </li>
            <li>
              Go to <strong>Deployments</strong>, click <strong>⋯</strong> on the newest one, then{' '}
              <strong>Redeploy</strong>.
            </li>
            <li>Come back here and tap Refresh. This card should say "Keys look right".</li>
          </ol>
          <p className="text-xs text-stone">
            Don't close this page until both are saved: the keys aren't stored anywhere else. Never paste them into chat
            or email.
          </p>
        </div>
      )}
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

          <NotificationKeys status={state.data.notifications} />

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
