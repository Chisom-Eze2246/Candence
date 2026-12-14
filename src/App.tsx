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
  deleteGoal,
  deleteHabit,
  deleteTask,
  fetchCheckins,
  fetchGoals,
  fetchHabits,
  fetchProfile,
  fetchTasks,
  getCurrentUser,
  habitCheckinsSyncEnabled,
  onAuthChange,
  saveProfile,
  signOut,
  syncCheckin,
  syncGoal,
  syncHabit,
  syncTask,
} from './services/supabase';
import { generateCoachResponse } from './services/aiCoach';
import { browserTimezone, loadState, makeId, nowTime, saveState, toLocalISODate, todayISO } from './services/storage';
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
import { GuidedTour, buildTourSteps } from './components/common/GuidedTour';
import { FeedbackModal } from './components/common/FeedbackModal';
import { SettingsModal } from './components/common/SettingsModal';
import { LandingView } from './views/LandingView';

const DashboardView = lazy(() => import('./views/DashboardView').then((m) => ({ default: m.DashboardView })));
const PlanView = lazy(() => import('./views/PlanView').then((m) => ({ default: m.PlanView })));
const GoalsView = lazy(() => import('./views/GoalsView').then((m) => ({ default: m.GoalsView })));
const HabitsView = lazy(() => import('./views/HabitsView').then((m) => ({ default: m.HabitsView })));
const CoachView = lazy(() => import('./views/CoachView').then((m) => ({ default: m.CoachView })));
const PrivacyView = lazy(() => import('./views/PrivacyView').then((m) => ({ default: m.PrivacyView })));
const TermsView = lazy(() => import('./views/TermsView').then((m) => ({ default: m.TermsView })));

const PUBLIC_VIEWS: ViewId[] = ['landing', 'privacy', 'terms'];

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
});

