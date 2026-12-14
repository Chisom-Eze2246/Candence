import {
  ArrowUpRight,
  Calendar,
  Circle,
  CircleAlert,
  CircleCheck,
  Clock,
  Flame,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { MascotAvatar } from '../components/common/MascotAvatar';
import type { EnergyLevel, Priority, UserState, ViewId } from '../types';
import { todayISO } from '../services/storage';

interface DashboardViewProps {
  state: UserState;
  onToggleTask(id: string): void;
  onCheckHabit(id: string): void;
  onSetEnergy(e: EnergyLevel): void;
  onNavigate(v: ViewId): void;
  onOpenNewTask(): void;
  onOpenAIPlanner(): void;
}

interface EnergyOption {
  label: string;
  dot: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
}

const ENERGY_OPTIONS: Record<EnergyLevel, EnergyOption> = {
  high: {
    label: 'High Energy',
    dot: 'bg-wine',
    activeBg: 'bg-wine',
    activeBorder: 'border-wine',
    activeText: 'text-white',
  },
  medium: {
    label: 'Balanced',
    dot: 'bg-violet',
    activeBg: 'bg-violet',
    activeBorder: 'border-violet',
    activeText: 'text-white',
  },
  low: {
    label: 'Recharge',
    dot: 'bg-stone',
    activeBg: 'bg-stone',
    activeBorder: 'border-stone',
    activeText: 'text-white',
  },
};

const ENERGY_LEVELS: EnergyLevel[] = ['high', 'medium', 'low'];

const PRIORITY_STYLES: Record<Priority, string> = {
  high: 'bg-wine/10 text-wine border-wine/20',
  medium: 'bg-violet/10 text-violet border-violet/20',
  low: 'bg-stone/10 text-stone border-stone/20',
};

const ENERGY_BADGE_STYLES: Record<EnergyLevel, string> = {
  high: 'bg-wine/10 text-wine border-wine/20',
  medium: 'bg-violet/10 text-violet border-violet/20',
  low: 'bg-stone/10 text-stone border-stone/20',
};

export const DashboardView = ({
  state,
  onToggleTask,
  onCheckHabit,
  onSetEnergy,
  onNavigate,
  onOpenNewTask,
  onOpenAIPlanner,
}: DashboardViewProps) => {
  // Note: UTC date, as in the original bundle.
  const today = todayISO();

  const todayTasks = state.tasks.filter(
    (task) => !task.dueDate || task.dueDate === today || (task.dueDate < today && !task.completed),
  );
  const completedTodayCount = todayTasks.filter((task) => task.completed).length;
  const todayTaskCount = todayTasks.length;
  const todayCompletionPercent =
    todayTaskCount > 0 ? Math.round((completedTodayCount / todayTaskCount) * 100) : 0;

  const activeGoals = state.goals.filter((goal) => goal.status !== 'completed');
  const featuredGoal = activeGoals[0] || state.goals[0];

  const bestStreak =
    state.habits.length > 0
      ? Math.max(...state.habits.map((habit) => habit.bestStreak || habit.streak || 0))
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 bg-parchment min-h-screen">
      {/* Greeting and quick actions */}
      <div className="bg-paper rounded-2xl border border-mist p-5 sm:p-6 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-8 flex items-start gap-4">
            <MascotAvatar size="md" glow={false} showStatus={false} />
            <div className="space-y-2 min-w-0">
              <h2 className="text-xl sm:text-2xl font-light tracking-tight text-ink">
                Good day, {state.name}.
              </h2>
              <p className="text-stone text-sm leading-relaxed">
                {state.currentEnergy === 'high'
                  ? 'Prime deep work window. High-priority tasks scheduled before midday.'
                  : state.currentEnergy === 'medium'
                    ? 'Steady pace today. Focus on completing core tasks without context-switching.'
                    : 'Defensive recovery active. Heavy cognitive blocks deferred.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs text-stone">Energy:</span>
                {ENERGY_LEVELS.map((level) => {
                  const option = ENERGY_OPTIONS[level];
                  const isActive = state.currentEnergy === level;
                  return (
                    <button
                      key={level}
                      onClick={() => onSetEnergy(level)}
                      className={`px-3 py-1 rounded-pill text-xs font-medium border capitalize transition-all ${
                        isActive
                          ? `${option.activeBg} ${option.activeBorder} ${option.activeText}`
                          : 'bg-parchment border-mist text-stone hover:border-ink'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="md:col-span-4 flex flex-col gap-2">
            <button
              data-tour="ai-plan"
              onClick={() => (onOpenAIPlanner ? onOpenAIPlanner() : onNavigate('coach'))}
              className="w-full p-3.5 bg-parchment rounded-xl border border-mist hover:border-wine transition-all flex items-center justify-between group"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-lilac flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-violet" />
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-ink">Plan with AI Coach</div>
                  <div className="text-[10px] text-stone">Generate daily plan or goals</div>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-stone group-hover:text-wine transition-colors" />
            </button>
            <button
              onClick={onOpenNewTask}
              className="w-full py-2.5 px-4 rounded-xl font-medium text-xs text-white bg-wine hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Action Item</span>
            </button>
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 bg-paper rounded-2xl border border-mist space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs text-stone uppercase tracking-wide">
              Today's Tasks
            </span>
            <CircleCheck className="w-4 h-4 text-wine" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-semibold text-ink">
              {completedTodayCount}/{todayTaskCount}
            </span>
            <span className="text-xs text-stone">{todayCompletionPercent}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-mist overflow-hidden">
            <div
              className="h-full bg-wine transition-all duration-500"
              style={{ width: `${todayCompletionPercent}%` }}
            />
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-paper rounded-2xl border border-mist space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs text-stone uppercase tracking-wide">
              Best Habit Streak
            </span>
            <Flame className="w-4 h-4 text-wine" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-semibold text-ink">{bestStreak}d</span>
            <span className="text-xs text-stone hidden sm:inline">
              {state.habits.length > 0 ? 'active' : 'streak'}
            </span>
          </div>
          <p className="text-[11px] text-stone truncate">
            {state.habits.length > 0 ? `${state.habits.length} habits tracked` : 'No habits yet'}
          </p>
        </div>

        <div className="p-4 sm:p-5 bg-paper rounded-2xl border border-mist space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs text-stone uppercase tracking-wide">
              Active Goals
            </span>
            <Target className="w-4 h-4 text-violet" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-semibold text-ink">{activeGoals.length}</span>
            <span className="text-xs text-stone hidden sm:inline">in progress</span>
          </div>
          <p className="text-[11px] text-stone truncate">
            {featuredGoal ? featuredGoal.title : 'No goals defined'}
          </p>
        </div>

        <div className="p-4 sm:p-5 bg-paper rounded-2xl border border-mist space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-xs text-stone uppercase tracking-wide">
              Total Tasks
            </span>
            <TrendingUp className="w-4 h-4 text-violet" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-semibold text-ink">
              {state.tasks.filter((task) => task.completed).length}
            </span>
            <span className="text-xs text-stone hidden sm:inline">completed</span>
          </div>
          <p className="text-[11px] text-stone">{state.tasks.length} total tasks on record</p>
        </div>
      </div>

      {/* Schedule, habits and goals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-wine" />
              <h3 className="font-semibold text-ink">Today's Schedule</h3>
            </div>
            <button
              onClick={() => onNavigate('plan')}
              className="text-xs text-violet hover:underline flex items-center gap-1"
            >
              <span>Full Planner</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2">
            {todayTasks.length === 0 ? (
              <div className="p-8 bg-paper rounded-2xl border border-dashed border-mist text-center space-y-3">
                <p className="text-sm font-medium text-ink">Your schedule is clear for today</p>
                <p className="text-xs text-stone max-w-xs mx-auto">
                  Add action items to calibrate your morning deep work, operations, and recovery
                  windows.
                </p>
                <button
                  onClick={onOpenNewTask}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90 transition-all shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add First Task</span>
                </button>
              </div>
            ) : (
              todayTasks.map((task) => {
                const isOverdue = !!(task.dueDate && task.dueDate < today && !task.completed);
                const linkedGoal = state.goals.find((goal) => goal.id === task.goalId);
                return (
                  <div
                    key={task.id}
                    onClick={() => onToggleTask(task.id)}
                    className={`p-3.5 sm:p-4 bg-paper rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 group ${
                      task.completed
                        ? 'border-mist opacity-50 bg-paper/60'
                        : 'border-mist hover:border-wine shadow-xs'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        aria-label={task.completed ? 'Mark task as incomplete' : 'Mark task as complete'}
                        className={`w-5 h-5 rounded flex items-center justify-center transition-colors shrink-0 ${
                          task.completed ? 'text-wine' : 'text-mist border border-mist hover:border-wine'
                        }`}
                      >
                        {task.completed ? (
                          <CircleCheck className="w-5 h-5" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p
                            className={`text-sm font-medium truncate ${
                              task.completed ? 'line-through text-stone' : 'text-ink'
                            }`}
                          >
                            {task.title}
                          </p>
                          {task.priority && (
                            <span
                              className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-pill border ${PRIORITY_STYLES[task.priority]}`}
                            >
                              {task.priority}
                            </span>
                          )}
                          {isOverdue && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-pill bg-wine text-white flex items-center gap-1">
                              <CircleAlert className="w-2.5 h-2.5" />
                              <span>Overdue</span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-stone flex-wrap">
                          <span className="flex items-center gap-1 text-[11px]">
                            <Clock className="w-3 h-3" />
                            <span>
                              {task.dueTime || task.time || '10:00'} ({task.durationMinutes || 30}m)
                            </span>
                          </span>
                          {linkedGoal && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-lilac text-violet truncate max-w-[120px]">
                              {linkedGoal.title}
                            </span>
                          )}
                          <span className="capitalize text-[10px] px-1.5 py-0.5 rounded bg-parchment border border-mist">
                            {task.category}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-pill text-[10px] font-medium border uppercase shrink-0 ${ENERGY_BADGE_STYLES[task.energy]}`}
                    >
                      {task.energy}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Daily habits */}
          <div className="bg-paper rounded-2xl border border-mist p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-wine" />
                <h3 className="font-semibold text-ink text-sm">Daily Habits</h3>
              </div>
              <button
                onClick={() => onNavigate('habits')}
                className="text-xs text-violet hover:underline"
              >
                Board
              </button>
            </div>
            <div className="space-y-2">
              {state.habits.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-mist text-center text-xs text-stone space-y-2">
                  <p>No habits tracked yet.</p>
                  <button
                    onClick={() => onNavigate('habits')}
                    className="text-xs text-violet hover:underline font-medium inline-block"
                  >
                    Set up your first habit →
                  </button>
                </div>
              ) : (
                state.habits.map((habit) => {
                  const doneToday = habit.completedDates.includes(today);
                  return (
                    <div
                      key={habit.id}
                      onClick={() => onCheckHabit(habit.id)}
                      className="p-3 bg-parchment rounded-xl border border-mist hover:border-wine transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold transition-all ${
                            doneToday ? 'bg-wine text-white' : 'bg-paper border border-mist text-stone'
                          }`}
                        >
                          {doneToday ? '✓' : '–'}
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-ink">{habit.title}</div>
                          <div className="text-[10px] text-stone">
                            {habit.streak}d streak · {habit.targetPerWeek}x/wk
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-wine flex items-center gap-0.5">
                        <Flame className="w-3 h-3" />
                        {habit.streak}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Active goals */}
          <div className="bg-paper rounded-2xl border border-mist p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-violet" />
                <h3 className="font-semibold text-ink text-sm">Active Goals</h3>
              </div>
              <button
                onClick={() => onNavigate('goals')}
                className="text-xs text-violet hover:underline"
              >
                All Goals
              </button>
            </div>
            <div className="space-y-3">
              {state.goals.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-mist text-center text-xs text-stone space-y-2">
                  <p>No active goals yet.</p>
                  <button
                    onClick={() => onNavigate('goals')}
                    className="text-xs text-violet hover:underline font-medium inline-block"
                  >
                    Define your first goal →
                  </button>
                </div>
              ) : (
                state.goals.slice(0, 3).map((goal) => {
                  const goalTasks = state.tasks.filter((task) => task.goalId === goal.id);
                  const completedGoalTasks = goalTasks.filter((task) => task.completed).length;
                  const completedMilestones = goal.milestones.filter(
                    (milestone) => milestone.completed,
                  ).length;
                  const progress =
                    goalTasks.length > 0
                      ? Math.round((completedGoalTasks / goalTasks.length) * 100)
                      : goal.milestones.length > 0
                        ? Math.round((completedMilestones / goal.milestones.length) * 100)
                        : goal.progress || 0;
                  return (
                    <div
                      key={goal.id}
                      className="p-3.5 bg-parchment rounded-xl border border-mist space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-ink truncate max-w-[200px]">
                          {goal.title}
                        </span>
                        <span className="text-violet font-medium shrink-0">{progress}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-mist overflow-hidden">
                        <div
                          className="h-full bg-violet transition-all duration-500 rounded-full"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-stone">
                        <span>
                          {goalTasks.length > 0
                            ? `${completedGoalTasks}/${goalTasks.length} tasks`
                            : `${completedMilestones}/${goal.milestones.length} milestones`}
                        </span>
                        <span>{goal.targetDate || 'No date'}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
