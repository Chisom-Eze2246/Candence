import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  ChatMessage,
  CheckIn,
  CheckInKind,
  DailyRhythm,
  EnergyLevel,
  Goal,
  Habit,
  NewGoal,
  NewHabit,
  NewTask,
  Task,
  UserState,
  ViewId,
} from './types';
import {
  fetchChatMessages,
  fetchCheckins,
  fetchGoals,
  fetchHabits,
  fetchProfile,
  fetchTasks,
  getStartupUser,
  habitCheckinsSyncEnabled,
  deleteMyAccount,
  onAuthChange,
  saveProfile,
  signOut,
  signOutLocal,
  saveChatMessages,
  syncCheckin,
} from './services/supabase';
import { mergeChat, missingFromCloud } from './services/chat';
import {
  applyPending,
  deleteGoal,
  deleteHabit,
  deleteTask,
  flushOutbox,
  syncGoal,
  syncHabit,
  syncTask,
  watchPending,
} from './services/outbox';
import { SyncStatus } from './components/common/SyncStatus';
import { generateCoachResponse } from './services/aiCoach';
import { browserTimezone, clearLocalUserData, currentStreak, loadState, makeId, nowTime, saveState, toLocalISODate, todayISO } from './services/storage';
import { dueCheckin, skipCheckinToday } from './services/rhythm';
import { disablePush, syncPushForUser } from './services/push';
import { Navbar } from './components/common/Navbar';
import { FloatingCoachWidget } from './components/common/FloatingCoachWidget';
import { AuthModal } from './components/common/AuthModal';
import { AIPlanModal } from './components/common/AIPlanModal';
import { OnboardingModal, type OnboardingResult } from './components/common/OnboardingModal';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { ReminderBanner } from './components/common/ReminderBanner';
import { CheckInModal, type CheckInSaveExtras } from './components/common/CheckInModal';
import { DailyRhythmModal } from './components/common/DailyRhythmModal';
import { WeeklyReviewModal } from './components/common/WeeklyReviewModal';
import { markWeekReviewed, shouldSuggestWeekReview } from './services/weekReview';
import { GuidedTour, buildTourSteps } from './components/common/GuidedTour';
import { FeedbackModal } from './components/common/FeedbackModal';
import { SettingsModal } from './components/common/SettingsModal';
import { ResetPasswordModal } from './components/common/ResetPasswordModal';
import { DeleteAccountModal, type DeleteResult } from './components/common/DeleteAccountModal';
import { LandingView } from './views/LandingView';

const DashboardView = lazy(() => import('./views/DashboardView').then((m) => ({ default: m.DashboardView })));
const PlanView = lazy(() => import('./views/PlanView').then((m) => ({ default: m.PlanView })));
const GoalsView = lazy(() => import('./views/GoalsView').then((m) => ({ default: m.GoalsView })));
const HabitsView = lazy(() => import('./views/HabitsView').then((m) => ({ default: m.HabitsView })));
const CoachView = lazy(() => import('./views/CoachView').then((m) => ({ default: m.CoachView })));
const AdminView = lazy(() => import('./views/AdminView').then((m) => ({ default: m.AdminView })));
const PrivacyView = lazy(() => import('./views/PrivacyView').then((m) => ({ default: m.PrivacyView })));
const TermsView = lazy(() => import('./views/TermsView').then((m) => ({ default: m.TermsView })));

const PUBLIC_VIEWS: ViewId[] = ['landing', 'privacy', 'terms'];
/** Where signing in lands: Today, or the admin page when the address is /admin. */
const homeAfterSignIn = (): ViewId => (window.location.pathname.toLowerCase() === '/admin' ? 'admin' : 'dashboard');

/**
 * Combine habits saved in the cloud with ones only on this device.
 * Cloud check-ins win once they are stored there; until the Phase 5 SQL is run,
 * this device's check-ins are kept. Device-only habits are uploaded.
 */
