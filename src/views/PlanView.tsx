import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  Calendar,
  Circle,
  CircleAlert,
  CircleCheck,
  Clock,
  Moon,
  Pen,
  Plus,
  Sparkles,
  Sun,
  Sunset,
  Target,
  Trash,
} from 'lucide-react';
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
}

type PlanTab = 'today' | 'upcoming' | 'energy';

interface EnergyWindow {
  energy: EnergyLevel;
  icon: LucideIcon;
  title: string;
  timeRange: string;
  description: string;
  headerBg: string;
  iconBg: string;
  badge: string;
}

const PRIORITY_STYLES: Record<Priority, string> = {
  high: 'bg-wine/10 text-wine border-wine/20',
  medium: 'bg-violet/10 text-violet border-violet/20',
  low: 'bg-stone/10 text-stone border-stone/20',
};

const ENERGY_WINDOWS: EnergyWindow[] = [
  {
    energy: 'high',
    icon: Sun,
    title: 'Morning Deep Work',
    timeRange: '08:00 – 12:00',
    description:
      'Peak cognitive clarity. Ideal for architecture, strategy, and difficult creative work.',
    headerBg: 'bg-wine/5 border-wine/20',
    iconBg: 'bg-wine/10 text-wine',
    badge: 'bg-wine text-white',
  },
  {
    energy: 'medium',
    icon: Sunset,
    title: 'Afternoon Operations',
    timeRange: '13:00 – 17:30',
    description: 'Execution & collaboration. Reviews, email, and study sessions.',
    headerBg: 'bg-violet/5 border-violet/20',
    iconBg: 'bg-lilac text-violet',
    badge: 'bg-violet text-white',
  },
  {
    energy: 'low',
    icon: Moon,
    title: 'Evening Recovery',
    timeRange: '18:00 – 22:30',
    description: 'Cool-down. Physical movement, habit logging, reflection, and reading.',
    headerBg: 'bg-stone/5 border-stone/20',
    iconBg: 'bg-mist text-stone',
    badge: 'bg-stone text-white',
  },
];

const tabClass = (active: boolean) =>
  `px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
    active ? 'bg-wine text-white shadow-xs' : 'text-stone hover:text-ink'
  }`;

