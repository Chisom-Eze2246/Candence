import { createClient, type User } from '@supabase/supabase-js';
import type { ChatMessage, CheckIn, Goal, Habit, Milestone, Task, UserProfile } from '../types';

// The publishable key is designed to be public: Row-Level Security in Supabase
// is what keeps each user's rows private. The defaults match the live project so
// the app works without a .env file; override them with VITE_ variables.
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://tvggcdlmnomeotvibzki.supabase.co';
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_hzbVPFQ005i1WhVvHHS07A_xqZZov3J';

export const isSupabaseConfigured = (): boolean =>
  Boolean(SUPABASE_URL && SUPABASE_ANON_KEY) && !SUPABASE_URL.includes('placeholder');

export const supabase = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

/* ------------------------------------------------------------------ */
/* Row mappers                                                         */
/* ------------------------------------------------------------------ */

type Row = Record<string, any>;

const taskFromRow = (r: Row): Task => ({
  id: r.id,
  title: r.title,
  energy: r.energy || 'medium',
  time: r.time || '09:00',
  durationMinutes: r.duration_minutes ?? 30,
  completed: !!r.completed,
  category: r.category || 'work',
  notes: r.notes || undefined,
  dueDate: r.due_date || undefined,
  dueTime: r.due_time || undefined,
  priority: r.priority || 'medium',
  status: r.completed ? 'completed' : r.status || 'pending',
  goalId: r.goal_id || undefined,
});

const taskToRow = (t: Task, userId: string): Row => ({
  id: t.id,
  user_id: userId,
  goal_id: t.goalId || null,
  title: t.title,
  energy: t.energy || 'medium',
  time: t.time || '09:00',
  duration_minutes: t.durationMinutes ?? 30,
  completed: !!t.completed,
  category: t.category || 'work',
  notes: t.notes || null,
  due_date: t.dueDate || null,
  due_time: t.dueTime || null,
  priority: t.priority || 'medium',
  status: t.completed ? 'completed' : 'pending',
  completed_at: t.completed ? new Date().toISOString() : null,
  updated_at: new Date().toISOString(),
});

const goalFromRow = (r: Row, milestoneRows: Row[] = []): Goal => ({
  id: r.id,
  title: r.title,
  category: r.category || 'career',
  progress: typeof r.progress === 'number' ? r.progress : 0,
  targetDate: r.target_date || '',
  color: r.color || '#007aff',
  description: r.description || '',
  status: r.status || 'active',
  milestones: milestoneRows
    .filter((m) => m.goal_id === r.id)
    .map(
      (m): Milestone => ({
        id: m.id,
        title: m.title,
        completed: !!m.completed,
        targetDate: m.target_date || undefined,
      }),
    ),
});

const goalToRow = (g: Goal, userId: string): Row => ({
  id: g.id,
  user_id: userId,
  title: g.title,
  description: g.description || '',
  category: g.category || 'career',
  progress: g.progress || 0,
  target_date: g.targetDate || null,
  color: g.color || '#007aff',
  status: g.status || 'active',
  updated_at: new Date().toISOString(),
});

/* ------------------------------------------------------------------ */
/* Tasks                                                               */
/* ------------------------------------------------------------------ */

/** Returns the user's tasks, or null if they could not be loaded (keep local ones then). */
export const fetchTasks = async (userId: string): Promise<Task[] | null> => {
  if (!supabase || !userId) return [];
  try {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) {
      console.warn('Failed to fetch tasks from Supabase:', error.message);
      return null;
    }
    return (data || []).map(taskFromRow);
  } catch (err) {
    console.warn('Fetch tasks error:', err);
    return null;
  }
};

/* Writes below return true when saved (or there is no cloud), false when the
   write failed and should be retried; see services/outbox.ts. */

export const syncTask = async (task: Task, userId: string): Promise<boolean> => {
  if (!supabase || !userId) return true;
  try {
    const { error } = await supabase.from('tasks').upsert(taskToRow(task, userId));
    if (error) console.warn('Failed to sync task to Supabase:', error.message);
    return !error;
  } catch (err) {
    console.warn('Failed to sync task to Supabase:', err);
    return false;
  }
};

