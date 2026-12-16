import { useState } from 'react';
import type { FormEvent } from 'react';
import { Calendar, Circle, CircleCheck, ListTodo, Pen, Plus, Target, Trash } from 'lucide-react';
import confetti from 'canvas-confetti';
import { toLocalISODate, todayISO } from '../services/storage';
import type { Goal, GoalStatus, Milestone, NewGoal, NewTask, UserState } from '../types';

interface GoalsViewProps {
  state: UserState;
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
  onAddGoal: (goal: NewGoal) => void;
  onUpdateGoal: (goal: Goal) => void;
  onDeleteGoal: (id: string) => void;
  onAddMilestone: (goalId: string, title: string) => void;
  onToggleTask?: (id: string) => void;
  onAddTask?: (task: NewTask) => void;
}

const CATEGORY_STYLES: Record<string, string> = {
  career: 'bg-wine/10 text-wine border-wine/20',
  health: 'bg-stone/10 text-stone border-stone/20',
  mindset: 'bg-lilac text-violet border-violet/20',
};

const oneMonthFromNowISO = (): string => {
  const date = new Date();
  date.setMonth(date.getMonth() + 1);
  return toLocalISODate(date);
};

const celebrate = () => {
  confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
};

export const GoalsView = ({
  state,
  onToggleMilestone,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onAddMilestone,
  onToggleTask,
  onAddTask,
}: GoalsViewProps) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('career');
  const [targetDate, setTargetDate] = useState(oneMonthFromNowISO);
  const [status, setStatus] = useState<GoalStatus>('active');
  const [taskInputs, setTaskInputs] = useState<Record<string, string>>({});
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  const openCreateModal = () => {
    setEditingGoal(null);
    setTitle('');
    setDescription('');
    setCategory('career');
    setTargetDate(oneMonthFromNowISO());
    setStatus('active');
    setIsModalOpen(true);
  };

  const openEditModal = (goal: Goal) => {
    setEditingGoal(goal);
    setTitle(goal.title);
    setDescription(goal.description || '');
    setCategory(goal.category || 'career');
    setTargetDate(goal.targetDate || '');
    setStatus(goal.status || 'active');
    setIsModalOpen(true);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim()) return;

    if (editingGoal) {
      onUpdateGoal({
        ...editingGoal,
        title: title.trim(),
        description: description.trim(),
        category,
        targetDate,
        status,
      });
    } else {
      // New goals start with no milestones: the person adds their own steps.
      const milestones: Milestone[] = [];
      onAddGoal({
        title: title.trim(),
        description: description.trim(),
        category,
        targetDate,
        color: '#007aff',
        status: 'active',
        milestones,
      });
    }

    setIsModalOpen(false);
    setEditingGoal(null);
  };

  const handleToggleMilestone = (goalId: string, milestoneId: string, wasCompleted: boolean) => {
    onToggleMilestone(goalId, milestoneId);
    if (!wasCompleted) celebrate();
  };

  const handleToggleTask = (taskId: string, wasCompleted: boolean) => {
    if (!onToggleTask) return;
    onToggleTask(taskId);
    if (!wasCompleted) celebrate();
  };

  const handleAddTask = (goalId: string) => {
    const taskTitle = taskInputs[goalId]?.trim();
    if (!taskTitle || !onAddTask) return;
    onAddTask({
      title: taskTitle,
      goalId,
      energy: 'medium',
      time: '10:00',
      durationMinutes: 30,
      priority: 'medium',
      category: 'work',
      dueDate: todayISO(),
      status: 'pending',
    });
    setTaskInputs((prev) => ({ ...prev, [goalId]: '' }));
  };

  const handleAddMilestone = (goalId: string) => {
    const milestoneTitle = milestoneInputs[goalId]?.trim();
    if (!milestoneTitle) return;
    onAddMilestone(goalId, milestoneTitle);
    setMilestoneInputs((prev) => ({ ...prev, [goalId]: '' }));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 bg-parchment min-h-screen">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-wine uppercase tracking-wide">
            <Target className="w-3.5 h-3.5" />
            <span>Goal Deconstruction Engine</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink mt-1">
            Goals &amp; Strategic Objectives
          </h2>
          <p className="text-stone text-sm mt-1">
            Transform high-level ambitions into concrete, linked daily tasks.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="self-start px-4 py-2.5 rounded-xl bg-wine text-white text-xs font-medium flex items-center gap-2 hover:opacity-90 transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>New Goal</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {state.goals.map((goal) => {
          const linkedTasks = state.tasks.filter((task) => task.goalId === goal.id);
          const completedTaskCount = linkedTasks.filter((task) => task.completed).length;
          const totalTaskCount = linkedTasks.length;
          let progress = 0;
          let progressLabel = '';

          if (totalTaskCount > 0) {
            progress = Math.round((completedTaskCount / totalTaskCount) * 100);
            progressLabel = `${completedTaskCount}/${totalTaskCount} tasks completed`;
          } else if (goal.milestones && goal.milestones.length > 0) {
            const completedMilestoneCount = goal.milestones.filter((m) => m.completed).length;
            progress = Math.round((completedMilestoneCount / goal.milestones.length) * 100);
            progressLabel = `${completedMilestoneCount}/${goal.milestones.length} milestones`;
          } else {
            progress = goal.progress || 0;
            progressLabel = 'No tasks linked yet';
          }

          const categoryStyle = CATEGORY_STYLES[goal.category] || CATEGORY_STYLES.career;
          const isCompleted = goal.status === 'completed' || progress === 100;

          return (
            <div
              key={goal.id}
              className={`bg-paper rounded-2xl border p-6 space-y-5 flex flex-col justify-between transition-all ${isCompleted ? 'border-mist bg-paper/80' : 'border-mist shadow-xs'}`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-medium uppercase px-2 py-0.5 rounded-pill border ${categoryStyle}`}
                      >
                        {goal.category}
                      </span>
                      {goal.targetDate && (
                        <span className="text-xs text-stone flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>Target: {goal.targetDate}</span>
                        </span>
                      )}
                      <span
                        className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded-pill ${isCompleted ? 'bg-green-100 text-green-800' : 'bg-parchment text-stone border border-mist'}`}
                      >
                        {isCompleted ? 'Completed' : 'Active'}
                      </span>
                    </div>
                    <h3
                      className={`text-lg font-semibold leading-snug ${isCompleted ? 'text-ink/70' : 'text-ink'}`}
                    >
                      {goal.title}
                    </h3>
                    {goal.description && (
                      <p className="text-xs text-stone leading-relaxed">{goal.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openEditModal(goal)}
                      aria-label="Edit goal"
                      className="p-1.5 rounded-lg text-stone hover:text-ink hover:bg-parchment transition-colors"
                      title="Edit goal"
                    >
                      <Pen className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDeleteGoal(goal.id)}
                      aria-label="Delete goal"
                      className="p-1.5 rounded-lg text-stone hover:text-wine hover:bg-parchment transition-colors"
                      title="Delete goal"
                    >
                      <Trash className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-stone">{progressLabel}</span>
                    <span className="text-violet font-semibold">{progress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-mist overflow-hidden">
                    <div
                      className="h-full bg-violet transition-all duration-500 rounded-full"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-mist">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-stone uppercase tracking-wide flex items-center gap-1.5 font-semibold">
                      <ListTodo className="w-3 h-3 text-wine" />
                      <span>Linked Tasks ({linkedTasks.length})</span>
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {linkedTasks.length === 0 ? (
                      <p className="text-xs text-stone/80 italic py-1">
                        No tasks linked to this goal yet. Add one below to track progress!
                      </p>
                    ) : (
                      linkedTasks.map((task) => (
                        <div
                          key={task.id}
                          onClick={() => handleToggleTask(task.id, task.completed)}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 cursor-pointer transition-colors text-xs ${task.completed ? 'bg-parchment/60 border-mist text-stone line-through' : 'bg-parchment border-mist text-ink hover:border-wine'}`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className={`shrink-0 ${task.completed ? 'text-wine' : 'text-mist'}`}>
                              {task.completed ? (
                                <CircleCheck className="w-4 h-4" />
                              ) : (
                                <Circle className="w-4 h-4" />
                              )}
                            </div>
                            <span className="font-medium truncate">{task.title}</span>
                          </div>
                          {task.dueDate && (
                            <span className="text-[11px] text-stone shrink-0">{task.dueDate}</span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                  {onAddTask && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={taskInputs[goal.id] || ''}
                        onChange={(e) => setTaskInputs({ ...taskInputs, [goal.id]: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddTask(goal.id);
                          }
                        }}
                        placeholder="Add a task for this goal..."
                        className="flex-1 px-3 py-1.5 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddTask(goal.id)}
                        className="px-3 py-1.5 rounded-xl bg-parchment border border-mist text-xs font-medium text-wine hover:border-wine transition-colors shrink-0"
                      >
                        + Task
                      </button>
                    </div>
                  )}
                </div>

                {(
                  <div className="space-y-2 pt-2 border-t border-mist">
                    <span className="text-[11px] text-stone uppercase tracking-wide font-semibold">
                      {goal.milestones?.length ? `Milestones (${goal.milestones.length})` : 'Milestones'}
                    </span>
                    {!goal.milestones?.length && (
                      <p className="text-xs text-stone">
                        Break this goal into a few clear steps. Add the first one below.
                      </p>
                    )}
                    <div className="space-y-1.5">
                      {(goal.milestones || []).map((milestone) => (
                        <div
                          key={milestone.id}
                          onClick={() =>
                            handleToggleMilestone(goal.id, milestone.id, milestone.completed)
                          }
                          className={`p-2 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-colors text-xs ${milestone.completed ? 'bg-parchment/60 border-mist text-stone line-through' : 'bg-parchment border-mist text-ink hover:border-violet'}`}
                        >
                          <div
                            className={`shrink-0 ${milestone.completed ? 'text-violet' : 'text-mist'}`}
                          >
                            {milestone.completed ? (
                              <CircleCheck className="w-3.5 h-3.5" />
                            ) : (
                              <Circle className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <span className="font-medium truncate">{milestone.title}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={milestoneInputs[goal.id] || ''}
                        onChange={(e) =>
                          setMilestoneInputs({ ...milestoneInputs, [goal.id]: e.target.value })
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddMilestone(goal.id);
                          }
                        }}
                        placeholder="Add milestone step..."
                        aria-label={`Add a milestone to ${goal.title}`}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-violet transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddMilestone(goal.id)}
                        className="px-3 py-1.5 rounded-xl bg-parchment border border-mist text-xs font-medium text-violet hover:border-violet transition-colors shrink-0"
                      >
                        + Milestone
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {state.goals.length === 0 && (
          <div className="col-span-1 lg:col-span-2 p-12 bg-paper rounded-2xl border border-dashed border-mist text-center space-y-3">
            <div className="w-10 h-10 rounded-xl bg-lilac flex items-center justify-center text-violet mx-auto">
              <Target className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-ink">No goals created yet</h3>
            <p className="text-xs text-stone max-w-sm mx-auto">
              Transform your ambitions into actionable daily tasks and watch your progress bars fill
              up.
            </p>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90 transition-all shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Your First Goal</span>
            </button>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
          <div className="w-full max-w-md bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 space-y-4 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6">
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-ink">
              {editingGoal ? 'Edit Goal' : 'Create New Goal'}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="goal-title-input" className="text-xs text-stone block mb-1">
                  Goal Title *
                </label>
                <input
                  id="goal-title-input"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Learn Conversational Spanish, Run 10k Marathon..."
                  className="w-full px-3 py-2.5 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors"
                />
              </div>
              <div>
                <label htmlFor="goal-desc-input" className="text-xs text-stone block mb-1">
                  Description / Motivation (Optional)
                </label>
                <textarea
                  id="goal-desc-input"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Why does this matter? What does success look like?"
                  className="w-full px-3 py-2 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine transition-colors resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="goal-category-select" className="text-xs text-stone block mb-1">
                    Category
                  </label>
                  <select
                    id="goal-category-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value="career">Startup / Career</option>
                    <option value="health">Health &amp; Body</option>
                    <option value="mindset">Mindset &amp; Personal</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="goal-date-input" className="text-xs text-stone block mb-1">
                    Target Date
                  </label>
                  <input
                    id="goal-date-input"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  />
                </div>
              </div>
              {editingGoal && (
                <div>
                  <label htmlFor="goal-status-select" className="text-xs text-stone block mb-1">
                    Status
                  </label>
                  <select
                    id="goal-status-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as GoalStatus)}
                    className="w-full px-3 py-2.5 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
                  >
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              )}
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-mist">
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
                  {editingGoal ? 'Update Goal' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