export const PlanView = ({
  state,
  onToggleTask,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onAutoBalance,
  onOpenAIPlanner,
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

  const renderTask = (task: Task) => {
    const isOverdue = !!(task.dueDate && task.dueDate < today && !task.completed);
    const linkedGoal = state.goals.find((goal) => goal.id === task.goalId);

    return (
      <div
        key={task.id}
        className={`p-3.5 sm:p-4 rounded-xl bg-paper border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group ${
          task.completed ? 'border-mist opacity-60 bg-paper/60' : 'border-mist hover:border-wine shadow-xs'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <button
            onClick={() => onToggleTask(task.id)}
            aria-label={task.completed ? 'Mark task as incomplete' : 'Mark task as complete'}
            className={`w-5 h-5 rounded mt-0.5 flex items-center justify-center shrink-0 transition-colors ${
              task.completed ? 'text-wine' : 'text-mist border border-mist hover:border-wine'
            }`}
          >
            {task.completed ? <CircleCheck className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
          </button>
          <div className="min-w-0 space-y-1 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p
                className={`text-sm font-medium ${
                  task.completed ? 'line-through text-stone' : 'text-ink'
                }`}
              >
                {task.title}
              </p>
              {task.priority && (
                <span
                  className={`text-[11px] uppercase font-semibold px-2 py-0.5 rounded-pill border ${
                    PRIORITY_STYLES[task.priority]
                  }`}
                >
                  {task.priority}
                </span>
              )}
              {isOverdue && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-pill bg-wine text-white flex items-center gap-1">
                  <CircleAlert className="w-2.5 h-2.5" />
                  <span>Overdue ({task.dueDate})</span>
                </span>
              )}
              {linkedGoal && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-pill bg-lilac text-violet flex items-center gap-1">
                  <Target className="w-2.5 h-2.5" />
                  <span className="truncate max-w-[140px]">{linkedGoal.title}</span>
                </span>
              )}
            </div>
            {task.notes && (
              <p className="text-xs text-stone line-clamp-2 leading-relaxed">{task.notes}</p>
            )}
            <div className="flex items-center gap-3 text-[12px] text-stone pt-0.5 flex-wrap">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>
                  {task.dueTime || task.time || '10:00'} ({task.durationMinutes || 30}m)
                </span>
              </span>
              {task.dueDate && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  <span>{task.dueDate === today ? 'Today' : task.dueDate}</span>
                </span>
              )}
              <span className="capitalize text-[11px] bg-parchment px-1.5 py-0.5 rounded border border-mist">
                {task.category}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
          <button
            onClick={() => openEditTaskModal(task)}
            aria-label="Edit task"
            className="p-1.5 rounded-lg text-stone hover:text-ink hover:bg-parchment transition-colors"
            title="Edit task"
          >
            <Pen className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onDeleteTask(task.id)}
            aria-label="Delete task"
            className="p-1.5 rounded-lg text-stone hover:text-wine hover:bg-parchment transition-colors"
            title="Delete task"
          >
            <Trash className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 bg-parchment min-h-screen">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-wine uppercase tracking-wide">
            <Calendar className="w-3.5 h-3.5" />
            <span>Daily Tasks &amp; Schedule</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink mt-1">
            Personal Action Planner
          </h2>
          <p className="text-stone text-sm mt-1">Turn your goals into daily actionable steps.</p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {onOpenAIPlanner && (
            <button
              onClick={onOpenAIPlanner}
              className="px-3.5 py-2 rounded-xl bg-paper border border-mist hover:border-wine text-xs font-medium text-ink flex items-center gap-2 transition-all shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-wine" />
              <span>Plan with AI</span>
            </button>
          )}
          <button
            onClick={onAutoBalance}
            className="px-3.5 py-2 rounded-xl bg-paper border border-mist hover:border-wine text-xs font-medium text-ink flex items-center gap-2 transition-all"
          >
            <Sparkles className="w-3.5 h-3.5 text-violet" />
            <span>Auto-Balance</span>
          </button>
          <button
            onClick={openNewTaskModal}
            className="px-4 py-2 rounded-xl bg-wine text-white text-xs font-medium flex items-center gap-2 hover:opacity-90 transition-all shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      <div className="inline-flex p-1 rounded-xl bg-paper border border-mist">
        <button onClick={() => setActiveTab('today')} className={tabClass(activeTab === 'today')}>
          Today ({todayTasks.length})
        </button>
        <button
          onClick={() => setActiveTab('upcoming')}
          className={tabClass(activeTab === 'upcoming')}
        >
          Upcoming ({upcomingTasks.length})
        </button>
        <button onClick={() => setActiveTab('energy')} className={tabClass(activeTab === 'energy')}>
          Circadian Windows
        </button>
      </div>

      {activeTab === 'today' && (
        <div className="space-y-3">
          {todayTasks.length === 0 ? (
            <div className="p-12 bg-paper rounded-2xl border border-dashed border-mist text-center space-y-3">
              <div className="w-10 h-10 rounded-xl bg-mist/60 flex items-center justify-center text-stone mx-auto">
                <CircleCheck className="w-5 h-5 text-wine" />
              </div>
              <h3 className="text-base font-medium text-ink">You're all clear for today</h3>
              <p className="text-xs text-stone max-w-sm mx-auto">
                No pending tasks scheduled for today. Add a new action item or link one to your
                goals.
              </p>
              <button
                onClick={openNewTaskModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task for Today</span>
              </button>
            </div>
          ) : (
            todayTasks.map(renderTask)
          )}
        </div>
      )}

      {activeTab === 'upcoming' && (
        <div className="space-y-3">
          {upcomingTasks.length === 0 ? (
            <div className="p-12 bg-paper rounded-2xl border border-dashed border-mist text-center space-y-3">
              <div className="w-10 h-10 rounded-xl bg-mist/60 flex items-center justify-center text-stone mx-auto">
                <Calendar className="w-5 h-5 text-violet" />
              </div>
              <h3 className="text-base font-medium text-ink">No upcoming tasks scheduled</h3>
              <p className="text-xs text-stone max-w-sm mx-auto">
                Plan ahead for the coming week or set target dates for your milestones.
              </p>
              <button
                onClick={openNewTaskModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Schedule Upcoming Task</span>
              </button>
            </div>
          ) : (
            upcomingTasks.map(renderTask)
          )}
        </div>
      )}

      {activeTab === 'energy' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {ENERGY_WINDOWS.map((energyWindow) => {
            const WindowIcon = energyWindow.icon;
            const windowTasks = state.tasks.filter((task) => task.energy === energyWindow.energy);
            return (
              <div
                key={energyWindow.energy}
                className="bg-paper rounded-2xl border border-mist overflow-hidden flex flex-col"
              >
                <div
                  className={`p-4 border-b ${energyWindow.headerBg} flex items-center justify-between`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`p-2 rounded-lg ${energyWindow.iconBg}`}>
                      <WindowIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-ink">{energyWindow.title}</h3>
                      <span className="text-[12px] text-stone">{energyWindow.timeRange}</span>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-medium uppercase px-2 py-0.5 rounded-pill ${energyWindow.badge}`}
                  >
                    {energyWindow.energy}
                  </span>
                </div>
                <div className="p-4 space-y-3 flex-1">
                  <p className="text-xs text-stone leading-relaxed">{energyWindow.description}</p>
                  <div className="space-y-2">
                    {windowTasks.length === 0 ? (
                      <div className="p-4 rounded-xl border border-dashed border-mist text-center text-xs text-stone">
                        No tasks in this window
                      </div>
                    ) : (
                      windowTasks.map(renderTask)
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
          <div className="w-full max-w-lg bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 space-y-4 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6">
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-ink">
              {editingTask ? 'Edit Task' : 'Schedule New Task'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="task-title-input" className="text-xs text-stone block mb-1">
                  Task Title *
                </label>
                <input
                  id="task-title-input"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Finish chemistry assignment, call investor..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors"
                />
              </div>
              <div>
                <label htmlFor="task-notes-input" className="text-xs text-stone block mb-1">
                  Notes / Details (Optional)
                </label>
                <textarea
                  id="task-notes-input"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add any reminders, links, or context..."
                  className="w-full px-3.5 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine transition-colors resize-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-date-input" className="text-xs text-stone block mb-1">
                    Due Date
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
                    Target Time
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
                    <option value="high">High Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="low">Low Priority</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="task-energy-select" className="text-xs text-stone block mb-1">
                    Energy Window
                  </label>
                  <select
                    id="task-energy-select"
                    value={energy}
                    onChange={(e) => setEnergy(e.target.value as EnergyLevel)}
                    className="w-full px-3 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value="high">Morning (Deep Work)</option>
                    <option value="medium">Afternoon (Operations)</option>
                    <option value="low">Evening (Recovery)</option>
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
                    <option value="work">Work / Projects</option>
                    <option value="learning">Study &amp; Learning</option>
                    <option value="health">Health &amp; Fitness</option>
                    <option value="personal">Personal Life</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="task-goal-select" className="text-xs text-stone block mb-1">
                    Link to Goal (Optional)
                  </label>
                  <select
                    id="task-goal-select"
                    value={goalId}
                    onChange={(e) => setGoalId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value="">-- No linked goal --</option>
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
                  {editingTask ? 'Update Task' : 'Save Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
