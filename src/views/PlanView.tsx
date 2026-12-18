import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Moon, Plus, Sparkles, Sun, Sunset, Wand2 } from 'lucide-react';
import { TaskRow, taskTime } from '../components/common/TaskRow';
import type { LucideIcon } from 'lucide-react';
import type { EnergyLevel, NewTask, Priority, Task, TaskCategory, UserState } from '../types';
import { todayISO } from '../services/storage';

interface PlanViewProps {
  state: UserState;
  onToggleTask: (id: string) => void;
  onAddTask: (task: NewTask) => void;
  onUpdateTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onAutoBalance: () => void;
  onOpenAIPlanner: () => void;
  /** Set by other screens (Today's "Add task") to open the new-task sheet straight away. */
  openNewTask?: boolean;
  onNewTaskOpened?: () => void;
}

type PlanTab = 'today' | 'upcoming' | 'energy';

interface EnergyWindow {
  energy: EnergyLevel;
  icon: LucideIcon;
  title: string;
  description: string;
}

const ENERGY_WINDOWS: EnergyWindow[] = [
  { energy: 'high', icon: Sun, title: 'Hard tasks', description: 'Best in the morning, when you are fresh' },
  { energy: 'medium', icon: Sunset, title: 'Everyday tasks', description: 'Fine for the afternoon' },
  { energy: 'low', icon: Moon, title: 'Easy tasks', description: 'Good for the evening or a tired day' },
];

const tabClass = (active: boolean) =>
  `px-4 min-h-[36px] rounded-[10px] text-xs font-semibold transition-all ${
    active ? 'bg-paper text-ink shadow-xs' : 'text-stone hover:text-ink'
  }`;

