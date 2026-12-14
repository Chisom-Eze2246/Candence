import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  ChatMessage,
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
  fetchGoals,
  fetchHabits,
  fetchProfile,
  fetchTasks,
  getCurrentUser,
  habitCheckinsSyncEnabled,
  joinWaitlist,
  onAuthChange,
  saveProfile,
  signOut,
  syncGoal,
  syncHabit,
  syncTask,
} from './services/supabase';
import { generateCoachResponse } from './services/aiCoach';
import { loadState, makeId, nowTime, saveState, todayISO } from './services/storage';
import { Navbar } from './components/common/Navbar';
import { FloatingCoachWidget } from './components/common/FloatingCoachWidget';
import { WaitlistModal } from './components/common/WaitlistModal';
import { AuthModal } from './components/common/AuthModal';
import { AIPlanModal } from './components/common/AIPlanModal';
import { OnboardingModal, type OnboardingResult } from './components/common/OnboardingModal';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { ReminderBanner } from './components/common/ReminderBanner';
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
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [aiPlannerOpen, setAiPlannerOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  /** Merge cloud data (tasks, goals, profile) into the local workspace after sign-in. */
  const loadCloudData = useCallback(async (u: User) => {
    try {
      const [tasks, goals, profile, cloudHabits] = await Promise.all([
        fetchTasks(u.id),
        fetchGoals(u.id),
        fetchProfile(u.id),
        fetchHabits(u.id),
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
      });
      if (!onboarded) setOnboardingOpen(true);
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

  const handleJoinWaitlist = (email: string, role?: string) => {
    setState((s) => ({
      ...s,
      waitlistSubscribers: [...s.waitlistSubscribers, { email, date: todayISO() }],
    }));
    joinWaitlist(email, role);
    return true;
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
      goals: goal ? [goal, ...s.goals] : s.goals,
      tasks: tasks.length > 0 ? [...tasks, ...s.tasks] : s.tasks,
    }));
    setOnboardingOpen(false);
    setView('dashboard');

    if (user?.id) {
      await Promise.all([
        saveProfile(user.id, {
          fullName: result.name,
          email: user.email,
          onboardingCompleted: true,
          primaryFocus: result.primaryFocus,
          preferredEnergy: result.energy,
        }),
        goal ? syncGoal(goal, user.id) : Promise.resolve(),
        ...tasks.map((t) => syncTask(t, user.id)),
      ]);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    setOnboardingOpen(false);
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
        onOpenWaitlist={() => setWaitlistOpen(true)}
        currentUser={user}
        onOpenAuth={() => setAuthOpen(true)}
        onSignOut={handleSignOut}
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
              onJoinWaitlist={handleJoinWaitlist}
              waitlistCount={state.waitlistSubscribers.length}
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
      <WaitlistModal isOpen={waitlistOpen} onClose={() => setWaitlistOpen(false)} onJoin={handleJoinWaitlist} />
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
        onComplete={completeOnboarding}
      />
    </div>
  );
};
