import { useEffect, useMemo, useState } from 'react';
import { Bell, BellRing, Check, Clock, X } from 'lucide-react';
import type { Task } from '../../types';
import { todayISO } from '../../services/storage';
import { showLocalNotification } from '../../services/push';

interface ReminderBannerProps {
  tasks: Task[];
  onToggleTask: (id: string) => void;
  onOpenPlanner: () => void;
  /** Keep sending alerts but show nothing (Today and Coach have their own "up next"). */
  quiet?: boolean;
  /** Phone or desktop alerts for tasks (Settings > Reminders and check-ins). */
  alerts?: boolean;
}

/** How long before a task's due time it counts as "starting soon". */
const SOON_MINUTES = 15;
const CHECK_EVERY_MS = 30_000;
const MAX_SHOWN = 3;

type ReminderKind = 'soon' | 'late';
interface Reminder {
  task: Task;
  kind: ReminderKind;
  minutes: number;
}

const minutesOfDay = (hhmm: string): number | null => {
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

const dismissedKey = () => `candence_reminders_dismissed_${todayISO()}`;
const notifiedKey = () => `candence_reminders_notified_${todayISO()}`;

const readIds = (key: string): string[] => {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
};
const writeIds = (key: string, ids: string[]) => {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    /* storage full or blocked: reminders still work for this visit */
  }
};

const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

/** Today's unfinished tasks that are due within the next 15 minutes or already past due. */
export const findReminders = (tasks: Task[], now: Date, dismissed: string[]): Reminder[] => {
  const today = todayISO();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return tasks
    .filter((t) => !t.completed && t.dueDate === today && t.dueTime && !dismissed.includes(t.id))
    .map((task) => {
      const due = minutesOfDay(task.dueTime!);
      if (due === null) return null;
      const diff = due - nowMin;
      if (diff > SOON_MINUTES) return null;
      return { task, kind: diff >= 0 ? 'soon' : 'late', minutes: Math.abs(diff) } as Reminder;
    })
    .filter((r): r is Reminder => r !== null)
    .sort((a, b) => (a.task.dueTime! < b.task.dueTime! ? -1 : 1));
};

const describe = ({ kind, minutes }: Reminder) => {
  if (kind === 'soon') return minutes === 0 ? 'Starting now' : `Starts in ${minutes} min`;
  if (minutes < 60) return `${minutes} min overdue`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hr${hours > 1 ? 's' : ''} overdue`;
};

export const ReminderBanner = ({ tasks, onToggleTask, onOpenPlanner, quiet = false, alerts = true }: ReminderBannerProps) => {
  const [now, setNow] = useState(() => new Date());
  const [dismissed, setDismissed] = useState<string[]>(() => readIds(dismissedKey()));
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    notificationsSupported() ? Notification.permission : 'unsupported',
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), CHECK_EVERY_MS);
    return () => window.clearInterval(timer);
  }, []);

  const reminders = useMemo(() => findReminders(tasks, now, dismissed), [tasks, now, dismissed]);

  // Phone or desktop alert once per task per day, when the user allowed them.
  useEffect(() => {
    if (permission !== 'granted' || !alerts) return;
    const notified = readIds(notifiedKey());
    const fresh = reminders.filter((r) => r.kind === 'soon' && !notified.includes(r.task.id));
    if (fresh.length === 0) return;
    fresh.forEach((r) => {
      showLocalNotification(`Coming up: ${r.task.title}`, {
        body: `${describe(r)} · ${r.task.dueTime}`,
        icon: '/icon-192.png',
        badge: '/badge-96.png',
        // Same tag as the server's push for this task, so a phone never shows it twice.
        tag: `candence-task-${r.task.id}`,
      });
    });
    writeIds(notifiedKey(), [...notified, ...fresh.map((r) => r.task.id)]);
  }, [reminders, permission, alerts]);

  // On screen, only what's starting soon or just slipped (older ones live on Today).
  const onScreen = reminders.filter((r) => r.kind === 'soon' || r.minutes <= 60);
  if (quiet || onScreen.length === 0) return null;

  const dismiss = (id: string) => {
    const next = [...dismissed, id];
    setDismissed(next);
    writeIds(dismissedKey(), next);
  };

  const enableAlerts = async () => {
    if (!notificationsSupported()) return;
    setPermission(await Notification.requestPermission());
  };

  const shown = onScreen.slice(0, MAX_SHOWN);
  const hidden = onScreen.length - shown.length;

  return (
    <section
      aria-label="Task reminders"
      aria-live="polite"
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-4"
    >
      <div className="bg-paper border border-mist rounded-2xl p-3 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-wine">
            <BellRing className="w-4 h-4" />
            <span>
              {onScreen.length === 1 ? 'Coming up' : `${onScreen.length} tasks coming up`}
            </span>
          </div>
          {permission === 'default' && (
            <button
              onClick={enableAlerts}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-violet hover:underline"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Turn on alerts</span>
            </button>
          )}
        </div>

        <ul className="space-y-1.5">
          {shown.map((r) => (
            <li
              key={r.task.id}
              className="flex items-center gap-3 p-2.5 rounded-xl bg-parchment border border-mist"
            >
              <span
                className={`shrink-0 w-2 h-2 rounded-full ${r.kind === 'late' ? 'bg-wine' : 'bg-violet'}`}
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-ink truncate">{r.task.title}</p>
                <p className="text-[12px] text-stone flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>
                    {r.task.dueTime} · {describe(r)}
                  </span>
                </p>
              </div>
              <button
                onClick={() => onToggleTask(r.task.id)}
                aria-label={`Mark "${r.task.title}" as done`}
                className="shrink-0 inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-wine text-white text-[12px] font-semibold hover:opacity-90"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Done</span>
              </button>
              <button
                onClick={() => dismiss(r.task.id)}
                aria-label={`Dismiss reminder for "${r.task.title}"`}
                className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg text-stone hover:text-ink hover:bg-mist"
              >
                <X className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>

        {hidden > 0 && (
          <button onClick={onOpenPlanner} className="text-[12px] font-medium text-violet hover:underline">
            +{hidden} more in your planner
          </button>
        )}
      </div>
    </section>
  );
};
