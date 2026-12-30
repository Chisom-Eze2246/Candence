import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { CalendarCheck, Check, ChevronRight, Moon, Plus, Sparkles, Sun, Sunrise, Sunset, X, type LucideIcon } from 'lucide-react';
import { MascotAvatar } from '../components/common/MascotAvatar';
import { TaskRow, taskTime } from '../components/common/TaskRow';
import type { EnergyLevel, Task, UserState, ViewId } from '../types';
import { currentStreak, relativeDay, todayISO, toMinutes } from '../services/storage';
import { findCheckin } from '../services/rhythm';
import { goalProgress } from '../services/goals';
import { Burst, Bump, DrawCheck, useFirstShow, useFlip } from '../components/common/motion';

interface DashboardViewProps {
  state: UserState;
  onToggleTask(id: string): void;
  onCheckHabit(id: string): void;
  onSetEnergy(e: EnergyLevel): void;
  onNavigate(v: ViewId): void;
  onOpenNewTask(): void;
  onOpenAIPlanner(): void;
  onOpenWeekReview(): void;
  /** Sundays and Mondays, until the review is opened or dismissed. */
  suggestWeekReview: boolean;
  onDismissWeekReview(): void;
}

const ENERGY: { level: EnergyLevel; label: string }[] = [
  { level: 'high', label: 'High' },
  { level: 'medium', label: 'Steady' },
  { level: 'low', label: 'Low' },
];

const COACH_LINE: Record<EnergyLevel, string> = {
  high: 'You have energy today. Start with your hardest task while it lasts.',
  medium: 'A steady day. Finish one thing before you start the next.',
  low: 'Go easy today. Do the small, light tasks first and rest when you need to.',
};

interface Part {
  id: 'earlier' | 'anytime' | 'morning' | 'afternoon' | 'evening';
  label: string;
  hint: string;
  icon: LucideIcon;
  from: number;
  to: number;
}

const PARTS: Part[] = [
  { id: 'morning', label: 'Morning', hint: 'Until 12:00', icon: Sunrise, from: 0, to: 12 * 60 },
  { id: 'afternoon', label: 'Afternoon', hint: '12:00 to 17:00', icon: Sun, from: 12 * 60, to: 17 * 60 },
  { id: 'evening', label: 'Evening', hint: 'From 17:00', icon: Sunset, from: 17 * 60, to: 24 * 60 },
];

const greetingFor = (mins: number) =>
  mins < 12 * 60 ? 'Good morning' : mins < 17 * 60 ? 'Good afternoon' : 'Good evening';

const byTime = (a: Task, b: Task) => (taskTime(a) || '99:99').localeCompare(taskTime(b) || '99:99');

/** Re-render every minute so "Now" and "Up next" stay current. */
const useMinute = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return now;
};

/** True from the md breakpoint (768px) up, matching Tailwind's md: classes. */
const useIsDesktop = () => {
  const query = '(min-width: 768px)';
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return match;
};

