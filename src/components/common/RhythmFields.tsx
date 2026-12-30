import { useEffect, useState } from 'react';
import { Bell, BellOff, CircleCheck, Clock, Moon, Share, Smartphone, Sun } from 'lucide-react';
import type { DailyRhythm } from '../../types';
import { fromMinutes, toMinutes } from '../../services/storage';
import { disablePush, enablePush, getPushSupport, isPushEnabled } from '../../services/push';

interface RhythmFieldsProps {
  value: DailyRhythm;
  onChange: (next: DailyRhythm) => void;
  /** Needed to save this device's notification subscription. */
  userId?: string;
}

const timeInput =
  'w-full px-3 py-2 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors';

const Toggle = ({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={onClick}
    className={`relative shrink-0 w-[51px] h-[31px] rounded-full transition-colors duration-200 ${
      on ? 'bg-success' : 'bg-mist'
    }`}
  >
    <span
      className={`absolute top-0.5 left-0.5 w-[27px] h-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_1px_1px_rgba(0,0,0,0.16)] transition-transform duration-200 ease-sheet ${
        on ? 'translate-x-5' : ''
      }`}
    />
  </button>
);

/** Phone notification status and the switch to turn them on for this device. */
export const NotificationSetup = ({ userId }: { userId?: string }) => {
  const support = getPushSupport();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    isPushEnabled().then(setEnabled);
  }, []);

  const turnOn = async () => {
    if (!userId) return;
    setBusy(true);
    setMessage(null);
    const result = await enablePush(userId);
    setBusy(false);
    if (result === 'enabled') setEnabled(true);
    else if (result === 'denied')
      setMessage('Notifications are blocked. Allow them for this site in your browser or phone settings, then try again.');
    else setMessage("Couldn't turn on notifications on this device. Please try again in a moment.");
  };

  const turnOff = async () => {
    if (!userId) return;
    setBusy(true);
    await disablePush(userId);
    setBusy(false);
    setEnabled(false);
  };

  return (
    <div className="p-3.5 rounded-xl bg-parchment border border-mist space-y-2">
      <div className="flex items-center gap-2 text-xs font-semibold text-ink">
        <Smartphone className="w-4 h-4 text-wine" />
        <span>Phone notifications</span>
      </div>

      {support === 'supported' &&
        (enabled ? (
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-lagoon flex items-center gap-1.5">
              <CircleCheck className="w-4 h-4" /> On for this device
            </span>
            <button
              type="button"
              onClick={turnOff}
              disabled={busy}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-stone hover:text-ink"
            >
              <BellOff className="w-3.5 h-3.5" /> Turn off
            </button>
          </div>
        ) : (
          <>
            <p className="text-[12px] text-stone">
              Get your morning check-in and evening reflection on this device, even when Candence is closed.
            </p>
            <button
              type="button"
              onClick={turnOn}
              disabled={busy || !userId}
              className="w-full py-2.5 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90 inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Bell className="w-4 h-4" />
              <span>{busy ? 'Turning on...' : 'Turn on notifications'}</span>
            </button>
          </>
        ))}

      {support === 'ios-needs-install' && (
        <div className="text-[12px] text-stone space-y-1.5">
          <p>On iPhone and iPad, notifications work once Candence is on your Home Screen (iOS 16.4 or later):</p>
          <ol className="list-decimal pl-4 space-y-0.5">
            <li className="flex-wrap">
              Tap the Share button <Share className="inline w-3 h-3 -mt-0.5" /> in Safari.
            </li>
            <li>Choose "Add to Home Screen", then tap Add.</li>
            <li>Open Candence from your Home Screen and turn notifications on here.</li>
          </ol>
        </div>
      )}

      {support === 'unsupported' && (
        <p className="text-[12px] text-stone">
          This browser can't show notifications. Use Chrome on Android, or add Candence to your iPhone Home Screen.
        </p>
      )}

      {support === 'not-configured' && (
        <p className="text-[12px] text-stone">Phone notifications are coming soon. Check-ins will still appear when you open Candence.</p>
      )}

      {message && <p className="text-[12px] text-wine">{message}</p>}
    </div>
  );
};

/** Wake and sleep times, check-in times, and notifications. */
export const RhythmFields = ({ value, onChange, userId }: RhythmFieldsProps) => {
  const set = (patch: Partial<DailyRhythm>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-xs font-medium text-stone block mb-1.5">I usually wake up at</span>
          <input
            type="time"
            value={value.wakeTime}
            onChange={(e) =>
              e.target.value &&
              set({ wakeTime: e.target.value, morningCheckinTime: fromMinutes(toMinutes(e.target.value) + 30) })
            }
            className={timeInput}
          />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-stone block mb-1.5">I usually sleep at</span>
          <input
            type="time"
            value={value.sleepTime}
            onChange={(e) =>
              e.target.value &&
              set({ sleepTime: e.target.value, eveningReflectionTime: fromMinutes(toMinutes(e.target.value) - 90) })
            }
            className={timeInput}
          />
        </label>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-3 p-3 rounded-xl border border-mist bg-paper">
          <Sun className="w-4 h-4 text-wine shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-ink">Morning check-in</div>
            <div className="text-[12px] text-stone">Set your energy and top 3 priorities.</div>
          </div>
          <input
            type="time"
            aria-label="Morning check-in time"
            value={value.morningCheckinTime}
            disabled={!value.morningCheckinEnabled}
            onChange={(e) => e.target.value && set({ morningCheckinTime: e.target.value })}
            className="w-[8rem] shrink-0 px-2 py-1.5 rounded-lg bg-parchment border border-mist text-xs text-ink disabled:opacity-40"
          />
          <Toggle
            on={value.morningCheckinEnabled}
            onClick={() => set({ morningCheckinEnabled: !value.morningCheckinEnabled })}
            label="Morning check-in"
          />
        </div>
        <div className="flex items-center gap-3 p-3 rounded-xl border border-mist bg-paper">
          <Moon className="w-4 h-4 text-violet shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-ink">Evening reflection</div>
            <div className="text-[12px] text-stone">Review your day and set up tomorrow.</div>
          </div>
          <input
            type="time"
            aria-label="Evening reflection time"
            value={value.eveningReflectionTime}
            disabled={!value.eveningReflectionEnabled}
            onChange={(e) => e.target.value && set({ eveningReflectionTime: e.target.value })}
            className="w-[8rem] shrink-0 px-2 py-1.5 rounded-lg bg-parchment border border-mist text-xs text-ink disabled:opacity-40"
          />
          <Toggle
            on={value.eveningReflectionEnabled}
            onClick={() => set({ eveningReflectionEnabled: !value.eveningReflectionEnabled })}
            label="Evening reflection"
          />
        </div>
        <div className="flex items-center gap-3 p-3 rounded-xl border border-mist bg-paper">
          <Clock className="w-4 h-4 text-wine shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-ink">Task reminders</div>
            <div className="text-[12px] text-stone">A nudge about 15 minutes before a task's time.</div>
          </div>
          <Toggle
            on={value.taskRemindersEnabled !== false}
            onClick={() => set({ taskRemindersEnabled: value.taskRemindersEnabled === false })}
            label="Task reminders"
          />
        </div>
      </div>

      {(value.morningCheckinEnabled || value.eveningReflectionEnabled || value.taskRemindersEnabled !== false) && (
        <NotificationSetup userId={userId} />
      )}
    </div>
  );
};