export const deleteTask = async (taskId: string, userId: string): Promise<boolean> => {
  if (!supabase || !userId) return true;
  try {
    const { error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', taskId)
      .eq('user_id', userId);
    if (error) console.warn('Failed to delete task from Supabase:', error.message);
    return !error;
  } catch (err) {
    console.warn('Failed to delete task from Supabase:', err);
    return false;
  }
};

/* ------------------------------------------------------------------ */
/* Goals and milestones                                                */
/* ------------------------------------------------------------------ */

/** Returns the user's goals, or null if they could not be loaded (keep local ones then). */
export const fetchGoals = async (userId: string): Promise<Goal[] | null> => {
  if (!supabase || !userId) return [];
  try {
    const [{ data: goals, error }, { data: milestones, error: mError }] = await Promise.all([
      supabase
        .from('goals')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      supabase.from('milestones').select('*').eq('user_id', userId),
    ]);
    if (error || mError) {
      console.warn('Failed to fetch goals from Supabase:', (error || mError)?.message);
      return null;
    }
    return (goals || []).map((g) => goalFromRow(g, milestones || []));
  } catch (err) {
    console.warn('Fetch goals error:', err);
    return null;
  }
};

export const syncGoal = async (goal: Goal, userId: string): Promise<boolean> => {
  if (!supabase || !userId) return true;
  try {
    const { error } = await supabase.from('goals').upsert(goalToRow(goal, userId));
    if (error) {
      console.warn('Failed to sync goal to Supabase:', error.message);
      return false;
    }
    if (goal.milestones && goal.milestones.length > 0) {
      const rows = goal.milestones.map((m) => ({
        id: m.id,
        goal_id: goal.id,
        user_id: userId,
        title: m.title,
        completed: m.completed,
      }));
      const { error: mErr } = await supabase.from('milestones').upsert(rows);
      if (mErr) {
        console.warn('Failed to sync milestones to Supabase:', mErr.message);
        return false;
      }
    }
    return true;
  } catch (err) {
    console.warn('Failed to sync goal to Supabase:', err);
    return false;
  }
};

export const deleteGoal = async (goalId: string, userId: string): Promise<boolean> => {
  if (!supabase || !userId) return true;
  try {
    const { error: mErr } = await supabase.from('milestones').delete().eq('goal_id', goalId).eq('user_id', userId);
    if (mErr) {
      console.warn('Failed to delete milestones from Supabase:', mErr.message);
      return false;
    }
    const { error } = await supabase.from('goals').delete().eq('id', goalId).eq('user_id', userId);
    if (error) console.warn('Failed to delete goal from Supabase:', error.message);
    return !error;
  } catch (err) {
    console.warn('Failed to delete goal from Supabase:', err);
    return false;
  }
};

/* ------------------------------------------------------------------ */
/* Habits                                                              */
/* Check-ins are stored in habits.completed_dates (Phase 5 SQL). Until */
/* that column exists, habits still sync and check-ins stay local.     */
/* ------------------------------------------------------------------ */

let habitDatesColumnMissing = false;

const isMissingColumn = (err: { code?: string; message?: string } | null) =>
  !!err && (err.code === 'PGRST204' || /completed_dates/.test(err.message || ''));

const habitFromRow = (r: Row): Habit => ({
  id: r.id,
  title: r.title,
  streak: r.streak ?? 0,
  bestStreak: r.best_streak ?? r.streak ?? 0,
  targetPerWeek: r.target_per_week ?? 7,
  category: r.category || 'mind',
  icon: r.icon || 'Zap',
  completedDates: Array.isArray(r.completed_dates) ? r.completed_dates : [],
});

/** Returns the user's habits, or null if they could not be loaded (keep local ones then). */
export const fetchHabits = async (userId: string): Promise<Habit[] | null> => {
  if (!supabase || !userId) return null;
  try {
    const { data, error } = await supabase
      .from('habits')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) {
      console.warn('Failed to fetch habits from Supabase:', error.message);
      return null;
    }
    if (data && data.length > 0 && !('completed_dates' in data[0])) habitDatesColumnMissing = true;
    return (data || []).map(habitFromRow);
  } catch (err) {
    console.warn('Fetch habits error:', err);
    return null;
  }
};

/** True once we know check-in dates are stored in the cloud. */
export const habitCheckinsSyncEnabled = () => !habitDatesColumnMissing;

