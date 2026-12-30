/*
 * Weekly review: a look back at the last 7 days (today and the 6 before it).
 * Everything here is worked out from the data the app already has; nothing new is stored
 * except when the person last opened the review (on this device) and their focus.
 */
import type { CheckIn, Goal, Habit, Task, UserState } from '../types';
import { goalProgress } from './goals';
import { currentStreak, formatShortDate, toLocalISODate } from './storage';

export interface HabitWeek {
  habit: Habit;
  done: number;
  target: number;
  streak: number;
}

export interface GoalWeek {
  goal: Goal;
  percent: number;
  label: string;
}

export interface WeekSummary {
  days: string[];
  rangeLabel: string;
  planned: number;
  done: number;
  donePerDay: number[];
  bestDay: string | null;
  open: Task[];
  habits: HabitWeek[];
  habitCheckins: number;
  goals: GoalWeek[];
  wins: { day: string; text: string }[];
  moodAverage: number | null;
  checkinCount: number;
  headline: string;
}

/** The last 7 local dates, oldest first, ending today. */
export const weekDays = (now = new Date()): string[] =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (6 - i));
    return toLocalISODate(d);
  });

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const summarizeWeek = (state: UserState, now = new Date()): WeekSummary => {
  const days = weekDays(now);
  const inWeek = new Set(days);

  const weekTasks = state.tasks.filter((t) => t.dueDate && inWeek.has(t.dueDate));
  const doneTasks = weekTasks.filter((t) => t.completed);
  const donePerDay = days.map((d) => doneTasks.filter((t) => t.dueDate === d).length);
  const bestIndex = donePerDay.reduce((best, n, i) => (n > donePerDay[best] ? i : best), 0);
  const open = weekTasks
    .filter((t) => !t.completed)
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || '') || (a.time || '').localeCompare(b.time || ''));

  const habits: HabitWeek[] = state.habits.map((h) => ({
    habit: h,
    done: h.completedDates.filter((d) => inWeek.has(d)).length,
    target: Math.min(7, Math.max(1, h.targetPerWeek || 7)),
    streak: currentStreak(h.completedDates),
  }));
  const habitCheckins = habits.reduce((n, h) => n + h.done, 0);

  const goals: GoalWeek[] = state.goals
    .filter((g) => g.status !== 'completed')
    .map((g) => {
      const p = goalProgress(g, state.tasks);
      return { goal: g, percent: p.percent, label: p.label };
    });

  const weekCheckins: CheckIn[] = state.checkins.filter((c) => inWeek.has(c.day));
  const wins = weekCheckins
    .filter((c) => c.kind === 'evening' && c.wins?.trim())
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 5)
    .map((c) => ({ day: c.day, text: c.wins!.trim() }));
  const moods = weekCheckins.filter((c) => c.kind === 'evening' && c.mood).map((c) => c.mood!);
  const moodAverage = moods.length ? Math.round((moods.reduce((a, b) => a + b, 0) / moods.length) * 10) / 10 : null;

  let headline: string;
  if (weekTasks.length === 0 && habitCheckins === 0) {
    headline = "A quiet week. That's okay: next week is a fresh start.";
  } else {
    const parts: string[] = [];
    if (weekTasks.length) parts.push(`you finished ${doneTasks.length} of ${plural(weekTasks.length, 'planned task')}`);
    if (habitCheckins) parts.push(`kept your habits ${plural(habitCheckins, 'time')}`);
    headline = `This week ${parts.join(' and ')}.`;
  }

  return {
    days,
    rangeLabel: `${formatShortDate(days[0])} to ${formatShortDate(days[6])}`,
    planned: weekTasks.length,
    done: doneTasks.length,
    donePerDay,
    bestDay: donePerDay[bestIndex] > 0 ? days[bestIndex] : null,
    open,
    habits,
    habitCheckins,
    goals,
    wins,
    moodAverage,
    checkinCount: weekCheckins.length,
    headline,
  };
};

/** A message for the coach that describes the week, so it can help plan the next one. */
export const coachMessageForWeek = (w: WeekSummary, focus: string): string => {
  const lines = [`Here's how my week went (${w.rangeLabel}).`];
  if (w.planned) lines.push(`I finished ${w.done} of ${w.planned} planned tasks.`);
  if (w.habits.length) {
    lines.push(`Habits: ${w.habits.map((h) => `${h.habit.title} ${h.done} of ${h.target}`).join(', ')}.`);
  }
  if (w.open.length) {
    lines.push(`Still open: ${w.open.slice(0, 5).map((t) => t.title).join(', ')}${w.open.length > 5 ? ' and more' : ''}.`);
  }
  if (w.wins.length) lines.push(`What went well: ${w.wins.slice(0, 2).map((x) => x.text).join('; ')}.`);
  if (focus.trim()) lines.push(`My focus for next week: ${focus.trim()}.`);
  lines.push('Help me plan a realistic next week.');
  return lines.join(' ');
};

/* ---------- when to suggest it on Today ---------- */

const reviewKey = (userId: string) => `candence_week_review_${userId}`;

/** Remember that the review was opened (this device). */
export const markWeekReviewed = (userId?: string) => {
  if (!userId) return;
  try {
    localStorage.setItem(reviewKey(userId), toLocalISODate(new Date()));
  } catch {
    // Storage blocked: the card just shows again.
  }
};

/** Suggest the review on Sundays and Mondays, unless it was opened in the last 5 days. */
export const shouldSuggestWeekReview = (userId: string | undefined, state: UserState, now = new Date()): boolean => {
  if (!userId) return false;
  const day = now.getDay();
  if (day !== 0 && day !== 1) return false;
  const hasActivity = state.tasks.length > 0 || state.habits.length > 0;
  if (!hasActivity) return false;
  try {
    const last = localStorage.getItem(reviewKey(userId));
    if (!last) return true;
    const [y, m, d] = last.split('-').map(Number);
    const days = (now.getTime() - new Date(y, m - 1, d).getTime()) / 86_400_000;
    return days >= 5;
  } catch {
    return true;
  }
};
