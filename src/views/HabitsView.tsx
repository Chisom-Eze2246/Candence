import { useState } from 'react';
import type { FormEvent } from 'react';
import { Flame, Plus, Trash } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { NewHabit, UserState } from '../types';
import { currentStreak, todayISO, toLocalISODate } from '../services/storage';
import { Burst, Bump, DrawCheck } from '../components/common/motion';

interface HabitsViewProps {
  state: UserState;
  onToggleHabitDate(habitId: string, date: string): void;
  onAddHabit(habit: NewHabit): void;
  onDeleteHabit(id: string): void;
}

interface BoardDay {
  dateStr: string;
  dayName: string;
  dayNumber: number;
}

export const HabitsView = ({ state, onToggleHabitDate, onAddHabit, onDeleteHabit }: HabitsViewProps) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTargetPerWeek, setNewTargetPerWeek] = useState(7);
  const [newCategory, setNewCategory] = useState('craft');
  // The day cell just checked, so only it plays the check animation.
  const [justChecked, setJustChecked] = useState<string | null>(null);

  // The last 7 days, oldest first, ending today.
  const days: BoardDay[] = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    return {
      dateStr: toLocalISODate(date),
      dayName: date.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNumber: date.getDate(),
    };
  });

  const today = todayISO();

  const handleToggle = (habitId: string, dateStr: string, wasCompleted: boolean) => {
    onToggleHabitDate(habitId, dateStr);
    setJustChecked(wasCompleted ? null : `${habitId}:${dateStr}`);
    // The bigger celebration is saved for finishing every habit today.
    const othersDone = state.habits.every(
      (h) => h.id === habitId || h.completedDates.includes(today),
    );
    if (!wasCompleted && dateStr === today && othersDone) {
      confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 }, disableForReducedMotion: true });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newTitle.trim()) return;
    onAddHabit({
      title: newTitle.trim(),
      targetPerWeek: Number(newTargetPerWeek),
      category: newCategory,
      icon: 'Zap',
    });
    setNewTitle('');
    setIsModalOpen(false);
  };

  const streakOf = (h: { completedDates: string[] }) => currentStreak(h.completedDates);
  const habitsDoneToday = state.habits.filter((h) => h.completedDates.includes(today)).length;
  const timesLabel = (n: number) => (n >= 7 ? 'Every day' : n === 5 ? 'Weekdays' : `${n} days a week`);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Habits</h1>
          <p className="text-stone text-sm mt-1">
            Small things you want to do most days. Tap a day to log it.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="self-start sm:self-auto min-h-[44px] px-4 rounded-xl bg-wine text-white text-sm font-semibold flex items-center gap-2 hover:opacity-90 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New habit</span>
        </button>
      </div>

      {state.habits.length === 0 ? (
        <div className="p-10 bg-paper rounded-3xl border border-dashed border-mist text-center space-y-3">
          <h3 className="text-base font-semibold text-ink">No habits yet</h3>
          <p className="text-sm text-stone max-w-sm mx-auto">
            Start with one small thing, like reading 10 pages or drinking more water. Log it each day
            and watch your streak grow.
          </p>
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-wine text-white text-sm font-semibold hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span>Add your first habit</span>
          </button>
        </div>
      ) : (
        <>
          <p className="text-sm text-stone px-1">
            Today:{' '}
            <span className="text-ink font-semibold">
              <Bump value={habitsDoneToday}>{habitsDoneToday}</Bump> of {state.habits.length}
            </span>{' '}
            done ·
            showing the last 7 days
          </p>
          <div className="space-y-3">
            {state.habits.map((habit) => (
              <div key={habit.id} className="bg-paper rounded-3xl border border-mist p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-ink">{habit.title}</div>
                    <div className="text-xs text-stone mt-0.5">
                      {timesLabel(habit.targetPerWeek)}
                      {streakOf(habit) > 0
                        ? ` · ${streakOf(habit)} day${streakOf(habit) === 1 ? '' : 's'} in a row`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {streakOf(habit) > 0 && (
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-wine/10 text-wine font-semibold text-xs"
                        aria-hidden="true"
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <Bump value={streakOf(habit)}>{streakOf(habit)}</Bump>
                      </span>
                    )}
                    <button
                      onClick={() => onDeleteHabit(habit.id)}
                      aria-label={`Delete "${habit.title}"`}
                      className="w-10 h-10 flex items-center justify-center rounded-lg text-stone hover:text-danger hover:bg-parchment transition-colors"
                    >
                      <Trash className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {days.map((day) => {
                    const isCompleted = habit.completedDates.includes(day.dateStr);
                    const isToday = day.dateStr === today;
                    const animate = isCompleted && justChecked === `${habit.id}:${day.dateStr}`;
                    return (
                      <div key={day.dateStr} className="flex flex-col items-center gap-1">
                        <span
                          className={`text-[11px] ${isToday ? 'text-wine font-semibold' : 'text-stone'}`}
                          aria-hidden="true"
                        >
                          {isToday ? 'Today' : day.dayName}
                        </span>
                        <span className="relative w-full max-w-[52px] aspect-square">
                        <button
                          key={animate ? 'on' : 'off'}
                          type="button"
                          onClick={() => handleToggle(habit.id, day.dateStr, isCompleted)}
                          aria-pressed={isCompleted}
                          aria-label={`${habit.title}, ${isToday ? 'today' : `${day.dayName} ${day.dayNumber}`}`}
                          className={`absolute inset-0 rounded-xl flex items-center justify-center transition-colors text-sm font-semibold ${animate ? 'pop' : ''} ${
                            isCompleted
                              ? 'bg-wine text-white'
                              : isToday
                                ? 'border-2 border-wine text-ink hover:bg-wine/10'
                                : 'border border-mist text-stone hover:border-stone'
                          }`}
                        >
                          {isCompleted ? <DrawCheck animate={animate} className="w-4 h-4" /> : day.dayNumber}
                        </button>
                        {animate && <Burst distance={30} />}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
          <div className="w-full max-w-md bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6">
            <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-ink">New habit</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="habit-title-input" className="text-xs text-stone block mb-1">
                  Habit
                </label>
                <input
                  id="habit-title-input"
                  type="text"
                  required
                  value={newTitle}
                  onChange={(event) => setNewTitle(event.target.value)}
                  placeholder="e.g. Read 20 pages"
                  className="w-full px-3 py-3 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="habit-category-select" className="text-xs text-stone block mb-1">
                    Type
                  </label>
                  <select
                    id="habit-category-select"
                    value={newCategory}
                    onChange={(event) => setNewCategory(event.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value="craft">Work and study</option>
                    <option value="mind">Mind</option>
                    <option value="body">Body and health</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="habit-target-select" className="text-xs text-stone block mb-1">
                    How often
                  </label>
                  <select
                    id="habit-target-select"
                    value={newTargetPerWeek}
                    onChange={(event) => setNewTargetPerWeek(Number(event.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value={7}>Every day</option>
                    <option value={5}>Weekdays</option>
                    <option value={4}>4 days a week</option>
                    <option value={3}>3 days a week</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-mist">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-parchment border border-mist text-sm font-medium text-stone hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl bg-wine text-white text-sm font-semibold hover:opacity-90"
                >
                  Add habit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
