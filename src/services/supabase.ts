import { createClient, type User } from '@supabase/supabase-js';
import type { Goal, Habit, Milestone, Task, UserProfile } from '../types';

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
  color: r.color || '#421d24',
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
  color: g.color || '#421d24',
  status: g.status || 'active',
  updated_at: new Date().toISOString(),
});

/* ------------------------------------------------------------------ */
/* Waitlist                                                            */
/* ------------------------------------------------------------------ */

export const joinWaitlist = async (
  email: string,
  role = 'Founder / Entrepreneur',
): Promise<boolean> => {
  if (!supabase) return false;
  try {
    const { error } = await supabase.from('waitlist').insert([{ email, role }]);
    if (error) {
      console.warn('Supabase waitlist insert error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Supabase request failed:', err);
    return false;
  }
};

/* ------------------------------------------------------------------ */
/* Tasks                                                               */
/* ------------------------------------------------------------------ */

export const fetchTasks = async (userId: string): Promise<Task[]> => {
  if (!supabase || !userId) return [];
  try {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) {
      console.warn('Failed to fetch tasks from Supabase:', error.message);
      return [];
    }
    return (data || []).map(taskFromRow);
  } catch (err) {
    console.warn('Fetch tasks error:', err);
    return [];
  }
};

export const syncTask = async (task: Task, userId: string): Promise<void> => {
  if (!supabase || !userId) return;
  try {
    const { error } = await supabase.from('tasks').upsert(taskToRow(task, userId));
    if (error) console.warn('Failed to sync task to Supabase:', error.message);
  } catch (err) {
    console.warn('Failed to sync task to Supabase:', err);
  }
};

export const deleteTask = async (taskId: string, userId: string): Promise<void> => {
  if (!supabase || !userId) return;
  try {
    const { error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', taskId)
      .eq('user_id', userId);
    if (error) console.warn('Failed to delete task from Supabase:', error.message);
  } catch (err) {
    console.warn('Failed to delete task from Supabase:', err);
  }
};

/* ------------------------------------------------------------------ */
/* Goals and milestones                                                */
/* ------------------------------------------------------------------ */

export const fetchGoals = async (userId: string): Promise<Goal[]> => {
  if (!supabase || !userId) return [];
  try {
    const [{ data: goals, error }, { data: milestones }] = await Promise.all([
      supabase
        .from('goals')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      supabase.from('milestones').select('*').eq('user_id', userId),
    ]);
    if (error) {
      console.warn('Failed to fetch goals from Supabase:', error.message);
      return [];
    }
    return (goals || []).map((g) => goalFromRow(g, milestones || []));
  } catch (err) {
    console.warn('Fetch goals error:', err);
    return [];
  }
};

export const syncGoal = async (goal: Goal, userId: string): Promise<void> => {
  if (!supabase || !userId) return;
  try {
    const { error } = await supabase.from('goals').upsert(goalToRow(goal, userId));
    if (error) console.warn('Failed to sync goal to Supabase:', error.message);
    if (goal.milestones && goal.milestones.length > 0) {
      const rows = goal.milestones.map((m) => ({
        id: m.id,
        goal_id: goal.id,
        user_id: userId,
        title: m.title,
        completed: m.completed,
      }));
      const { error: mErr } = await supabase.from('milestones').upsert(rows);
      if (mErr) console.warn('Failed to sync milestones to Supabase:', mErr.message);
    }
  } catch (err) {
    console.warn('Failed to sync goal to Supabase:', err);
  }
};

export const deleteGoal = async (goalId: string, userId: string): Promise<void> => {
  if (!supabase || !userId) return;
  try {
    await supabase.from('milestones').delete().eq('goal_id', goalId).eq('user_id', userId);
    await supabase.from('goals').delete().eq('id', goalId).eq('user_id', userId);
  } catch (err) {
    console.warn('Failed to delete goal from Supabase:', err);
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

export const syncHabit = async (habit: Habit, userId: string): Promise<void> => {
  if (!supabase || !userId) return;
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
      if (!error) return;
      if (!isMissingColumn(error)) {
        console.warn('Failed to sync habit to Supabase:', error.message);
        return;
      }
      habitDatesColumnMissing = true;
    }
    const { error } = await supabase.from('habits').upsert(row);
    if (error) console.warn('Failed to sync habit to Supabase:', error.message);
  } catch (err) {
    console.warn('Failed to sync habit to Supabase:', err);
  }
};

export const deleteHabit = async (habitId: string, userId: string): Promise<void> => {
  if (!supabase || !userId) return;
  try {
    const { error } = await supabase
      .from('habits')
      .delete()
      .eq('id', habitId)
      .eq('user_id', userId);
    if (error) console.warn('Failed to delete habit from Supabase:', error.message);
  } catch (err) {
    console.warn('Failed to delete habit from Supabase:', err);
  }
};

/* ------------------------------------------------------------------ */
/* Profiles                                                            */
/* ------------------------------------------------------------------ */

export const fetchProfile = async (userId: string): Promise<UserProfile | null> => {
  if (!supabase || !userId) return null;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('full_name, onboarding_completed, primary_focus, preferred_energy')
      .eq('id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return {
      fullName: data.full_name || undefined,
      onboardingCompleted: !!data.onboarding_completed,
      primaryFocus: data.primary_focus || undefined,
      preferredEnergy: data.preferred_energy || undefined,
    };
  } catch (err) {
    console.warn('Failed to fetch user profile:', err);
    return null;
  }
};

export const saveProfile = async (userId: string, profile: UserProfile): Promise<void> => {
  if (!supabase || !userId) return;
  try {
    const { error } = await supabase.from('profiles').upsert({
      id: userId,
      email: profile.email || undefined,
      full_name: profile.fullName || undefined,
      onboarding_completed: profile.onboardingCompleted,
      primary_focus: profile.primaryFocus || undefined,
      preferred_energy: profile.preferredEnergy || undefined,
      updated_at: new Date().toISOString(),
    });
    if (error) console.warn('Failed to save user profile:', error.message);
  } catch (err) {
    console.warn('Failed to save user profile:', err);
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

export const signOut = async () => {
  if (supabase) await supabase.auth.signOut();
};

export const getCurrentUser = async (): Promise<User | null> => {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data?.user || null;
};

export const onAuthChange = (callback: (user: User | null) => void) => {
  if (!supabase) return { unsubscribe: () => {} };
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user || null);
  });
  return { unsubscribe: () => data?.subscription.unsubscribe() };
};

export type { User };