export const PlanView = ({
  state,
  onToggleTask,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onAutoBalance,
  onOpenAIPlanner,
  openNewTask = false,
  onNewTaskOpened,
}: PlanViewProps) => {
  const [activeTab, setActiveTab] = useState<PlanTab>('today');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState(() => todayISO());
  const [dueTime, setDueTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [priority, setPriority] = useState<Priority>('medium');
  const [energy, setEnergy] = useState<EnergyLevel>('high');
  const [category, setCategory] = useState<TaskCategory>('work');
  const [goalId, setGoalId] = useState('');

  const today = todayISO();

  const openNewTaskModal = () => {
    setTitle('');
    setNotes('');
    setDueDate(today);
    setDueTime('10:00');
    setDurationMinutes(45);
    setPriority('medium');
    setEnergy('high');
    setCategory('work');
    setGoalId('');
    setEditingTask(null);
    setIsModalOpen(true);
  };

  const openEditTaskModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setNotes(task.notes || '');
    setDueDate(task.dueDate || today);
    setDueTime(task.dueTime || task.time || '10:00');
    setDurationMinutes(task.durationMinutes || 45);
    setPriority(task.priority || 'medium');
    setEnergy(task.energy || 'medium');
    setCategory(task.category || 'work');
    setGoalId(task.goalId || '');
    setIsModalOpen(true);
  };

  // Open the new-task sheet when another screen asks for it.
  useEffect(() => {
    if (!openNewTask) return;
    openNewTaskModal();
    onNewTaskOpened?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNewTask]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim()) return;

    const fields = {
      title: title.trim(),
      notes: notes.trim() || undefined,
      dueDate,
      dueTime,
      time: dueTime,
      durationMinutes: Number(durationMinutes),
      priority,
      energy,
      category,
      goalId: goalId || undefined,
    };

    if (editingTask) {
      onUpdateTask({ ...editingTask, ...fields });
    } else {
      onAddTask({ ...fields, status: 'pending' });
    }
    setIsModalOpen(false);
    setEditingTask(null);
  };

  const todayTasks = state.tasks.filter(
    (task) =>
      !task.dueDate || task.dueDate === today || (task.dueDate < today && !task.completed),
  );
  const upcomingTasks = state.tasks.filter((task) => task.dueDate && task.dueDate > today);

  const goalTitle = (task: Task) => state.goals.find((goal) => goal.id === task.goalId)?.title;
  const byWhen = (a: Task, b: Task) =>
    `${a.dueDate || today} ${taskTime(a) || '99:99'}`.localeCompare(`${b.dueDate || today} ${taskTime(b) || '99:99'}`);

  const renderTask = (task: Task, showDay = false) => (
    <TaskRow
      key={task.id}
      task={task}
      goalTitle={goalTitle(task)}
      onToggle={onToggleTask}
      onEdit={openEditTaskModal}
      onDelete={onDeleteTask}
      showDay={showDay}
      showNotes
    />
  );

  const emptyState = (heading: string, body: string, cta: string) => (
    <div className="p-10 bg-paper rounded-3xl border border-dashed border-mist text-center space-y-3">
      <h3 className="text-base font-semibold text-ink">{heading}</h3>
      <p className="text-sm text-stone max-w-sm mx-auto">{body}</p>
      <button
        onClick={openNewTaskModal}
        className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-wine text-white text-sm font-semibold hover:opacity-90 transition-all"
      >
        <Plus className="w-4 h-4" />
        <span>{cta}</span>
      </button>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Planner</h1>
          <p className="text-stone text-sm mt-1">Everything you need to do, today and later.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={onOpenAIPlanner}
            className="min-h-[44px] px-4 rounded-xl bg-paper border border-mist hover:border-wine text-sm font-semibold text-ink flex items-center gap-2 transition-all"
          >
            <Sparkles className="w-4 h-4 text-violet" />
            <span>Plan with AI</span>
          </button>
          <button
            onClick={onAutoBalance}
            title="Moves today's unfinished tasks into the best time for their energy"
            className="min-h-[44px] px-4 rounded-xl bg-paper border border-mist hover:border-wine text-sm font-semibold text-ink flex items-center gap-2 transition-all"
          >
            <Wand2 className="w-4 h-4 text-violet" />
            <span>Arrange my day</span>
          </button>
          <button
            onClick={openNewTaskModal}
            className="min-h-[44px] px-4 rounded-xl bg-wine text-white text-sm font-semibold flex items-center gap-2 hover:opacity-90 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add task</span>
          </button>
        </div>
      </div>

      <div role="tablist" aria-label="Planner views" className="grid grid-cols-3 sm:inline-grid p-0.5 rounded-xl bg-mist/70">
        {(
          [
            ['today', `Today (${todayTasks.length})`],
            ['upcoming', `Upcoming (${upcomingTasks.length})`],
            ['energy', 'By energy'],
          ] as [PlanTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={tabClass(activeTab === id)}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'today' && (
        <div className="space-y-2">
          {todayTasks.length === 0
            ? emptyState(
                "You're all clear for today",
                'Nothing left to do today. Add a task, or link one to a goal so it counts towards it.',
                'Add a task for today',
              )
            : [...todayTasks].sort(byWhen).map((t) => renderTask(t))}
        </div>
      )}

      {activeTab === 'upcoming' && (
        <div className="space-y-2">
          {upcomingTasks.length === 0
            ? emptyState(
                'Nothing coming up yet',
                'Plan ahead for the week, or add steps towards a goal with a date.',
                'Add a later task',
              )
            : [...upcomingTasks].sort(byWhen).map((t) => renderTask(t, true))}
        </div>
      )}

      {activeTab === 'energy' && (
        <div className="space-y-6">
          <p className="text-sm text-stone">
            Tasks grouped by how much energy they take. Most people have the most energy in the
            morning, so hard tasks go there and easy ones later.
          </p>
          {ENERGY_WINDOWS.map((energyWindow) => {
            const WindowIcon = energyWindow.icon;
            const windowTasks = state.tasks
              .filter((task) => task.energy === energyWindow.energy && !(task.completed && task.dueDate && task.dueDate < today))
              .sort(byWhen);
            return (
              <section key={energyWindow.energy} className="space-y-2">
                <div className="flex items-center gap-2 px-1">
                  <WindowIcon className="w-4 h-4 text-stone" />
                  <h3 className="text-sm font-semibold text-ink">{energyWindow.title}</h3>
                  <span className="text-xs text-stone">{energyWindow.description}</span>
                </div>
                {windowTasks.length === 0 ? (
                  <div className="p-4 rounded-2xl border border-dashed border-mist text-center text-sm text-stone">
                    No tasks here
                  </div>
                ) : (
                  windowTasks.map((t) => renderTask(t, true))
                )}
              </section>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
          <div className="w-full max-w-lg bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 space-y-4 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6">
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-ink">
              {editingTask ? 'Edit task' : 'New task'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="task-title-input" className="text-xs text-stone block mb-1">
                  Task
                </label>
                <input
                  id="task-title-input"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Finish chemistry assignment"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors"
                />
              </div>
              <div>
                <label htmlFor="task-notes-input" className="text-xs text-stone block mb-1">
                  Notes (optional)
                </label>
                <textarea
                  id="task-notes-input"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Anything you want to remember"
                  className="w-full px-3.5 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine transition-colors resize-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-date-input" className="text-xs text-stone block mb-1">
                    Day
                  </label>
                  <input
                    id="task-date-input"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  />
                </div>
                <div>
                  <label htmlFor="task-time-input" className="text-xs text-stone block mb-1">
                    Time
                  </label>
                  <input
                    id="task-time-input"
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-priority-select" className="text-xs text-stone block mb-1">
                    Priority
                  </label>
                  <select
                    id="task-priority-select"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="w-full px-3 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="task-energy-select" className="text-xs text-stone block mb-1">
                    Energy it takes
                  </label>
                  <select
                    id="task-energy-select"
                    value={energy}
                    onChange={(e) => setEnergy(e.target.value as EnergyLevel)}
                    className="w-full px-3 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value="high">A lot (hard task)</option>
                    <option value="medium">Some (everyday task)</option>
                    <option value="low">A little (easy task)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-category-select" className="text-xs text-stone block mb-1">
                    Category
                  </label>
                  <select
                    id="task-category-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value="work">Work or projects</option>
                    <option value="learning">Study</option>
                    <option value="health">Health and fitness</option>
                    <option value="personal">Personal</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="task-goal-select" className="text-xs text-stone block mb-1">
                    Part of a goal? (optional)
                  </label>
                  <select
                    id="task-goal-select"
                    value={goalId}
                    onChange={(e) => setGoalId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value="">No goal</option>
                    {state.goals.map((goal) => (
                      <option key={goal.id} value={goal.id}>
                        {goal.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-mist">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-parchment border border-mist text-xs font-medium text-stone hover:text-ink transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90 transition-all shadow-xs"
                >
                  {editingTask ? 'Save changes' : 'Add task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
