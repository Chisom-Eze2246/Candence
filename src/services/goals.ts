import type { Goal, Task } from '../types';

export interface GoalProgress {
  /** 0 to 100. */
  percent: number;
  done: number;
  total: number;
  /** Plain description, e.g. "3 of 5 steps done". */
  label: string;
}

/**
 * One progress number for a goal, used everywhere it is shown: linked tasks and
 * milestones both count as steps. A goal marked completed is 100%.
 */
export const goalProgress = (goal: Goal, tasks: Task[]): GoalProgress => {
  const linked = tasks.filter((t) => t.goalId === goal.id);
  const milestones = goal.milestones || [];
  const total = linked.length + milestones.length;
  const done = linked.filter((t) => t.completed).length + milestones.filter((m) => m.completed).length;
  if (goal.status === 'completed') {
    return { percent: 100, done: total, total, label: 'Completed' };
  }
  if (total === 0) {
    return { percent: 0, done: 0, total: 0, label: 'No steps yet' };
  }
  return {
    percent: Math.round((done / total) * 100),
    done,
    total,
    label: `${done} of ${total} step${total === 1 ? '' : 's'} done`,
  };
};