const mergeHabits = (cloud: Habit[], local: Habit[], userId: string): Habit[] => {
  const localById = new Map(local.map((h) => [h.id, h]));
  const cloudIds = new Set(cloud.map((h) => h.id));
  const fromCloud = cloud.map((c) => {
    const l = localById.get(c.id);
    if (!l || habitCheckinsSyncEnabled()) return c;
    return { ...c, completedDates: l.completedDates, streak: l.streak, bestStreak: Math.max(c.bestStreak, l.bestStreak) };
  });
  const deviceOnly = local.filter((h) => !cloudIds.has(h.id));
  deviceOnly.forEach((h) => syncHabit(h, userId));
  return [...deviceOnly, ...fromCloud];
};

/** Keep cloud check-ins, plus any made on this device that the cloud doesn't have yet. */
const mergeCheckins = (cloud: CheckIn[], local: CheckIn[]): CheckIn[] => {
  const key = (c: CheckIn) => `${c.kind}:${c.day}`;
  const cloudKeys = new Set(cloud.map(key));
  return [...cloud, ...local.filter((c) => !cloudKeys.has(key(c)))]
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 60);
};

/** Read and clear ?checkin=morning|evening, set when a notification is tapped. */
const takeCheckinParam = (): CheckInKind | null => {
  const params = new URLSearchParams(window.location.search);
  const v = params.get('checkin');
  if (v !== 'morning' && v !== 'evening') return null;
  params.delete('checkin');
  const qs = params.toString();
  window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
  return v;
};

const assistantMessage = (id: string, text: string): ChatMessage => ({
  id,
  sender: 'assistant',
  text,
  timestamp: nowTime(),
  createdAt: new Date().toISOString(),
});