export const syncHabit = async (habit: Habit, userId: string): Promise<boolean> => {
  if (!supabase || !userId) return true;
  const row: Row = {
    id: habit.id,
    user_id: userId,
    title: habit.title,
    streak: habit.streak,
    best_streak: habit.bestStreak,
    target_per_week: habit.targetPerWeek,
    category: habit.category,
    icon: habit.icon,
  };
  try {
    if (!habitDatesColumnMissing) {
      const { error } = await supabase
        .from('habits')
        .upsert({ ...row, completed_dates: habit.completedDates });
      if (!error) return true;
      if (!isMissingColumn(error)) {
        console.warn('Failed to sync habit to Supabase:', error.message);
        return false;
      }
      habitDatesColumnMissing = true;
    }
    const { error } = await supabase.from('habits').upsert(row);
    if (error) console.warn('Failed to sync habit to Supabase:', error.message);
    return !error;
  } catch (err) {
    console.warn('Failed to sync habit to Supabase:', err);
    return false;
  }
};

export const deleteHabit = async (habitId: string, userId: string): Promise<boolean> => {
  if (!supabase || !userId) return true;
  try {
    const { error } = await supabase
      .from('habits')
      .delete()
      .eq('id', habitId)
      .eq('user_id', userId);
    if (error) console.warn('Failed to delete habit from Supabase:', error.message);
    return !error;
  } catch (err) {
    console.warn('Failed to delete habit from Supabase:', err);
    return false;
  }
};

/* ------------------------------------------------------------------ */
/* Profiles                                                            */
/* ------------------------------------------------------------------ */

export const fetchProfile = async (userId: string): Promise<UserProfile | null> => {
  if (!supabase || !userId) return null;
  try {
    // "*" so the request still works before the rhythm columns exist.
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error || !data) return null;
    return {
      fullName: data.full_name || undefined,
      onboardingCompleted: !!data.onboarding_completed,
      primaryFocus: data.primary_focus || undefined,
      preferredEnergy: data.preferred_energy || undefined,
      tourCompleted: data.tour_completed ?? undefined,
      wakeTime: data.wake_time || undefined,
      sleepTime: data.sleep_time || undefined,
      morningCheckinTime: data.morning_checkin_time || undefined,
      eveningReflectionTime: data.evening_reflection_time || undefined,
      morningCheckinEnabled: data.morning_checkin_enabled ?? undefined,
      eveningReflectionEnabled: data.evening_reflection_enabled ?? undefined,
      taskRemindersEnabled: data.task_reminders_enabled ?? undefined,
      timezone: data.timezone || undefined,
    };
  } catch (err) {
    console.warn('Failed to fetch user profile:', err);
    return null;
  }
};

const BASE_PROFILE_COLUMNS = [
  'id',
  'email',
  'full_name',
  'onboarding_completed',
  'primary_focus',
  'preferred_energy',
  'updated_at',
];

export const saveProfile = async (userId: string, profile: UserProfile): Promise<void> => {
  if (!supabase || !userId) return;
  const row: Row = {
    id: userId,
    email: profile.email,
    full_name: profile.fullName,
    onboarding_completed: profile.onboardingCompleted,
    primary_focus: profile.primaryFocus,
    preferred_energy: profile.preferredEnergy,
    tour_completed: profile.tourCompleted,
    wake_time: profile.wakeTime,
    sleep_time: profile.sleepTime,
    morning_checkin_time: profile.morningCheckinTime,
    evening_reflection_time: profile.eveningReflectionTime,
    morning_checkin_enabled: profile.morningCheckinEnabled,
    evening_reflection_enabled: profile.eveningReflectionEnabled,
    task_reminders_enabled: profile.taskRemindersEnabled,
    timezone: profile.timezone,
    updated_at: new Date().toISOString(),
  };
  Object.keys(row).forEach((k) => row[k] === undefined && delete row[k]);
  try {
    let { error } = await supabase.from('profiles').upsert(row);
    if (!error) return;
    if (error.code === 'PGRST204' && 'task_reminders_enabled' in row) {
      // The task reminder column is newer than the rhythm columns: try again without it.
      delete row.task_reminders_enabled;
      ({ error } = await supabase.from('profiles').upsert(row));
      if (!error) return;
    }
    if (error.code === 'PGRST204') {
      // Rhythm columns not added yet: save what the old table has.
      const base = Object.fromEntries(Object.entries(row).filter(([k]) => BASE_PROFILE_COLUMNS.includes(k)));
      const { error: baseError } = await supabase.from('profiles').upsert(base);
      if (baseError) console.warn('Failed to save user profile:', baseError.message);
      return;
    }
    console.warn('Failed to save user profile:', error.message);
  } catch (err) {
    console.warn('Failed to save user profile:', err);
  }
};

