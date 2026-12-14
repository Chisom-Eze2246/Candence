import { useState } from 'react';
import type { FormEvent } from 'react';
import { Calendar, CircleCheck, Flame, Plus, Trash } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { NewHabit, UserState } from '../types';
import { todayISO, toLocalISODate } from '../services/storage';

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
    if (!wasCompleted) {
      confetti({ particleCount: 40, spread: 50, origin: { y: 0.6 } });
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 bg-parchment min-h-screen">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-wine uppercase tracking-wide">
            <Flame className="w-3.5 h-3.5" />
            <span>Habit Compounding Engine</span>
          </div>
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-ink mt-1">
            Daily Habit Board
          </h2>
          <p className="text-stone text-sm mt-1">Never break the chain.</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-wine text-white text-xs font-medium flex items-center gap-2 hover:opacity-90 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New Habit</span>
        </button>
      </div>

      {/* Desktop: 7-day table */}
      <div className="hidden md:block bg-paper rounded-2xl border border-mist overflow-hidden">
        <div className="px-5 py-4 border-b border-mist flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CircleCheck className="w-4 h-4 text-wine" />
            <h3 className="text-sm font-semibold text-ink">7-Day Consistency Board</h3>
          </div>
          <span className="text-xs text-stone">Click any day to toggle</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-mist text-[12px] text-stone uppercase tracking-wide">
                <th className="py-3 px-5 font-medium">Habit &amp; Target</th>
                <th className="py-3 px-4 font-medium text-center">Streak</th>
                {days.map((day) => (
                  <th
                    key={day.dateStr}
                    className={`py-3 px-3 font-medium text-center ${day.dateStr === today ? 'text-wine' : ''}`}
                  >
                    <div>{day.dayName}</div>
                    <div className="text-[11px] text-stone/60">{day.dayNumber}</div>
                  </th>
                ))}
                <th className="py-3 px-4 font-medium text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-mist text-xs">
              {state.habits.map((habit) => (
                <tr key={habit.id} className="hover:bg-parchment transition-colors">
                  <td className="py-4 px-5">
                    <div className="font-semibold text-ink text-sm">{habit.title}</div>
                    <div className="text-[12px] text-stone flex items-center gap-2 mt-0.5">
                      <span className="capitalize">{habit.category}</span>
                      <span>·</span>
                      <span>{habit.targetPerWeek}x/wk</span>
                    </div>
                  </td>
                  <td className="py-4 px-4 text-center">
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-wine/10 border border-wine/20 text-wine font-semibold text-xs">
                      <Flame className="w-3 h-3" />
                      <span>{habit.streak}d</span>
                    </div>
                  </td>
                  {days.map((day) => {
                    const isCompleted = habit.completedDates.includes(day.dateStr);
                    const isToday = day.dateStr === today;
                    return (
                      <td key={day.dateStr} className="py-4 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggle(habit.id, day.dateStr, isCompleted)}
                          className={`w-8 h-8 mx-auto rounded-lg flex items-center justify-center transition-all ${
                            isCompleted
                              ? 'bg-wine text-white font-bold'
                              : isToday
                                ? 'border-2 border-dashed border-wine/50 text-wine/50 hover:border-wine hover:bg-wine/10'
                                : 'border border-mist text-stone hover:border-ink hover:bg-parchment'
                          }`}
                        >
                          {isCompleted ? '✓' : ''}
                        </button>
                      </td>
                    );
                  })}
                  <td className="py-4 px-4 text-right">
                    <button
                      onClick={() => onDeleteHabit(habit.id)}
                      className="p-1.5 rounded-lg text-stone hover:text-wine hover:bg-parchment transition-colors"
                      title="Delete"
                    >
                      <Trash className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {state.habits.length === 0 && (
          <div className="text-center py-16 text-stone text-sm">
            No habits yet. Click "New Habit" to start building momentum.
          </div>
        )}
      </div>

      {/* Mobile: cards */}
      <div className="md:hidden space-y-3">
        <div className="flex items-center gap-2 text-xs text-stone uppercase px-1">
          <Calendar className="w-3.5 h-3.5" />
          <span>7-Day Check-in · Tap to log</span>
        </div>
        {state.habits.map((habit) => (
          <div key={habit.id} className="bg-paper rounded-2xl border border-mist p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-sm text-ink">{habit.title}</div>
                <div className="text-[12px] text-stone mt-0.5 flex items-center gap-2">
                  <span className="capitalize">{habit.category}</span>
                  <span>·</span>
                  <span>Target {habit.targetPerWeek}x/wk</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-wine/10 border border-wine/20 text-wine font-semibold text-xs">
                  <Flame className="w-3 h-3" />
                  <span>{habit.streak}d</span>
                </div>
                <button
                  onClick={() => onDeleteHabit(habit.id)}
                  className="p-1.5 rounded-lg text-stone hover:text-wine hover:bg-parchment transition-colors"
                >
                  <Trash className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map((day) => {
                const isCompleted = habit.completedDates.includes(day.dateStr);
                const isToday = day.dateStr === today;
                return (
                  <div key={day.dateStr} className="flex flex-col items-center gap-1">
                    <span className={`text-[9px] uppercase ${isToday ? 'text-wine font-semibold' : 'text-stone/60'}`}>
                      {day.dayName.charAt(0)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggle(habit.id, day.dateStr, isCompleted)}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all text-sm font-bold ${
                        isCompleted
                          ? 'bg-wine text-white'
                          : isToday
                            ? 'border-2 border-dashed border-wine/50 text-wine/50'
                            : 'border border-mist text-stone'
                      }`}
                    >
                      {isCompleted ? '✓' : <span className="text-[11px] text-stone/30">{day.dayNumber}</span>}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {state.habits.length === 0 && (
          <div className="text-center py-12 text-sm text-stone">
            No habits yet. Tap "New Habit" to start building momentum.
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
          <div className="w-full max-w-md bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6">
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
            <div className="w-10 h-1 rounded-full bg-mist mx-auto sm:hidden" />
            <h3 className="text-lg font-semibold text-ink">New Habit</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs text-stone block mb-1">Habit Title</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(event) => setNewTitle(event.target.value)}
                  placeholder="e.g. Read 20 pages every morning..."
                  className="w-full px-3 py-3 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-stone block mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(event) => setNewCategory(event.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value="craft">Craft &amp; Code</option>
                    <option value="mind">Mind &amp; Focus</option>
                    <option value="body">Body &amp; Health</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-stone block mb-1">Target/Week</label>
                  <select
                    value={newTargetPerWeek}
                    onChange={(event) => setNewTargetPerWeek(Number(event.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value={7}>Daily (7x)</option>
                    <option value={5}>Weekdays (5x)</option>
                    <option value={4}>4 days/wk</option>
                    <option value={3}>3 days/wk</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-mist">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-parchment border border-mist text-xs font-medium text-stone hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90"
                >
                  Save Habit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
