import { Check, Pen, Trash } from 'lucide-react';
import type { Task } from '../../types';
import { relativeDay, todayISO } from '../../services/storage';

interface TaskRowProps {
  task: Task;
  goalTitle?: string;
  onToggle: (id: string) => void;
  onEdit?: (task: Task) => void;
  onDelete?: (id: string) => void;
  /** Show the day as well as the time (Upcoming lists). */
  showDay?: boolean;
  showNotes?: boolean;
}

export const taskTime = (task: Task) => task.dueTime || task.time || '';

const formatDuration = (mins?: number) => {
  if (!mins) return '';
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
};

/**
 * One task, the same everywhere: a round check button, the title, and one quiet line
 * with time, length and goal. Only high priority gets a label, so it stands out.
 */
export const TaskRow = ({ task, goalTitle, onToggle, onEdit, onDelete, showDay, showNotes }: TaskRowProps) => {
  const today = todayISO();
  const overdue = !!(task.dueDate && task.dueDate < today && !task.completed);
  const time = taskTime(task);
  const meta = [
    showDay || overdue ? relativeDay(task.dueDate) : '',
    time,
    formatDuration(task.durationMinutes),
    goalTitle || '',
  ].filter(Boolean);

  return (
    <div
      className={`flex items-start gap-1 pr-2 sm:pr-3 py-1.5 bg-paper rounded-2xl border border-mist transition-colors ${
        task.completed ? '' : 'hover:border-wine/40'
      }`}
    >
      <button
        type="button"
        onClick={() => onToggle(task.id)}
        aria-label={task.completed ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
        aria-pressed={task.completed}
        className="shrink-0 w-11 h-11 flex items-center justify-center rounded-full"
      >
        <span
          className={`w-[22px] h-[22px] rounded-full flex items-center justify-center transition-colors ${
            task.completed ? 'bg-wine text-white' : 'border-2 border-stone/40 hover:border-wine'
          }`}
        >
          {task.completed && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
        </span>
      </button>

      <div className="min-w-0 flex-1 py-2">
        <div className="flex items-center gap-2 flex-wrap">
          <p
            className={`text-sm font-medium leading-snug ${
              task.completed ? 'line-through text-stone' : 'text-ink'
            }`}
          >
            {task.title}
          </p>
          {task.priority === 'high' && !task.completed && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-pill bg-danger/[0.07] text-danger">
              High priority
            </span>
          )}
        </div>
        {showNotes && task.notes && (
          <p className="text-xs text-stone line-clamp-2 leading-relaxed mt-0.5">{task.notes}</p>
        )}
        {(meta.length > 0 || overdue) && (
          <p className="text-xs text-stone mt-0.5 truncate">
            {overdue && <span className="text-danger font-medium">Overdue · </span>}
            {meta.join(' · ')}
          </p>
        )}
      </div>

      {(onEdit || onDelete) && (
        <div className="flex items-center shrink-0 self-center">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(task)}
              aria-label={`Edit "${task.title}"`}
              className="w-10 h-10 flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-parchment transition-colors"
            >
              <Pen className="w-4 h-4" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(task.id)}
              aria-label={`Delete "${task.title}"`}
              className="w-10 h-10 flex items-center justify-center rounded-xl text-stone hover:text-danger hover:bg-parchment transition-colors"
            >
              <Trash className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
