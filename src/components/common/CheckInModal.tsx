import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Circle, CircleCheck, Moon, Plus, Sun, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { CheckIn, CheckInKind, EnergyLevel, NewTask, UserState } from '../../types';
import { makeId, todayISO } from '../../services/storage';
import { rhythmWindows } from '../../services/rhythm';
import { MascotAvatar } from './MascotAvatar';

export interface CheckInSaveExtras {
  /** Morning: the energy the user picked, applied to the app. */
  energy?: EnergyLevel;
  /** Evening: unfinished tasks from today to move to tomorrow. */
  moveToTomorrow?: string[];
}

interface CheckInModalProps {
  kind: CheckInKind | null;
  state: UserState;
  onClose: () => void;
  onSave: (checkin: CheckIn, extras: CheckInSaveExtras) => void;
  onAddTask: (task: NewTask) => void;
}

const ENERGY: { value: EnergyLevel; label: string; desc: string }[] = [
  { value: 'high', label: 'High', desc: 'Ready for deep work' },
  { value: 'medium', label: 'Balanced', desc: 'Steady pace' },
  { value: 'low', label: 'Recharge', desc: 'Go easy today' },
];

const MOODS = [
  { value: 1, emoji: '😣', label: 'Rough' },
  { value: 2, emoji: '😕', label: 'Meh' },
  { value: 3, emoji: '🙂', label: 'Okay' },
  { value: 4, emoji: '😊', label: 'Good' },
  { value: 5, emoji: '🤩', label: 'Great' },
];

const MAX_PRIORITIES = 3;

const inputClass =
  'w-full px-4 py-2.5 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors';