/** Keeps a list's rows sliding smoothly when a finished task sinks below the open ones. */
const FlipStack = ({ children }: { children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  useFlip(ref);
  return (
    <div ref={ref} className="relative space-y-2">
      {children}
    </div>
  );
};

const ProgressRing = ({ done, total }: { done: number; total: number }) => {
  const pct = total ? done / total : 0;
  const r = 26;
  const c = 2 * Math.PI * r;
  const allDone = total > 0 && done === total;
  // Glow once each time another task is finished (not on first show).
  const prev = useRef(done);
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    if (done > prev.current) setPulse((p) => p + 1);
    prev.current = done;
  }, [done]);
  return (
    <div key={pulse} className={`relative w-16 h-16 shrink-0 ${pulse ? 'ring-pulse' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" className="stroke-mist" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          className="stroke-wine transition-[stroke-dashoffset] duration-700 ease-sheet"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-ink">
        {allDone ? (
          <span className="text-wine">
            <DrawCheck animate={pulse > 0} className="w-6 h-6" />
          </span>
        ) : (
          <Bump value={done}>
            {done}/{total}
          </Bump>
        )}
      </span>
    </div>
  );
};

/** Today's habit check: a ring draws around it, it fills with a pop, and sparks burst out. */
const HabitDot = ({ done, animate }: { done: boolean; animate: boolean }) => (
  <span className="relative w-[22px] h-[22px] shrink-0">
    {animate && (
      <svg viewBox="0 0 28 28" className="absolute -inset-[3px] w-[28px] h-[28px] -rotate-90" aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="none" strokeWidth="2" className="stroke-success ring-draw" />
      </svg>
    )}
    <span
      key={animate ? 'on' : 'off'}
      className={`absolute inset-0 rounded-full flex items-center justify-center transition-colors ${
        done ? 'bg-success text-white' : 'border-2 border-stone/40'
      } ${animate ? 'pop' : ''}`}
    >
      {done && <DrawCheck animate={animate} />}
    </span>
    {animate && <Burst distance={20} />}
  </span>
);

export const DashboardView = ({
  state,
  onToggleTask,
  onCheckHabit,
  onSetEnergy,
  onNavigate,
  onOpenNewTask,
  onOpenAIPlanner,
  onOpenWeekReview,
  suggestWeekReview,
  onDismissWeekReview,
}: DashboardViewProps) => {
  const now = useMinute();
  const isDesktop = useIsDesktop();
  // Sections rise in one after another the first time Today opens in a visit.
  const firstShow = useFirstShow('today');
  const enter = (i: number): { className: string; style?: CSSProperties } =>
    firstShow ? { className: 'rise-in', style: { animationDelay: `${i * 70}ms` } } : { className: '' };
  // "Mark as done" on the Up next card: show the check, then move on to the next task.
  const [finishingId, setFinishingId] = useState<string | null>(null);
  const finishUpNext = (id: string) => {
    if (finishingId) return;
    setFinishingId(id);
    window.setTimeout(() => {
      onToggleTask(id);
      setFinishingId(null);
    }, 420);
  };
  const [checkedHabit, setCheckedHabit] = useState<string | null>(null);
  // The task that was Up next when Today opened; a new one slides in after it's done.
  const firstUpNext = useRef<string | undefined>(undefined);
  const today = todayISO();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const earlier = state.tasks.filter((t) => t.dueDate && t.dueDate < today && !t.completed).sort(byTime);
  const todays = state.tasks.filter((t) => !t.dueDate || t.dueDate === today).sort(byTime);
  // Within each part of the day, finished tasks sink below the open ones.
  const openFirst = (list: Task[]) => [...list].sort((a, b) => Number(a.completed) - Number(b.completed));
  const all = [...earlier, ...todays];
  const doneCount = all.filter((t) => t.completed).length;
  const open = all.filter((t) => !t.completed);

  // Up next: anything overdue first, then the first open task that hasn't ended long ago.
  const upNext =
    earlier[0] ||
    todays.find((t) => !t.completed && (!taskTime(t) || toMinutes(taskTime(t)) + (t.durationMinutes || 30) >= nowMins)) ||
    open[0];
  if (firstUpNext.current === undefined) firstUpNext.current = upNext?.id ?? '';
  const upNextLate = !!upNext && (earlier.includes(upNext) || (!!taskTime(upNext) && toMinutes(taskTime(upNext)) + (upNext.durationMinutes || 30) < nowMins));

  const goalTitle = (t: Task) => state.goals.find((g) => g.id === t.goalId)?.title;
  const morning = findCheckin(state.checkins, 'morning');
  const currentPart = PARTS.find((p) => nowMins >= p.from && nowMins < p.to)?.id;

  const sections: { part: Part | { id: 'earlier' | 'anytime'; label: string; hint: string; icon: LucideIcon }; tasks: Task[] }[] = [
    { part: { id: 'earlier', label: 'Overdue', hint: 'From earlier days', icon: Moon }, tasks: earlier },
    ...PARTS.map((p) => ({
      part: p,
      tasks: todays.filter((t) => {
        const tt = taskTime(t);
        if (!tt) return false;
        const m = toMinutes(tt);
        return m >= p.from && m < p.to;
      }),
    })),
    { part: { id: 'anytime', label: 'Anytime today', hint: 'No set time', icon: Sun }, tasks: todays.filter((t) => !taskTime(t)) },
  ];

  const habitsDone = state.habits.filter((h) => h.completedDates.includes(today)).length;
  const activeGoals = state.goals.filter((g) => g.status !== 'completed').slice(0, 3);

  // Shown in the header on larger screens and under "Up next" on phones.
  // The tour targets only the copy that's visible.
  const actions = (desktop: boolean) => (
    <>
          <button
            data-tour={desktop === isDesktop ? 'ai-plan' : undefined}
            onClick={onOpenAIPlanner}
            className="flex-1 lg:flex-none min-h-[44px] px-4 rounded-xl bg-paper border border-mist text-sm font-semibold text-ink hover:border-wine transition-colors inline-flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-violet" />
            Plan my day
          </button>
          <button
            onClick={onOpenNewTask}
            className="flex-1 lg:flex-none min-h-[44px] px-4 rounded-xl bg-wine text-white text-sm font-semibold hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add task
          </button>
    </>
  );

  const coachRow = (desktop: boolean) => (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <MascotAvatar size="xs" />
          <p className="text-sm text-stone leading-relaxed pt-0.5">
            {morning?.intention ? (
              <>
                <span className="text-ink font-medium">Your focus today: </span>
                {morning.intention}
              </>
            ) : (
              COACH_LINE[state.currentEnergy]
            )}
          </p>
        </div>
        <div
          data-tour={desktop === isDesktop ? 'energy' : undefined}
          role="radiogroup"
          aria-label="Your energy today"
          className="flex items-center gap-2 shrink-0"
        >
          <span className="text-xs text-stone">Energy</span>
          <div className="grid grid-cols-3 p-0.5 rounded-xl bg-mist/70">
            {ENERGY.map(({ level, label }) => {
              const active = state.currentEnergy === level;
              return (
                <button
                  key={level}
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSetEnergy(level)}
                  className={`px-3 min-h-[34px] rounded-[10px] text-xs font-semibold transition-all ${
                    active ? 'bg-paper text-ink shadow-xs' : 'text-stone hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Greeting */}
      <header className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 ${enter(0).className}`} style={enter(0).style}>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone">
            {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-ink">
            {greetingFor(nowMins)}, {state.name}
          </h1>
          {state.primaryFocus && (
            <p className="text-sm text-stone">
              This week: <span className="text-ink font-medium">{state.primaryFocus}</span>
            </p>
          )}
        </div>
        <div className="hidden md:flex gap-2">{actions(true)}</div>
      </header>

      <div className={`hidden md:block ${enter(1).className}`} style={enter(1).style}>{coachRow(true)}</div>


      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {/* Phones: the next task comes first, then the actions and energy. */}
          {/* Up next */}
          <section
            aria-label="Up next"
            className={`bg-paper rounded-3xl border border-mist p-5 sm:p-6 shadow-xs ${enter(1).className}`}
            style={enter(1).style}
          >
            {all.length === 0 ? (
              <div className="text-center space-y-3 py-4">
                <h2 className="text-xl font-semibold text-ink">Nothing planned for today yet</h2>
                <p className="text-sm text-stone max-w-sm mx-auto">
                  Tell Candence what's on your mind and get a plan in seconds, or add a task yourself.
                </p>
                <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
                  <button
                    onClick={onOpenAIPlanner}
                    className="min-h-[44px] px-5 rounded-xl bg-wine text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90"
                  >
                    <Sparkles className="w-4 h-4" />
                    Plan my day with AI
                  </button>
                  <button
                    onClick={onOpenNewTask}
                    className="min-h-[44px] px-5 rounded-xl bg-parchment border border-mist text-sm font-semibold text-ink inline-flex items-center justify-center gap-2 hover:border-wine"
                  >
                    <Plus className="w-4 h-4" />
                    Add a task
                  </button>
                </div>
              </div>
            ) : !upNext ? (
              <div className="flex items-center gap-4">
                <ProgressRing done={doneCount} total={all.length} />
                <div>
                  <h2 className="text-xl font-semibold text-ink">Everything's done. Nice work.</h2>
                  <p className="text-sm text-stone mt-0.5">
                    Take a break, or plan tomorrow while it's fresh in your mind.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4 sm:gap-5">
                <div
                  key={upNext.id}
                  className={`flex-1 min-w-0 space-y-1 transition-[opacity,transform] duration-300 ${
                    finishingId === upNext.id ? 'opacity-0 -translate-y-1' : ''
                  } ${upNext.id !== firstUpNext.current ? 'rise-in' : ''}`}
                  style={finishingId === upNext.id ? { transitionDelay: '200ms' } : undefined}
                >
                  <p
                    className={`text-xs font-semibold uppercase tracking-wide ${upNextLate ? 'text-danger' : 'text-wine'}`}
                  >
                    {upNextLate
                      ? earlier.includes(upNext)
                        ? `Overdue from ${relativeDay(upNext.dueDate)}`
                        : `Running late · ${taskTime(upNext)}`
                      : taskTime(upNext) && toMinutes(taskTime(upNext)) <= nowMins
                        ? 'Now'
                        : taskTime(upNext)
                          ? `Up next · ${taskTime(upNext)}`
                          : 'Up next'}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink leading-snug">
                    {upNext.title}
                  </h2>
                  <p className="text-sm text-stone truncate">
                    {[upNext.durationMinutes ? `${upNext.durationMinutes} min` : '', goalTitle(upNext)]
                      .filter(Boolean)
                      .join(' · ') || `${open.length} task${open.length === 1 ? '' : 's'} left today`}
                  </p>
                  <button
                    onClick={() => finishUpNext(upNext.id)}
                    className={`mt-3 min-h-[44px] px-5 rounded-xl text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 bg-wine`}
                  >
                    {finishingId === upNext.id ? (
                      <DrawCheck animate className="w-4 h-4" />
                    ) : (
                      <Check className="w-4 h-4" strokeWidth={3} />
                    )}
                    {finishingId === upNext.id ? 'Done' : 'Mark as done'}
                  </button>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <ProgressRing done={doneCount} total={all.length} />
                  <span className="text-[11px] text-stone">done today</span>
                </div>
              </div>
            )}
          </section>

          <div className={`md:hidden space-y-4 ${enter(2).className}`} style={enter(2).style}>
            <div className="flex gap-2">{actions(false)}</div>
            {coachRow(false)}
          </div>

          {suggestWeekReview && (
            <section
              aria-label="Your week"
              className="flex items-center gap-3 p-4 sm:p-5 rounded-3xl bg-paper border border-mist"
            >
              <span className="w-10 h-10 rounded-2xl bg-lilac flex items-center justify-center text-wine shrink-0">
                <CalendarCheck className="w-5 h-5" />
              </span>
              <div className="flex-1 min-w-0">
                <h2 className="text-sm sm:text-base font-semibold text-ink">Your week is ready</h2>
                <p className="text-xs sm:text-sm text-stone">See what you did and pick a focus for next week.</p>
              </div>
              <button
                onClick={onOpenWeekReview}
                className="shrink-0 min-h-[40px] px-4 rounded-xl bg-wine text-white text-sm font-semibold hover:opacity-90"
              >
                Review
              </button>
              <button
                onClick={onDismissWeekReview}
                aria-label="Not now"
                className="shrink-0 p-1.5 -mr-1 rounded-xl text-stone hover:text-ink hover:bg-parchment"
              >
                <X className="w-4 h-4" />
              </button>
            </section>
          )}

          {/* The day */}
          {all.length > 0 && (
            <section aria-label="Your day" className={`space-y-5 ${enter(3).className}`} style={enter(3).style}>
              {sections
                .filter((s) => s.tasks.length > 0)
                .map(({ part, tasks }) => {
                  const Icon = part.icon;
                  const isNow = part.id === currentPart;
                  return (
                    <div key={part.id} className="space-y-2">
                      <div className="flex items-center gap-2 px-1">
                        <Icon className={`w-4 h-4 ${part.id === 'earlier' ? 'text-danger' : 'text-stone'}`} />
                        <h3 className="text-sm font-semibold text-ink">{part.label}</h3>
                        <span className="text-xs text-stone">{part.hint}</span>
                        {isNow && (
                          <span className="ml-auto text-[11px] font-semibold px-2 py-0.5 rounded-pill bg-wine text-white">
                            Now
                          </span>
                        )}
                      </div>
                      <FlipStack>
                        {openFirst(tasks).map((t) => (
                          <div key={t.id} data-flip={t.id}>
                            <TaskRow task={t} goalTitle={goalTitle(t)} onToggle={onToggleTask} />
                          </div>
                        ))}
                      </FlipStack>
                    </div>
                  );
                })}
              <button
                onClick={() => onNavigate('plan')}
                className="text-sm font-semibold text-wine inline-flex items-center gap-1 px-1 hover:opacity-80"
              >
                Open the Planner
                <ChevronRight className="w-4 h-4" />
              </button>
            </section>
          )}
        </div>

        <aside className="lg:col-span-4 space-y-6">
          {/* Habits */}
          <section className={`bg-paper rounded-3xl border border-mist p-5 space-y-3 ${enter(2).className}`} style={enter(2).style}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-ink">Habits today</h3>
              {state.habits.length > 0 && (
                <span className="text-xs text-stone">
                  <Bump value={habitsDone}>{habitsDone}</Bump> of {state.habits.length} done
                </span>
              )}
            </div>
            {state.habits.length === 0 ? (
              <button
                onClick={() => onNavigate('habits')}
                className="w-full p-4 rounded-2xl border border-dashed border-mist text-sm text-stone hover:border-wine hover:text-ink transition-colors"
              >
                Add a habit you want to keep, like reading or drinking water.
              </button>
            ) : (
              <ul className="space-y-1">
                {state.habits.map((h) => {
                  const done = h.completedDates.includes(today);
                  return (
                    <li key={h.id}>
                      <button
                        onClick={() => {
                          setCheckedHabit(done ? null : h.id);
                          onCheckHabit(h.id);
                        }}
                        aria-pressed={done}
                        className="w-full min-h-[48px] flex items-center gap-3 px-2 rounded-xl hover:bg-parchment transition-colors text-left"
                      >
                        <HabitDot done={done} animate={done && checkedHabit === h.id} />
                        <span className={`flex-1 text-sm ${done ? 'text-stone' : 'text-ink'}`}>{h.title}</span>
                        {currentStreak(h.completedDates) > 0 && (
                          <span className="text-xs text-stone shrink-0">
                            <Bump value={currentStreak(h.completedDates)}>{currentStreak(h.completedDates)}</Bump> day
                            {currentStreak(h.completedDates) === 1 ? '' : 's'}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Goals */}
          <section className={`bg-paper rounded-3xl border border-mist p-5 space-y-3 ${enter(3).className}`} style={enter(3).style}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-ink">Goals</h3>
              {state.goals.length > 0 && (
                <button onClick={() => onNavigate('goals')} className="text-xs font-semibold text-wine hover:opacity-80">
                  See all
                </button>
              )}
            </div>
            {activeGoals.length === 0 ? (
              <button
                onClick={() => onNavigate('goals')}
                className="w-full p-4 rounded-2xl border border-dashed border-mist text-sm text-stone hover:border-wine hover:text-ink transition-colors"
              >
                Set a goal and Candence helps you break it into steps.
              </button>
            ) : (
              <ul className="space-y-4">
                {activeGoals.map((g) => {
                  const p = goalProgress(g, state.tasks);
                  return (
                    <li key={g.id} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-medium text-ink truncate">{g.title}</span>
                        <span className="text-xs text-stone shrink-0">{p.percent}%</span>
                      </div>
                      <div
                        className="h-1.5 rounded-full bg-mist overflow-hidden"
                        role="progressbar"
                        aria-label={`${g.title} progress`}
                        aria-valuenow={p.percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div className="h-full bg-violet rounded-full transition-all duration-500" style={{ width: `${p.percent}%` }} />
                      </div>
                      <p className="text-xs text-stone">
                        {p.label}
                        {g.targetDate ? ` · by ${relativeDay(g.targetDate)}` : ''}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <button
            onClick={onOpenWeekReview}
            className="w-full min-h-[48px] px-5 rounded-3xl bg-paper border border-mist flex items-center gap-3 text-left hover:border-wine transition-colors"
          >
            <CalendarCheck className="w-5 h-5 text-wine shrink-0" />
            <span className="flex-1 text-sm font-semibold text-ink">Look back at your week</span>
            <ChevronRight className="w-4 h-4 text-stone" />
          </button>
        </aside>
      </div>
    </div>
  );
};