/* ------------------------------------------------------------------ */
/* Check-ins (morning check-in and evening reflection)                 */
/* ------------------------------------------------------------------ */

const checkinFromRow = (r: Row): CheckIn => ({
  id: r.id,
  kind: r.kind,
  day: r.day,
  energy: r.energy || undefined,
  mood: r.mood ?? undefined,
  intention: r.intention || undefined,
  priorities: r.priorities || undefined,
  wins: r.wins || undefined,
  reflection: r.reflection || undefined,
  createdAt: r.created_at,
});

/** The last 30 days of check-ins, or null if they could not be loaded. */
export const fetchCheckins = async (userId: string): Promise<CheckIn[] | null> => {
  if (!supabase || !userId) return null;
  try {
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    const { data, error } = await supabase
      .from('checkins')
      .select('*')
      .eq('user_id', userId)
      .gte('day', since)
      .order('day', { ascending: false });
    if (error) return null;
    return (data || []).map(checkinFromRow);
  } catch {
    return null;
  }
};

export const syncCheckin = async (c: CheckIn, userId: string): Promise<void> => {
  if (!supabase || !userId) return;
  try {
    const { error } = await supabase.from('checkins').upsert(
      {
        id: c.id,
        user_id: userId,
        kind: c.kind,
        day: c.day,
        energy: c.energy || null,
        mood: c.mood ?? null,
        intention: c.intention || null,
        priorities: c.priorities || null,
        wins: c.wins || null,
        reflection: c.reflection || null,
        created_at: c.createdAt,
      },
      { onConflict: 'user_id,kind,day' },
    );
    if (error) console.warn('Failed to save check-in:', error.message);
  } catch (err) {
    console.warn('Failed to save check-in:', err);
  }
};

/* ------------------------------------------------------------------ */
/* Push subscriptions (one per device)                                 */
/* ------------------------------------------------------------------ */

export const savePushSubscription = async (sub: PushSubscriptionJSON, userId: string): Promise<boolean> => {
  if (!supabase || !userId || !sub.endpoint || !sub.keys) return false;
  const { error } = await supabase.from('push_subscriptions').upsert({
    endpoint: sub.endpoint,
    user_id: userId,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
    user_agent: navigator.userAgent.slice(0, 200),
  });
  if (error) console.warn('Failed to save push subscription:', error.message);
  return !error;
};

export const deletePushSubscription = async (endpoint: string, userId: string): Promise<void> => {
  if (!supabase || !userId) return;
  await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint).eq('user_id', userId);
};

export type FeedbackKind = 'problem' | 'idea' | 'other';
export type FeedbackResult = 'sent' | 'rate-limited' | 'unavailable' | 'failed';

/** Save a feedback report. Returns why it failed so the form can say something useful. */
export const sendFeedback = async (
  userId: string,
  input: { kind: FeedbackKind; message: string; email?: string; page?: string; device?: string },
): Promise<FeedbackResult> => {
  if (!supabase || !userId) return 'unavailable';
  try {
    const { error } = await supabase.from('feedback').insert({
      user_id: userId,
      email: input.email ?? null,
      kind: input.kind,
      message: input.message.slice(0, 2000),
      page: input.page ?? null,
      device: input.device?.slice(0, 300) ?? null,
      app_version: import.meta.env.VITE_APP_VERSION ?? null,
    });
    if (!error) return 'sent';
    console.warn('Failed to send feedback:', error.message);
    if (error.code === 'P0001') return 'rate-limited';
    if (error.code === '42P01' || error.code === 'PGRST205') return 'unavailable';
    return 'failed';
  } catch {
    return 'failed';
  }
};

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

const requireClient = () => {
  if (!supabase) throw new Error('Cloud database not configured yet.');
  return supabase;
};

export const signUpWithEmail = (email: string, password: string) =>
  requireClient().auth.signUp({ email, password });