export const CheckInModal = ({ kind, state, onClose, onSave, onAddTask }: CheckInModalProps) => {
  const today = todayISO();
  const todaysTasks = useMemo(
    () => state.tasks.filter((t) => t.dueDate === today),
    [state.tasks, today],
  );
  const open = todaysTasks.filter((t) => !t.completed);
  const done = todaysTasks.filter((t) => t.completed);
  const habitsDone = state.habits.filter((h) => h.completedDates.includes(today)).length;

  const [energy, setEnergy] = useState<EnergyLevel>(state.currentEnergy);
  const [priorities, setPriorities] = useState<string[]>([]);
  const [intention, setIntention] = useState('');
  const [newTask, setNewTask] = useState('');
  const [mood, setMood] = useState<number | null>(null);
  const [wins, setWins] = useState('');
  const [reflection, setReflection] = useState('');
  const [moveUnfinished, setMoveUnfinished] = useState(true);

  useEffect(() => {
    if (!kind) return;
    setEnergy(state.currentEnergy);
    setPriorities(
      open
        .slice()
        .sort((a, b) => (a.priority === 'high' ? -1 : 0) - (b.priority === 'high' ? -1 : 0))
        .slice(0, MAX_PRIORITIES)
        .map((t) => t.id),
    );
    setIntention('');
    setMood(null);
    setWins('');
    setReflection('');
    setMoveUnfinished(true);
    // Only reset when the modal opens, not on every task change.
  }, [kind]);

  if (!kind) return null;
  const isMorning = kind === 'morning';
  const firstName = state.name.split(' ')[0] || 'there';
  const windows = rhythmWindows(state.wakeTime, state.sleepTime);

  const togglePriority = (id: string) =>
    setPriorities((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : prev.length < MAX_PRIORITIES ? [...prev, id] : prev,
    );

  const addQuickTask = () => {
    const title = newTask.trim();
    if (!title) return;
    onAddTask({
      title,
      dueDate: today,
      dueTime: windows[0].start,
      time: windows[0].start,
      priority: 'high',
      energy: 'high',
      category: 'work',
      durationMinutes: 60,
      status: 'pending',
    });
    setNewTask('');
  };

  const save = () => {
    const checkin: CheckIn = {
      id: makeId(`checkin-${kind}`),
      kind,
      day: today,
      createdAt: new Date().toISOString(),
      ...(isMorning
        ? { energy, priorities, intention: intention.trim() || undefined }
        : { mood: mood ?? undefined, wins: wins.trim() || undefined, reflection: reflection.trim() || undefined }),
    };
    onSave(checkin, isMorning ? { energy } : { moveToTomorrow: moveUnfinished ? open.map((t) => t.id) : [] });
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkin-title"
        className="relative w-full sm:max-w-lg bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 sm:p-7 space-y-5 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6"
      >
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
        <button
          onClick={onClose}
          aria-label="Skip for today"
          className="absolute top-5 right-5 p-1.5 rounded-xl text-stone hover:text-ink hover:bg-parchment transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 pr-8">
          <MascotAvatar size="sm" />
          <div>
            <span className="text-[12px] font-semibold uppercase tracking-wider text-wine flex items-center gap-1.5">
              {isMorning ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {isMorning ? 'Morning check-in' : 'Evening reflection'}
            </span>
            <h2 id="checkin-title" className="text-lg sm:text-xl font-semibold text-ink leading-tight">
              {isMorning ? `Good morning, ${firstName}` : `How did today go, ${firstName}?`}
            </h2>
          </div>
        </div>

        {isMorning ? (
          <>
            <div className="p-3.5 rounded-xl bg-parchment border border-mist space-y-2">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-stone">Your rhythm today</p>
              <ul className="grid grid-cols-2 gap-2">
                {windows.map((w, i) => (
                  <li key={w.label} className={`p-2.5 rounded-lg bg-paper border ${i === 0 ? 'border-wine/30' : 'border-mist'}`}>
                    <div className={`text-xs font-semibold ${i === 0 ? 'text-wine' : 'text-ink'}`}>{w.label}</div>
                    <div className="text-[12px] text-stone">
                      {w.start}–{w.end}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-[12px] text-stone">{windows[0].hint} Protect that window.</p>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-stone block">How is your energy this morning?</span>
              <div className="grid grid-cols-3 gap-2">
                {ENERGY.map((e) => (
                  <button
                    key={e.value}
                    type="button"
                    onClick={() => setEnergy(e.value)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      energy === e.value ? 'bg-lilac/40 border-violet' : 'bg-parchment border-mist hover:border-ink'
                    }`}
                  >
                    <div className="text-xs font-semibold text-ink">{e.label}</div>
                    <div className="text-[12px] text-stone">{e.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-stone">Pick up to 3 priorities for today</span>
                <span className="text-[12px] text-stone">
                  {priorities.length}/{MAX_PRIORITIES}
                </span>
              </div>
              {open.length > 0 ? (
                <ul className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {open.map((t) => {
                    const on = priorities.includes(t.id);
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => togglePriority(t.id)}
                          className={`w-full p-2.5 rounded-xl border flex items-center gap-2.5 text-left transition-all ${
                            on ? 'bg-paper border-wine' : 'bg-parchment border-mist'
                          }`}
                        >
                          <span className={on ? 'text-wine' : 'text-stone'}>
                            {on ? <CircleCheck className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                          </span>
                          <span className="flex-1 min-w-0 text-xs font-medium text-ink truncate">{t.title}</span>
                          {t.dueTime && <span className="text-[12px] text-stone">{t.dueTime}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[12px] text-stone">Nothing planned for today yet. Add your most important task:</p>
              )}
              <div className="flex gap-2">
                <input
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addQuickTask()}
                  placeholder="Add a task for today..."
                  aria-label="Add a task for today"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={addQuickTask}
                  disabled={!newTask.trim()}
                  aria-label="Add task"
                  className="px-3 rounded-xl bg-parchment border border-mist text-ink hover:border-wine disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="checkin-intention" className="text-xs font-medium text-stone block mb-1.5">
                One thing that would make today great (optional)
              </label>
              <input
                id="checkin-intention"
                value={intention}
                onChange={(e) => setIntention(e.target.value)}
                maxLength={200}
                placeholder="e.g. Finish my essay draft before lunch"
                className={inputClass}
              />
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-xl bg-parchment border border-mist">
                <div className="text-lg font-semibold text-wine">
                  {done.length}/{todaysTasks.length}
                </div>
                <div className="text-[12px] text-stone">Tasks done today</div>
              </div>
              <div className="p-3 rounded-xl bg-parchment border border-mist">
                <div className="text-lg font-semibold text-violet">
                  {habitsDone}/{state.habits.length}
                </div>
                <div className="text-[12px] text-stone">Habits checked in</div>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-stone block">How did today feel?</span>
              <div className="grid grid-cols-5 gap-1.5">
                {MOODS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setMood(m.value)}
                    aria-pressed={mood === m.value}
                    className={`py-2 rounded-xl border flex flex-col items-center gap-0.5 transition-all ${
                      mood === m.value ? 'bg-lilac/40 border-violet' : 'bg-parchment border-mist hover:border-ink'
                    }`}
                  >
                    <span className="text-xl" aria-hidden="true">
                      {m.emoji}
                    </span>
                    <span className="text-[11px] text-stone">{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="checkin-wins" className="text-xs font-medium text-stone block mb-1.5">
                What went well today?
              </label>
              <textarea
                id="checkin-wins"
                rows={2}
                value={wins}
                onChange={(e) => setWins(e.target.value)}
                maxLength={400}
                placeholder="Small wins count too."
                className={`${inputClass} resize-none`}
              />
            </div>
            <div>
              <label htmlFor="checkin-reflection" className="text-xs font-medium text-stone block mb-1.5">
                One thing to do better tomorrow
              </label>
              <textarea
                id="checkin-reflection"
                rows={2}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                maxLength={400}
                placeholder="e.g. Start deep work before checking messages"
                className={`${inputClass} resize-none`}
              />
            </div>

            {open.length > 0 && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-parchment border border-mist cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={moveUnfinished}
                  onChange={(e) => setMoveUnfinished(e.target.checked)}
                  className="mt-0.5 rounded border-mist text-wine focus:ring-wine"
                />
                <span className="text-xs text-ink">
                  Move {open.length} unfinished task{open.length === 1 ? '' : 's'} to tomorrow
                  <span className="block text-[12px] text-stone mt-0.5">
                    {open
                      .slice(0, 3)
                      .map((t) => t.title)
                      .join(', ')}
                    {open.length > 3 ? ` and ${open.length - 3} more` : ''}
                  </span>
                </span>
              </label>
            )}

            <p className="text-[12px] text-stone">
              Wind down from {windows[3].start}. Screens off and a calm evening help tomorrow's focus.
            </p>
          </>
        )}

        <div className="pt-3 border-t border-mist flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-parchment border border-mist text-xs font-medium text-stone hover:text-ink"
          >
            Skip for today
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!isMorning && mood === null}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90 transition-all inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isMorning ? (
              <>
                <span>Start my day</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Save reflection</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