export const App = () => {
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<UserState>(() => loadState(null, null));
  // Whose workspace `state` holds (null = signed-out guest). The local copy is only
  // saved under an account once that account's own data is loaded, so the empty
  // startup state can never overwrite it.
  const stateOwner = useRef<string | null>(null);
  const [view, setView] = useState<ViewId>('landing');
  const [authOpen, setAuthOpen] = useState(false);
  const [aiPlannerOpen, setAiPlannerOpen] = useState(false);
  const [weekReviewOpen, setWeekReviewOpen] = useState(false);
  const [weekCardShown, setWeekCardShown] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [checkInKind, setCheckInKind] = useState<CheckInKind | null>(null);
  const [rhythmOpen, setRhythmOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newTaskWanted, setNewTaskWanted] = useState(false);
  /** Check-in requested by a notification tap, opened once the workspace has loaded. */
  const pendingCheckin = useRef<CheckInKind | null>(takeCheckinParam());
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [pendingSync, setPendingSync] = useState(0);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  /** Merge cloud data (tasks, goals, profile) into the local workspace after sign-in. */
  const loadCloudData = useCallback(async (u: User) => {
    // Send anything saved while offline. Not awaited: what is still waiting is laid
    // over the cloud data below, so the screen is right either way.
    flushOutbox(u.id);
    // Show this device's copy straight away (works offline); cloud data replaces it below.
    stateOwner.current = u.id;
    setState(loadState(u.id, u.email));
    try {
      const [tasks, goals, profile, cloudHabits, cloudCheckins, cloudChat] = await Promise.all([
        fetchTasks(u.id),
        fetchGoals(u.id),
        fetchProfile(u.id),
        fetchHabits(u.id),
        fetchCheckins(u.id),
        fetchChatMessages(u.id),
      ]);
      // Signed out (or the account turned out to be deleted) while loading: stop here.
      if (stateOwner.current !== u.id) return;
      const local = loadState(u.id, u.email);
      // A failed load (null) keeps this device's copy instead of showing an empty plan.
      const merged = applyPending(u.id, {
        tasks: tasks ?? local.tasks,
        goals: goals ?? local.goals,
        habits: cloudHabits ? mergeHabits(cloudHabits, local.habits, u.id) : local.habits,
      });
      // Coach chat: one history from the cloud and this device. Upload what only this device has.
      // A failed load (null) keeps this device's copy.
      const chatHistory = cloudChat ? mergeChat(cloudChat, local.chatHistory) : local.chatHistory;
      if (cloudChat) {
        const missing = missingFromCloud(cloudChat, local.chatHistory, cloudChat.length >= 300);
        if (missing.length) saveChatMessages(missing, u.id);
      }
      const hasData = merged.tasks.length > 0 || merged.goals.length > 0;
      const onboarded = !!(profile?.onboardingCompleted || local.onboardingCompleted || hasData);
      setState({
        ...local,
        name: profile?.fullName || u.user_metadata?.full_name || u.email?.split('@')[0] || local.name,
        currentEnergy: profile?.preferredEnergy || local.currentEnergy,
        primaryFocus: profile?.primaryFocus || local.primaryFocus,
        onboardingCompleted: onboarded,
        tasks: merged.tasks,
        goals: merged.goals,
        habits: merged.habits,
        chatHistory,
        checkins: cloudCheckins ? mergeCheckins(cloudCheckins, local.checkins) : local.checkins,
        wakeTime: profile?.wakeTime || local.wakeTime,
        sleepTime: profile?.sleepTime || local.sleepTime,
        morningCheckinTime: profile?.morningCheckinTime || local.morningCheckinTime,
        eveningReflectionTime: profile?.eveningReflectionTime || local.eveningReflectionTime,
        morningCheckinEnabled: profile?.morningCheckinEnabled ?? local.morningCheckinEnabled,
        eveningReflectionEnabled: profile?.eveningReflectionEnabled ?? local.eveningReflectionEnabled,
        taskRemindersEnabled: profile?.taskRemindersEnabled ?? local.taskRemindersEnabled ?? true,
        timezone: profile?.timezone || local.timezone,
        tourCompleted: !!(profile?.tourCompleted || local.tourCompleted),
      });
      if (!onboarded) setOnboardingOpen(true);
      setCloudLoaded(true);
      syncPushForUser(u.id);
    } catch (err) {
      console.error('Error loading cloud user data:', err);
    }
  }, []);

  const navigate = useCallback(
    (target: ViewId) => {
      if (!user && !PUBLIC_VIEWS.includes(target)) {
        setAuthOpen(true);
        return;
      }
      setView(target);
    },
    [user],
  );

  // Initial route, existing session, and auth changes (including the Google redirect).
  useEffect(() => {
    const path = window.location.pathname.replace(/^\//, '').toLowerCase();
    if (path === 'privacy') setView('privacy');
    else if (path === 'terms') setView('terms');
    else if (path === 'admin') setView('admin');

    getStartupUser().then(async ({ user: u, deletedId }) => {
      if (u) {
        setUser(u);
        setView((v) => (v === 'landing' ? 'dashboard' : v));
        loadCloudData(u);
        return;
      }
      // Signed out on /admin: show the sign-in sheet over the landing page.
      if (path === 'admin') {
        setView('landing');
        setAuthOpen(true);
      }
      // The account was deleted elsewhere: remove this device's copy and its session.
      if (deletedId) {
        stateOwner.current = null;
        setUser(null);
        setState(loadState(null, null));
        setView('landing');
        clearLocalUserData(deletedId);
        await signOutLocal();
        window.setTimeout(() => clearLocalUserData(deletedId), 0);
      }
    });

    const sub = onAuthChange((u, event) => {
      // Arrived from a password reset email: ask for the new password.
      if (event === 'PASSWORD_RECOVERY') setResetPasswordOpen(true);
      setUser(u);
      if (u) {
        setAuthOpen(false);
        setView((v) => (v === 'landing' ? homeAfterSignIn() : v));
        loadCloudData(u);
      } else {
        setOnboardingOpen(false);
        setCheckInKind(null);
        setTourOpen(false);
        setCloudLoaded(false);
        stateOwner.current = null;
        setState(loadState(null, null));
        // Signed out: leave public pages (Privacy, Terms) open, move everything else to the landing page.
        setView((v) => (PUBLIC_VIEWS.includes(v) ? v : 'landing'));
      }
    });
    return () => sub.unsubscribe();
  }, [loadCloudData]);

  // Offline-safe saving: show what is waiting and retry it when possible.
  useEffect(() => {
    if (!user?.id) {
      setPendingSync(0);
      return;
    }
    const uid = user.id;
    const stop = watchPending(uid, setPendingSync);
    const retry = () => {
      if (navigator.onLine !== false) flushOutbox(uid);
    };
    const goOnline = () => {
      setOnline(true);
      retry();
    };
    const goOffline = () => setOnline(false);
    const onVisible = () => {
      if (document.visibilityState === 'visible') retry();
    };
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stop();
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || pendingSync === 0) return;
    const uid = user.id;
    const timer = window.setInterval(() => {
      if (navigator.onLine !== false) flushOutbox(uid);
    }, 30000);
    return () => window.clearInterval(timer);
  }, [user?.id, pendingSync]);

  // Keep a local copy of the workspace for this account.
  useEffect(() => {
    if (stateOwner.current === (user?.id ?? null)) saveState(state, user?.id);
  }, [state, user]);

  /* ---------------- Daily check-ins ---------------- */

  const workspaceReady = !!user && cloudLoaded && state.onboardingCompleted && !onboardingOpen && !tourOpen;

  // Open a check-in when one is due: on load, when the app comes back to the foreground,
  // every few minutes while open, or straight away after a notification tap.
  useEffect(() => {
    if (!workspaceReady || checkInKind) return;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      const requested = pendingCheckin.current;
      pendingCheckin.current = null;
      const kind = requested ?? dueCheckin(state, state.checkins);
      if (kind) {
        setCheckInKind(kind);
        setView((v) => (PUBLIC_VIEWS.includes(v) ? 'dashboard' : v));
      }
    };
    check();
    const timer = window.setInterval(check, 5 * 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [workspaceReady, checkInKind, state]);

  // A notification tapped while the app is already open (the service worker posts a message).
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      const kind = e.data?.checkin;
      if (kind === 'morning' || kind === 'evening') {
        pendingCheckin.current = null;
        setCheckInKind(kind);
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, []);

  const closeCheckIn = () => {
    if (checkInKind) skipCheckinToday(checkInKind);
    setCheckInKind(null);
  };

  const saveCheckIn = (checkin: CheckIn, extras: CheckInSaveExtras) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowISO = toLocalISODate(tomorrow);
    const moving = new Set(extras.moveToTomorrow ?? []);
    const moved: Task[] = [];

    setState((s) => ({
      ...s,
      currentEnergy: extras.energy ?? s.currentEnergy,
      checkins: [checkin, ...s.checkins.filter((c) => !(c.kind === checkin.kind && c.day === checkin.day))].slice(0, 60),
      tasks: moving.size
        ? s.tasks.map((t) => {
            if (!moving.has(t.id)) return t;
            const updated = { ...t, dueDate: tomorrowISO };
            moved.push(updated);
            return updated;
          })
        : s.tasks,
    }));
    setCheckInKind(null);

    if (user?.id) {
      const uid = user.id;
      syncCheckin(checkin, uid);
      // setState's updater has run by the next tick.
      window.setTimeout(() => moved.forEach((t) => syncTask(t, uid)), 0);
      if (extras.energy) saveProfile(uid, { onboardingCompleted: true, preferredEnergy: extras.energy });
    }
  };

  /* ---------------- Daily rhythm and tour ---------------- */

  const saveRhythm = (rhythm: DailyRhythm) => {
    setState((s) => ({ ...s, ...rhythm }));
    setRhythmOpen(false);
    if (user?.id) saveProfile(user.id, { onboardingCompleted: true, ...rhythm });
  };

  const finishTour = () => {
    setTourOpen(false);
    setState((s) => ({ ...s, tourCompleted: true }));
    if (user?.id) saveProfile(user.id, { onboardingCompleted: true, tourCompleted: true });
  };

  const replayTour = () => {
    setRhythmOpen(false);
    setView('dashboard');
    setTourOpen(true);
  };

  /* ---------------- Tasks ---------------- */

  const toggleTask = (id: string) => {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => {
        if (t.id !== id) return t;
        const updated: Task = {
          ...t,
          completed: !t.completed,
          status: t.completed ? 'pending' : 'completed',
        };
        if (user?.id) syncTask(updated, user.id);
        return updated;
      }),
    }));
  };

  const addTask = (input: NewTask) => {
    const task: Task = { ...input, id: makeId('task'), completed: false, status: 'pending' };
    setState((s) => ({ ...s, tasks: [task, ...s.tasks] }));
    if (user?.id) syncTask(task, user.id);
  };

  const removeTask = (id: string) => {
    setState((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
    if (user?.id) deleteTask(id, user.id);
  };

  const updateTask = (task: Task) => {
    setState((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === task.id ? task : t)) }));
    if (user?.id) syncTask(task, user.id);
  };

  /** Re-slot tasks into energy windows: high from 09:00, medium from 13:30, low from 18:00. */
  /**
   * "Arrange my day": gives today's unfinished tasks a time that suits the energy they
   * take (hard ones first, easy ones in the evening), one after another with short breaks.
   * Other days, finished tasks and anything already in the past stay as they are.
   */
  const autoBalance = () => {
    setState((s) => {
      const today = todayISO();
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const nextQuarter = Math.ceil((nowMins + 5) / 15) * 15;
      const starts: Record<EnergyLevel, number> = { high: 9 * 60, medium: 13 * 60 + 30, low: 18 * 60 };
      const order: EnergyLevel[] = ['high', 'medium', 'low'];
      const todo = s.tasks
        .filter((t) => !t.completed && (!t.dueDate || t.dueDate === today))
        .sort((a, b) => order.indexOf(a.energy || 'medium') - order.indexOf(b.energy || 'medium'));
      if (todo.length === 0) return s;
      const changed = new Map<string, Task>();
      let cursor = 0;
      for (const t of todo) {
        const startOfWindow = Math.max(starts[t.energy || 'medium'], nextQuarter);
        cursor = Math.max(cursor, startOfWindow);
        const at = Math.min(cursor, 23 * 60 + 30);
        const hhmm = `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;
        changed.set(t.id, { ...t, time: hhmm, dueTime: hhmm, dueDate: today });
        cursor = at + (t.durationMinutes || 30) + 15;
      }
      const tasks = s.tasks.map((t) => changed.get(t.id) || t);
      if (user?.id) changed.forEach((t) => syncTask(t, user.id));
      return { ...s, tasks };
    });
  };

  /* ---------------- Habits ---------------- */

  const toggleHabitDate = (habitId: string, date: string) => {
    setState((s) => ({
      ...s,
      habits: s.habits.map((h) => {
        if (h.id !== habitId) return h;
        const done = h.completedDates.includes(date);
        const completedDates = done
          ? h.completedDates.filter((d) => d !== date)
          : [...h.completedDates, date];
        const streak = currentStreak(completedDates);
        const updated = { ...h, completedDates, streak, bestStreak: Math.max(h.bestStreak, streak) };
        if (user?.id) syncHabit(updated, user.id);
        return updated;
      }),
    }));
  };

  const addHabit = (input: NewHabit) => {
    const habit = { ...input, id: makeId('h'), streak: 1, bestStreak: 1, completedDates: [todayISO()] };
    setState((s) => ({ ...s, habits: [habit, ...s.habits] }));
    if (user?.id) syncHabit(habit, user.id);
  };

  const removeHabit = (id: string) => {
    setState((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) }));
    if (user?.id) deleteHabit(id, user.id);
  };

  /* ---------------- Goals ---------------- */

  const toggleMilestone = (goalId: string, milestoneId: string) => {
    setState((s) => ({
      ...s,
      goals: s.goals.map((g) => {
        if (g.id !== goalId) return g;
        const milestones = g.milestones.map((m) =>
          m.id === milestoneId ? { ...m, completed: !m.completed } : m,
        );
        const done = milestones.filter((m) => m.completed).length;
        const progress = milestones.length > 0 ? Math.round((done / milestones.length) * 100) : 0;
        const updated: Goal = {
          ...g,
          milestones,
          progress,
          status: progress === 100 ? 'completed' : 'active',
        };
        if (user?.id) syncGoal(updated, user.id);
        return updated;
      }),
    }));
  };

  const addGoal = (input: NewGoal) => {
    const goal: Goal = {
      ...input,
      id: input.id || makeId('goal'),
      progress: 0,
      status: 'active',
    };
    setState((s) => ({ ...s, goals: [goal, ...s.goals] }));
    if (user?.id) syncGoal(goal, user.id);
  };

  const removeGoal = (id: string) => {
    setState((s) => ({ ...s, goals: s.goals.filter((g) => g.id !== id) }));
    if (user?.id) deleteGoal(id, user.id);
  };

  const updateGoal = (goal: Goal) => {
    setState((s) => ({ ...s, goals: s.goals.map((g) => (g.id === goal.id ? goal : g)) }));
    if (user?.id) syncGoal(goal, user.id);
  };

  const addMilestone = (goalId: string, title: string) => {
    setState((s) => ({
      ...s,
      goals: s.goals.map((g) => {
        if (g.id !== goalId) return g;
        const milestones = [...g.milestones, { id: makeId('m'), title, completed: false }];
        const progress = Math.round(
          (milestones.filter((m) => m.completed).length / milestones.length) * 100,
        );
        const updated: Goal = { ...g, milestones, progress };
        if (user?.id) syncGoal(updated, user.id);
        return updated;
      }),
    }));
  };

  /* ---------------- Coach and energy ---------------- */

  const sendMessage = async (text: string) => {
    const userMsg: ChatMessage = {
      id: makeId('c'),
      sender: 'user',
      text,
      timestamp: nowTime(),
      createdAt: new Date().toISOString(),
    };
    setState((s) => ({ ...s, chatHistory: [...s.chatHistory, userMsg] }));
    // Saved to the cloud as it is sent. If that fails, the next load uploads it.
    if (user?.id) saveChatMessages([userMsg], user.id);
    try {
      const reply = await generateCoachResponse(text, state);
      const replyMsg = assistantMessage(makeId('c-reply'), reply);
      setState((s) => ({ ...s, chatHistory: [...s.chatHistory, replyMsg] }));
      if (user?.id) saveChatMessages([replyMsg], user.id);
    } catch {
      const msg = assistantMessage(
        makeId('c-err'),
        "I couldn't process that right now. Please check your connection and try again.",
      );
      setState((s) => ({ ...s, chatHistory: [...s.chatHistory, msg] }));
    }
  };

  const setEnergy = (energy: EnergyLevel) => setState((s) => ({ ...s, currentEnergy: energy }));

  /* ---------------- Weekly review ---------------- */

  // Suggest the review on Today (Sundays and Mondays) once this account's data is loaded.
  useEffect(() => {
    setWeekCardShown(cloudLoaded && shouldSuggestWeekReview(user?.id, state));
    // Only re-check when the account or its loaded data changes, not on every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, cloudLoaded]);

  const openWeekReview = () => {
    markWeekReviewed(user?.id);
    setWeekCardShown(false);
    setWeekReviewOpen(true);
  };

  const saveFocus = (focus: string) => {
    setState((s) => ({ ...s, primaryFocus: focus }));
    if (user?.id) saveProfile(user.id, { onboardingCompleted: true, primaryFocus: focus });
  };

  const askCoachAboutWeek = (message: string) => {
    setWeekReviewOpen(false);
    navigate('coach');
    sendMessage(message);
  };

  /* ---------------- Onboarding ---------------- */

  const completeOnboarding = async (result: OnboardingResult) => {
    const goal: Goal | null = result.goal
      ? { ...result.goal, id: makeId('goal'), progress: 0, status: 'active' }
      : null;
    const tasks: Task[] = result.tasks.map((t) => ({
      ...t,
      id: makeId('task'),
      completed: false,
      status: 'pending',
      goalId: t.goalId || goal?.id,
    }));

    setState((s) => ({
      ...s,
      name: result.name || s.name,
      primaryFocus: result.primaryFocus,
      currentEnergy: result.energy,
      onboardingCompleted: true,
      ...result.rhythm,
      goals: goal ? [goal, ...s.goals] : s.goals,
      tasks: tasks.length > 0 ? [...tasks, ...s.tasks] : s.tasks,
    }));
    setOnboardingOpen(false);
    setView('dashboard');
    if (!state.tourCompleted) window.setTimeout(() => setTourOpen(true), 400);
    // They just set up their day, so don't follow onboarding with a check-in straight away.
    const dueNow = dueCheckin({ ...state, ...result.rhythm }, state.checkins);
    if (dueNow) skipCheckinToday(dueNow);

    if (user?.id) {
      await Promise.all([
        saveProfile(user.id, {
          fullName: result.name,
          email: user.email,
          onboardingCompleted: true,
          primaryFocus: result.primaryFocus,
          preferredEnergy: result.energy,
          ...result.rhythm,
          timezone: result.rhythm.timezone || browserTimezone(),
        }),
        goal ? syncGoal(goal, user.id) : Promise.resolve(),
        ...tasks.map((t) => syncTask(t, user.id)),
      ]);
    }
  };

  const handleSignOut = async () => {
    // Stop this device getting the old account's notifications (needs the session, so first).
    if (user?.id) await disablePush(user.id).catch(() => undefined);
    await signOut();
    setOnboardingOpen(false);
    setCheckInKind(null);
    setTourOpen(false);
    setCloudLoaded(false);
    setUser(null);
    stateOwner.current = null;
    setState(loadState(null, null));
    setView('landing');
  };

  const handleDeleteAccount = async (): Promise<DeleteResult> => {
    const uid = user?.id;
    if (!uid) return 'failed';
    // Unsubscribe this device from notifications while the session still works.
    await disablePush(uid).catch(() => undefined);
    const result = await deleteMyAccount();
    if (result !== 'deleted') return result;
    await signOutLocal();
    setDeleteOpen(false);
    setOnboardingOpen(false);
    setCheckInKind(null);
    setTourOpen(false);
    setCloudLoaded(false);
    setUser(null);
    stateOwner.current = null;
    setState(loadState(null, null));
    setView('landing');
    clearLocalUserData(uid);
    // Clear again after React has saved the final state, in case it wrote the old key.
    setTimeout(() => clearLocalUserData(uid), 0);
    return result;
  };

  const inWorkspace = !!user && !PUBLIC_VIEWS.includes(view) && view !== 'admin';

  return (
    <div className="min-h-screen bg-parchment text-ink flex flex-col font-sans">
      <Navbar
        currentView={view}
        onNavigate={navigate}
        currentUser={user}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenRhythm={() => setRhythmOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 pb-28 md:pb-0">
        {inWorkspace && (
          <ReminderBanner
            tasks={state.tasks}
            alerts={state.taskRemindersEnabled !== false}
            onToggleTask={toggleTask}
            onOpenPlanner={() => navigate('plan')}
            quiet={view === 'dashboard' || view === 'coach'}
          />
        )}
        <Suspense
          fallback={
            <div className="min-h-[60vh] bg-parchment flex items-center justify-center p-8">
              <span className="text-xs text-stone tracking-wide">Loading...</span>
            </div>
          }
        >
          {view === 'landing' && (
            <LandingView
              onLaunchApp={() => navigate('dashboard')}
              onNavigate={navigate}
            />
          )}
          {view === 'admin' && user && (
            <AdminView
              onBack={() => {
                window.history.replaceState(null, '', '/');
                navigate('dashboard');
              }}
            />
          )}
          {view === 'privacy' && <PrivacyView onBack={() => navigate('landing')} />}
          {view === 'terms' && <TermsView onBack={() => navigate('landing')} />}
          {view === 'dashboard' && (
            <DashboardView
              state={state}
              onToggleTask={toggleTask}
              onCheckHabit={(id) => toggleHabitDate(id, todayISO())}
              onSetEnergy={setEnergy}
              onNavigate={navigate}
              onOpenNewTask={() => {
                setNewTaskWanted(true);
                navigate('plan');
              }}
              onOpenAIPlanner={() => setAiPlannerOpen(true)}
              onOpenWeekReview={openWeekReview}
              suggestWeekReview={weekCardShown}
              onDismissWeekReview={() => {
                markWeekReviewed(user?.id);
                setWeekCardShown(false);
              }}
            />
          )}
          {view === 'plan' && (
            <PlanView
              state={state}
              onToggleTask={toggleTask}
              onAddTask={addTask}
              onUpdateTask={updateTask}
              onDeleteTask={removeTask}
              onAutoBalance={autoBalance}
              onOpenAIPlanner={() => setAiPlannerOpen(true)}
              openNewTask={newTaskWanted}
              onNewTaskOpened={() => setNewTaskWanted(false)}
            />
          )}
          {view === 'goals' && (
            <GoalsView
              state={state}
              onToggleMilestone={toggleMilestone}
              onAddGoal={addGoal}
              onUpdateGoal={updateGoal}
              onDeleteGoal={removeGoal}
              onAddMilestone={addMilestone}
              onToggleTask={toggleTask}
              onAddTask={addTask}
            />
          )}
          {view === 'habits' && (
            <HabitsView
              state={state}
              onToggleHabitDate={toggleHabitDate}
              onAddHabit={addHabit}
              onDeleteHabit={removeHabit}
            />
          )}
          {view === 'coach' && <CoachView state={state} onSendMessage={sendMessage} onSetEnergy={setEnergy} />}
        </Suspense>
      </main>

      {/* Larger screens only (phones have the Coach tab), and not on the Coach screen itself. */}
      {inWorkspace && view !== 'coach' && (
        <FloatingCoachWidget
          state={state}
          onSendMessage={sendMessage}
          onNavigateToCoach={() => navigate('coach')}
        />
      )}
      {inWorkspace && <MobileBottomNav currentView={view} onNavigate={navigate} />}
      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={async (u) => {
          setUser(u);
          await loadCloudData(u);
          setAuthOpen(false);
          setView(homeAfterSignIn());
        }}
      />
      <AIPlanModal
        isOpen={aiPlannerOpen}
        onClose={() => setAiPlannerOpen(false)}
        state={state}
        onAddGoal={addGoal}
        onAddTask={addTask}
      />
      <OnboardingModal
        isOpen={onboardingOpen}
        initialName={state.name}
        initialEnergy={state.currentEnergy}
        state={state}
        userId={user?.id}
        onComplete={completeOnboarding}
      />
      <CheckInModal
        kind={checkInKind}
        state={state}
        onClose={closeCheckIn}
        onSave={saveCheckIn}
        onAddTask={addTask}
      />
      <WeeklyReviewModal
        isOpen={weekReviewOpen}
        state={state}
        onClose={() => setWeekReviewOpen(false)}
        onMoveTask={(task, dueDate) => updateTask({ ...task, dueDate })}
        onDeleteTask={removeTask}
        onSaveFocus={saveFocus}
        onAskCoach={askCoachAboutWeek}
      />
      <DailyRhythmModal
        isOpen={rhythmOpen}
        state={state}
        userId={user?.id}
        onClose={() => setRhythmOpen(false)}
        onSave={saveRhythm}
        onReplayTour={replayTour}
      />
      <FeedbackModal
        isOpen={feedbackOpen}
        userId={user?.id}
        email={user?.email}
        page={view}
        onClose={() => setFeedbackOpen(false)}
      />
      {user && (
        <SyncStatus
          pending={pendingSync}
          online={online}
          onRetry={() => flushOutbox(user.id)}
          raised={inWorkspace}
        />
      )}
      <ResetPasswordModal isOpen={resetPasswordOpen} onClose={() => setResetPasswordOpen(false)} />
      <SettingsModal
        isOpen={settingsOpen}
        user={user}
        onClose={() => setSettingsOpen(false)}
        onOpenRhythm={() => setRhythmOpen(true)}
        onReplayTour={replayTour}
        onOpenFeedback={() => setFeedbackOpen(true)}
        onOpenPrivacy={() => navigate('privacy')}
        onOpenTerms={() => navigate('terms')}
        onSignOut={handleSignOut}
        onDeleteAccount={() => setDeleteOpen(true)}
      />
      <DeleteAccountModal
        isOpen={deleteOpen}
        email={user?.email}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteAccount}
      />
      <GuidedTour
        isOpen={tourOpen}
        steps={buildTourSteps(state.name, state.morningCheckinTime, state.morningCheckinEnabled)}
        onFinish={finishTour}
      />
    </div>
  );
};