export const signInWithEmail = (email: string, password: string) =>
  requireClient().auth.signInWithPassword({ email, password });

export const signInWithGoogle = () =>
  requireClient().auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });

/** Emails a password reset link that brings the person back to the app. */
export const sendPasswordReset = (email: string) =>
  requireClient().auth.resetPasswordForEmail(email, {
    redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
  });

export const updatePassword = (password: string) =>
  requireClient().auth.updateUser({ password });

/**
 * Permanently deletes the signed-in account and all of its cloud data
 * (RPC from supabase/migrations/20261218_delete_account.sql).
 */
export const deleteMyAccount = async (): Promise<'deleted' | 'unavailable' | 'failed'> => {
  if (!supabase) return 'unavailable';
  try {
    const { error } = await supabase.rpc('delete_my_account');
    if (!error) return 'deleted';
    console.warn('Delete account failed:', error.message);
    return error.code === 'PGRST202' || /could not find the function/i.test(error.message)
      ? 'unavailable'
      : 'failed';
  } catch (err) {
    console.warn('Delete account failed:', err);
    return 'failed';
  }
};

/** Clears this browser's copy of the session after the account is gone. */
export const signOutLocal = async () => {
  if (supabase) await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
};

export const signOut = async () => {
  if (supabase) await supabase.auth.signOut();
};

export const getCurrentUser = async (): Promise<User | null> => {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data?.user || null;
};

/**
 * The signed-in user at startup. If this browser still held a session for an account
 * that no longer exists (deleted on another device), also returns that account's id so
 * its local copy can be cleared. Only the server saying "user not found" counts: being
 * offline never does.
 */
export const getStartupUser = async (): Promise<{ user: User | null; deletedId: string | null }> => {
  if (!supabase) return { user: null, deletedId: null };
  try {
    // Read the stored session first: the auth client drops it once the server rejects it.
    const { data: sessionData } = await supabase.auth.getSession();
    const storedId = sessionData?.session?.user?.id || null;
    const { data, error } = await supabase.auth.getUser();
    if (data?.user) return { user: data.user, deletedId: null };
    const code = (error as { code?: string } | null)?.code;
    const gone =
      !!error &&
      (code === 'user_not_found' ||
        /user from sub claim in jwt does not exist|user not found/i.test(error.message));
    return { user: null, deletedId: gone ? storedId : null };
  } catch {
    return { user: null, deletedId: null };
  }
};

export const onAuthChange = (callback: (user: User | null, event: string) => void) => {
  if (!supabase) return { unsubscribe: () => {} };
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(session?.user || null, event);
  });
  return { unsubscribe: () => data?.subscription.unsubscribe() };
};

export type { User };

/* ---------------- Coach chat history ---------------- */

const CHAT_LOAD_LIMIT = 300;

const chatFromRow = (r: Row): ChatMessage => ({
  id: r.id,
  sender: r.sender === 'user' ? 'user' : 'assistant',
  text: r.text,
  createdAt: r.created_at,
  timestamp: new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  ...(Array.isArray(r.suggestions) && r.suggestions.length ? { suggestions: r.suggestions } : {}),
});

/** The latest messages, oldest first. Null when they can't be loaded (offline, or table not set up). */
export const fetchChatMessages = async (userId: string): Promise<ChatMessage[] | null> => {
  if (!supabase || !userId) return null;
  try {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('id,sender,text,suggestions,created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(CHAT_LOAD_LIMIT);
    if (error) return null;
    return (data || []).map(chatFromRow).reverse();
  } catch {
    return null;
  }
};

/** Saves messages, skipping any already saved. Returns false if it didn't reach the cloud. */
export const saveChatMessages = async (messages: ChatMessage[], userId: string): Promise<boolean> => {
  if (!supabase || !userId || messages.length === 0) return true;
  try {
    const rows = messages
      .filter((m) => m.text?.trim())
      .map((m) => ({
        id: m.id,
        user_id: userId,
        sender: m.sender,
        text: m.text.slice(0, 8000),
        suggestions: m.suggestions?.length ? m.suggestions.slice(0, 6) : null,
        created_at: m.createdAt || new Date().toISOString(),
      }));
    const { error } = await supabase.from('chat_messages').upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    return !error;
  } catch {
    return false;
  }
};
