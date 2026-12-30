import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarCheck, Check, MessageCircle, X } from 'lucide-react';
import type { Task, UserState } from '../../types';
import { coachMessageForWeek, summarizeWeek } from '../../services/weekReview';
import { relativeDay, toLocalISODate } from '../../services/storage';
import { MascotAvatar } from './MascotAvatar';

interface WeeklyReviewModalProps {
  isOpen: boolean;
  state: UserState;
  onClose: () => void;
  onMoveTask: (task: Task, dueDate: string) => void;
  onDeleteTask: (id: string) => void;
  onSaveFocus: (focus: string) => void;
  onAskCoach: (message: string) => void;
}

const MOOD_WORD = ['', 'Rough', 'Not great', 'Okay', 'Good', 'Great'];

const tomorrowISO = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toLocalISODate(d);
};

const dayLetter = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short' });
};

const Stat = ({ value, label }: { value: string; label: string }) => (
  <div className="flex-1 min-w-0 p-3 rounded-2xl bg-parchment">
    <p className="text-2xl font-bold text-ink tabular-nums">{value}</p>
    <p className="text-xs text-stone mt-0.5">{label}</p>
  </div>
);

export const WeeklyReviewModal = ({
  isOpen,
  state,
  onClose,
  onMoveTask,
  onDeleteTask,
  onSaveFocus,
  onAskCoach,
}: WeeklyReviewModalProps) => {
  const week = useMemo(() => summarizeWeek(state), [state]);
  const [focus, setFocus] = useState(state.primaryFocus || '');
  const [focusSaved, setFocusSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [hoverDay, setHoverDay] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFocus(state.primaryFocus || '');
    setFocusSaved(false);
    setConfirmDelete(null);
    // Reset only when it opens.
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxDone = Math.max(1, ...week.donePerDay);
  const shown = hoverDay === null ? null : { day: week.days[hoverDay], n: week.donePerDay[hoverDay] };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="week-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-xl bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 sm:p-7 space-y-6 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-7"
      >
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
        <button
          onClick={onClose}
          aria-label="Close your week"
          className="absolute top-5 right-5 p-1.5 rounded-xl text-stone hover:text-ink hover:bg-parchment transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="pr-8 space-y-1">
          <p className="text-xs font-semibold text-wine flex items-center gap-1.5">
            <CalendarCheck className="w-4 h-4" />
            {week.rangeLabel}
          </p>
          <h2 id="week-title" className="text-2xl font-bold tracking-tight text-ink">
            Your week
          </h2>
          <p className="text-sm text-stone">{week.headline}</p>
        </div>

        {/* Numbers */}
        <div className="flex gap-2.5">
          <Stat value={week.planned ? `${week.done}/${week.planned}` : '0'} label="Tasks done" />
          <Stat value={String(week.habitCheckins)} label="Habit check-ins" />
          <Stat
            value={week.moodAverage ? MOOD_WORD[Math.round(week.moodAverage)] : String(week.checkinCount)}
            label={week.moodAverage ? 'Average mood' : 'Check-ins'}
          />
        </div>

        {/* Tasks done per day */}
        {week.planned > 0 && (
          <section className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-semibold text-ink">Tasks done each day</h3>
              <p className="text-xs text-stone tabular-nums" aria-live="polite">
                {shown
                  ? `${relativeDay(shown.day)}: ${shown.n} done`
                  : week.bestDay
                    ? `Best day: ${relativeDay(week.bestDay)}`
                    : ''}
              </p>
            </div>
            <div className="flex items-end gap-[2px] h-24" onMouseLeave={() => setHoverDay(null)}>
              {week.days.map((day, i) => (
                <div
                  key={day}
                  className="flex-1 h-full flex flex-col justify-end items-center gap-1"
                  onMouseEnter={() => setHoverDay(i)}
                  role="img"
                  aria-label={`${relativeDay(day)}: ${week.donePerDay[i]} done`}
                >
                  <span className="text-[11px] text-stone tabular-nums">{week.donePerDay[i] || ''}</span>
                  <div
                    className={`w-full max-w-[36px] rounded-t-[4px] ${hoverDay === i ? 'bg-ink' : 'bg-wine'}`}
                    style={{
                      height: week.donePerDay[i] ? `${Math.max(8, (week.donePerDay[i] / maxDone) * 70)}%` : '2px',
                      opacity: week.donePerDay[i] ? 1 : 0.25,
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-[2px]" aria-hidden="true">
              {week.days.map((day) => (
                <span key={day} className="flex-1 text-center text-[11px] text-stone">
                  {dayLetter(day)}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* What went well */}
        {week.wins.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">What went well</h3>
            <ul className="space-y-1.5">
              {week.wins.map((w) => (
                <li key={w.day} className="flex gap-2.5 text-sm text-ink">
                  <Check className="w-4 h-4 mt-0.5 text-success shrink-0" strokeWidth={3} aria-hidden="true" />
                  <span>
                    {w.text} <span className="text-xs text-stone">· {relativeDay(w.day)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Habits */}
        {week.habits.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">Habits</h3>
            <ul className="space-y-2.5">
              {week.habits.map(({ habit, done, target, streak }) => (
                <li key={habit.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-ink truncate">{habit.title}</span>
                    <span className="text-xs text-stone shrink-0 tabular-nums">
                      {done} of {target}
                      {streak > 1 ? ` · ${streak} days in a row` : ''}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-mist overflow-hidden">
                    <div
                      className={`h-full rounded-full ${done >= target ? 'bg-success' : 'bg-wine'}`}
                      style={{ width: `${Math.min(100, (done / target) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Goals */}
        {week.goals.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">Goals</h3>
            <ul className="space-y-2.5">
              {week.goals.slice(0, 4).map(({ goal, percent, label }) => (
                <li key={goal.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-ink truncate">{goal.title}</span>
                    <span className="text-xs text-stone shrink-0">{label}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-mist overflow-hidden">
                    <div className="h-full rounded-full bg-violet" style={{ width: `${percent}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Still open */}
        {week.open.length > 0 && (
          <section className="space-y-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">Still open</h3>
              <p className="text-xs text-stone">Move what still matters. Let go of what doesn't.</p>
            </div>
            <ul className="divide-y divide-mist border-y border-mist">
              {week.open.slice(0, 8).map((t) => (
                <li key={t.id} className="py-2.5 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-ink truncate">{t.title}</p>
                    <p className="text-xs text-stone">{relativeDay(t.dueDate)}</p>
                  </div>
                  <button
                    onClick={() => onMoveTask(t, tomorrowISO())}
                    className="shrink-0 min-h-[36px] px-3 rounded-xl bg-parchment border border-mist text-xs font-semibold text-ink hover:border-wine"
                  >
                    Tomorrow
                  </button>
                  <button
                    onClick={() => {
                      if (confirmDelete === t.id) {
                        onDeleteTask(t.id);
                        setConfirmDelete(null);
                      } else setConfirmDelete(t.id);
                    }}
                    className={`shrink-0 min-h-[36px] px-3 rounded-xl text-xs font-semibold ${
                      confirmDelete === t.id ? 'bg-danger text-white' : 'text-stone hover:text-ink'
                    }`}
                  >
                    {confirmDelete === t.id ? 'Delete it' : 'Let go'}
                  </button>
                </li>
              ))}
            </ul>
            {week.open.length > 8 && <p className="text-xs text-stone">And {week.open.length - 8} more in Planner.</p>}
          </section>
        )}

        {/* Next week */}
        <section className="space-y-2">
          <label htmlFor="week-focus" className="text-sm font-semibold text-ink block">
            One thing to focus on next week
          </label>
          <div className="flex gap-2">
            <input
              id="week-focus"
              value={focus}
              maxLength={120}
              onChange={(e) => {
                setFocus(e.target.value);
                setFocusSaved(false);
              }}
              placeholder="For example: finish my essay draft"
              className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-parchment border border-mist text-sm text-ink placeholder:text-stone focus:outline-none focus:border-wine"
            />
            <button
              onClick={() => {
                onSaveFocus(focus.trim());
                setFocusSaved(true);
              }}
              disabled={!focus.trim() || focus.trim() === (state.primaryFocus || '') }
              className="shrink-0 min-h-[44px] px-4 rounded-xl bg-wine text-white text-sm font-semibold disabled:opacity-40"
            >
              {focusSaved ? 'Saved' : 'Save'}
            </button>
          </div>
        </section>

        {/* Coach */}
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-lilac">
          <MascotAvatar size="xs" />
          <p className="flex-1 text-sm text-ink">Want help planning next week? The coach will use this review.</p>
        </div>
        <div className="flex flex-col-reverse sm:flex-row gap-2.5">
          <button
            onClick={onClose}
            className="sm:flex-1 min-h-[48px] px-4 rounded-xl bg-paper border border-mist text-sm font-semibold text-ink hover:border-wine"
          >
            Done
          </button>
          <button
            onClick={() => onAskCoach(coachMessageForWeek(week, focus))}
            className="sm:flex-1 min-h-[48px] px-4 rounded-xl bg-wine text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90"
          >
            <MessageCircle className="w-4 h-4" />
            Plan next week with the coach
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
