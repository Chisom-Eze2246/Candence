/*
 * Offline-safe saving.
 *
 * Every task, goal and habit change is written to Supabase right away. If that write
 * fails (no connection, a timeout, a server error), the change is kept in an outbox in
 * localStorage, one entry per item, holding only the latest change for that item. The
 * outbox is retried when the browser comes back online, when the app returns to the
 * foreground, every 30 seconds while anything is waiting, and before cloud data loads.
 * Cloud data is then overlaid with anything still waiting, so nothing disappears from
 * the screen while it has not reached the cloud yet.
 */
import type { Goal, Habit, Task } from '../types';
import {
  deleteGoal as deleteGoalRemote,
  deleteHabit as deleteHabitRemote,
  deleteTask as deleteTaskRemote,
  syncGoal as syncGoalRemote,
  syncHabit as syncHabitRemote,
  syncTask as syncTaskRemote,
} from './supabase';

type Kind = 'task' | 'goal' | 'habit';
type Entry =
  | { kind: 'task'; op: 'upsert'; id: string; item: Task }
  | { kind: 'goal'; op: 'upsert'; id: string; item: Goal }
  | { kind: 'habit'; op: 'upsert'; id: string; item: Habit }
  | { kind: Kind; op: 'delete'; id: string };

const storeKey = (userId: string) => `candence_outbox_${userId}`;
const entryKey = (kind: Kind, id: string) => `${kind}:${id}`;

const read = (userId: string): Record<string, Entry> => {
  try {
    return JSON.parse(localStorage.getItem(storeKey(userId)) || '{}') as Record<string, Entry>;
  } catch {
    return {};
  }
};

const write = (userId: string, entries: Record<string, Entry>) => {
  try {
    if (Object.keys(entries).length) localStorage.setItem(storeKey(userId), JSON.stringify(entries));
    else localStorage.removeItem(storeKey(userId));
  } catch {
    // Storage full or blocked: the in-memory state still has the change.
  }
  notify(userId);
};

/* ---------- status for the UI ---------- */

type Listener = (pending: number) => void;
const listeners = new Set<Listener>();
let watchedUser: string | null = null;

const notify = (userId: string) => {
  if (userId !== watchedUser) return;
  const n = Object.keys(read(userId)).length;
  listeners.forEach((l) => l(n));
};

/** Subscribe to the number of changes waiting to sync for this user. */
export const watchPending = (userId: string, listener: Listener): (() => void) => {
  watchedUser = userId;
  listeners.add(listener);
  listener(Object.keys(read(userId)).length);
  return () => listeners.delete(listener);
};

export const pendingCount = (userId: string) => Object.keys(read(userId)).length;

/* ---------- sending ---------- */

const send = (e: Entry, userId: string): Promise<boolean> => {
  if (e.op === 'delete') {
    if (e.kind === 'task') return deleteTaskRemote(e.id, userId);
    if (e.kind === 'goal') return deleteGoalRemote(e.id, userId);
    return deleteHabitRemote(e.id, userId);
  }
  if (e.kind === 'task') return syncTaskRemote(e.item, userId);
  if (e.kind === 'goal') return syncGoalRemote(e.item, userId);
  return syncHabitRemote(e.item, userId);
};

// Changes for one item are sent in order, so a delete never overtakes an earlier save.
const chains = new Map<string, Promise<unknown>>();

const save = (e: Entry, userId: string): Promise<boolean> => {
  const k = entryKey(e.kind, e.id);
  const run = async () => {
    const ok = await send(e, userId);
    const entries = read(userId);
    const queued = entries[k];
    if (ok) {
      // Saved: drop the queued copy unless a newer change replaced it meanwhile.
      if (queued && JSON.stringify(queued) === JSON.stringify(e)) {
        delete entries[k];
        write(userId, entries);
      }
    } else if (!queued || JSON.stringify(queued) !== JSON.stringify(e)) {
      entries[k] = e;
      write(userId, entries);
    }
    return ok;
  };
  const next = (chains.get(k) || Promise.resolve()).then(run, run);
  chains.set(k, next);
  next.finally(() => {
    if (chains.get(k) === next) chains.delete(k);
  });
  return next;
};

const queueThenSave = (e: Entry, userId: string): Promise<boolean> => {
  if (!userId) return Promise.resolve(true);
  // Record first, so a reload or a closed tab mid-request does not lose the change.
  const entries = read(userId);
  entries[entryKey(e.kind, e.id)] = e;
  write(userId, entries);
  return save(e, userId);
};

export const syncTask = (task: Task, userId: string) =>
  queueThenSave({ kind: 'task', op: 'upsert', id: task.id, item: task }, userId);
export const deleteTask = (id: string, userId: string) =>
  queueThenSave({ kind: 'task', op: 'delete', id }, userId);
export const syncGoal = (goal: Goal, userId: string) =>
  queueThenSave({ kind: 'goal', op: 'upsert', id: goal.id, item: goal }, userId);
export const deleteGoal = (id: string, userId: string) =>
  queueThenSave({ kind: 'goal', op: 'delete', id }, userId);
export const syncHabit = (habit: Habit, userId: string) =>
  queueThenSave({ kind: 'habit', op: 'upsert', id: habit.id, item: habit }, userId);
export const deleteHabit = (id: string, userId: string) =>
  queueThenSave({ kind: 'habit', op: 'delete', id }, userId);

let flushing: Promise<number> | null = null;

/** Retries everything waiting. Resolves with how many changes are still waiting. */
export const flushOutbox = (userId: string): Promise<number> => {
  if (!userId) return Promise.resolve(0);
  if (flushing) return flushing;
  flushing = (async () => {
    const entries = Object.values(read(userId));
    // Saves before deletes, goals before tasks (tasks can point at a goal).
    const order = (e: Entry) => (e.op === 'delete' ? 3 : e.kind === 'goal' ? 0 : 1);
    entries.sort((a, b) => order(a) - order(b));
    for (const e of entries) {
      const ok = await save(e, userId);
      // Still offline: stop, and try again later instead of failing every item.
      if (!ok && typeof navigator !== 'undefined' && navigator.onLine === false) break;
    }
    return pendingCount(userId);
  })().finally(() => {
    flushing = null;
  });
  return flushing;
};

/* ---------- applying waiting changes on top of cloud data ---------- */

const overlay = <T extends { id: string }>(cloud: T[], kind: Kind, entries: Entry[]): T[] => {
  const mine = entries.filter((e) => e.kind === kind);
  if (!mine.length) return cloud;
  const deleted = new Set(mine.filter((e) => e.op === 'delete').map((e) => e.id));
  const saved = new Map(
    mine.filter((e) => e.op === 'upsert').map((e) => [e.id, (e as { item: unknown }).item as T]),
  );
  const result = cloud.filter((x) => !deleted.has(x.id)).map((x) => saved.get(x.id) || x);
  const known = new Set(cloud.map((x) => x.id));
  const added = [...saved.values()].filter((x) => !known.has(x.id));
  return [...added, ...result];
};

/** Puts changes that have not reached the cloud yet on top of what the cloud returned. */
export const applyPending = (
  userId: string,
  data: { tasks: Task[]; goals: Goal[]; habits: Habit[] },
) => {
  const entries = Object.values(read(userId));
  if (!entries.length) return data;
  return {
    tasks: overlay(data.tasks, 'task', entries),
    goals: overlay(data.goals, 'goal', entries),
    habits: overlay(data.habits, 'habit', entries),
  };
};