export const App = () => {
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<UserState>(() => loadState(null, null));
  const [view, setView] = useState<ViewId>('landing');
  const [authOpen, setAuthOpen] = useState(false);
  const [aiPlannerOpen, setAiPlannerOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [checkInKind, setCheckInKind] = useState<CheckInKind | null>(null);
  const [rhythmOpen, setRhythmOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Check-in requested by a notification tap, opened once the workspace has loaded. */
  const pendingCheckin = useRef<CheckInKind | null>(takeCheckinParam());
  const [cloudLoaded, setCloudLoaded] = useState(false);

  /** Merge cloud data (tasks, goals, profile) into the local workspace after sign-in. */
  const loadCloudData = useCallback(async (u: User) => {
    try {
      const [tasks, goals, profile, cloudHabits, cloudCheckins] = await Promise.all([
        fetchTasks(u.id),
        fetchGoals(u.id),
        fetchProfile(u.id),
        fetchHabits(u.id),
        fetchCheckins(u.id),
      ]);
      const local = loadState(u.id, u.email);
      const hasData = tasks.length > 0 || goals.length > 0;
      const onboarded = !!(profile?.onboardingCompleted || local.onboardingCompleted || hasData);
      setState({
        ...local,
        name: profile?.fullName || u.user_metadata?.full_name || u.email?.split('@')[0] || local.name,
        currentEnergy: profile?.preferredEnergy || local.currentEnergy,
        primaryFocus: profile?.primaryFocus || local.primaryFocus,
        onboardingCompleted: onboarded,
        tasks,
        goals,
        habits: cloudHabits ? mergeHabits(cloudHabits, local.habits, u.id) : local.habits,
        checkins: cloudCheckins ? mergeCheckins(cloudCheckins, local.checkins) : local.checkins,
        wakeTime: profile?.wakeTime || local.wakeTime,
        sleepTime: profile?.sleepTime || local.sleepTime,
        morningCheckinTime: profile?.morningCheckinTime || local.morningCheckinTime,
        eveningReflectionTime: profile?.eveningReflectionTime || local.eveningReflectionTime,
        morningCheckinEnabled: profile?.morningCheckinEnabled ?? local.morningCheckinEnabled,
        eveningReflectionEnabled: profile?.eveningReflectionEnabled ?? local.eveningReflectionEnabled,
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

    getCurrentUser().then((u) => {
      if (u) {
        setUser(u);
        setView((v) => (v === 'landing' ? 'dashboard' : v));
        loadCloudData(u);
      }
    });

    const sub = onAuthChange((u) => {
      setUser(u);
      if (u) {
        setAuthOpen(false);
        setView((v) => (v === 'landing' ? 'dashboard' : v));
        loadCloudData(u);
      } else {
        setOnboardingOpen(false);
        setCheckInKind(null);
        setTourOpen(false);
        setCloudLoaded(false);
        setState(loadState(null, null));
        setView('landing');
      }
    });
    return () => sub.unsubscribe();
  }, [loadCloudData]);

  // Keep a local copy of the workspace for this account.
  useEffect(() => {
    saveState(state, user?.id);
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
  const autoBalance = () => {
    setState((s) => {
      const slot = (tasks: Task[], startHour: number, minutes: string) =>
        tasks.map((t, i) => ({ ...t, time: `${String(startHour + i).padStart(2, '0')}:${minutes}` }));
      const tasks = [
        ...slot(s.tasks.filter((t) => t.energy === 'high'), 9, '00'),
        ...slot(s.tasks.filter((t) => t.energy === 'medium'), 13, '30'),
        ...slot(s.tasks.filter((t) => t.energy === 'low'), 18, '00'),
      ];
      if (user?.id) tasks.forEach((t) => syncTask(t, user.id));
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
        const streak = done ? Math.max(0, h.streak - 1) : h.streak + 1;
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
    const userMsg: ChatMessage = { id: makeId('c'), sender: 'user', text, timestamp: nowTime() };
    setState((s) => ({ ...s, chatHistory: [...s.chatHistory, userMsg] }));
    try {
      const reply = await generateCoachResponse(text, state);
      setState((s) => ({ ...s, chatHistory: [...s.chatHistory, assistantMessage(makeId('c-reply'), reply)] }));
    } catch {
      const msg = assistantMessage(
        makeId('c-err'),
        "I couldn't process that right now. Please check your connection and try again.",
      );
      setState((s) => ({ ...s, chatHistory: [...s.chatHistory, msg] }));
    }
  };

  const setEnergy = (energy: EnergyLevel) => setState((s) => ({ ...s, currentEnergy: energy }));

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
    setState(loadState(null, null));
    setView('landing');
  };

  const inWorkspace = !!user && !PUBLIC_VIEWS.includes(view);

  return (
    <div className="min-h-screen bg-parchment text-ink flex flex-col font-sans">
      <Navbar
        currentView={view}
        onNavigate={navigate}
        currentEnergy={state.currentEnergy}
        onEnergyChange={setEnergy}
        currentUser={user}
        onOpenAuth={() => setAuthOpen(true)}
        onSignOut={handleSignOut}
        onOpenRhythm={() => setRhythmOpen(true)}
        onOpenFeedback={() => setFeedbackOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 pb-24 sm:pb-0">
        {inWorkspace && (
          <ReminderBanner
            tasks={state.tasks}
            onToggleTask={toggleTask}
            onOpenPlanner={() => navigate('plan')}
          />
        )}
        <Suspense
          fallback={
            <div className="min-h-[60vh] bg-parchment flex items-center justify-center p-8">
              <span className="text-xs text-stone tracking-wide">Loading workspace...</span>
            </div>
          }
        >
          {view === 'landing' && (
            <LandingView
              onLaunchApp={() => navigate('dashboard')}
              onNavigate={navigate}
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
              onOpenNewTask={() => navigate('plan')}
              onOpenAIPlanner={() => setAiPlannerOpen(true)}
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

      <FloatingCoachWidget
        state={state}
        onSendMessage={sendMessage}
        onNavigateToCoach={() => navigate('coach')}
        raised={inWorkspace}
      />
      {inWorkspace && <MobileBottomNav currentView={view} onNavigate={navigate} />}
      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={async (u) => {
          setUser(u);
          await loadCloudData(u);
          setAuthOpen(false);
          setView('dashboard');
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
      />
      <GuidedTour
        isOpen={tourOpen}
        steps={buildTourSteps(state.name, state.morningCheckinTime, state.morningCheckinEnabled)}
        onFinish={finishTour}
      />
    </div>
  );
};
