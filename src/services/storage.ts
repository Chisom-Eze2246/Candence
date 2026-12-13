import type { UserState } from '../types';

/** Local calendar date as YYYY-MM-DD (not UTC, so "today" is right near midnight). */
export const toLocalISODate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const todayISO = (): string => toLocalISODate(new Date());

export const nowTime = (): string =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export const makeId = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

/** A brand new, empty workspace. New accounts never get seed or demo data. */
export const createFreshState = (rawName = 'Friend'): UserState => {
  let name = rawName.trim();
  if (name.includes('@')) name = name.split('@')[0];
  name = name.charAt(0).toUpperCase() + name.slice(1);

  return {
    name: name || 'Friend',
    currentEnergy: 'high',
    wakeTime: '07:00',
    sleepTime: '23:00',
    primaryGoals: [],
    primaryFocus: '',
    onboardingCompleted: false,
    tasks: [],
    goals: [],
    habits: [],
    chatHistory: [
      {
        id: `c-welcome-${Date.now()}`,
        sender: 'assistant',
        text: `Hello ${name || 'there'}! Welcome to Candence, your personal life operating system. Your workspace is completely fresh. How can I assist you with your goals, habits, or schedule today?`,
        timestamp: nowTime(),
        suggestions: [
          'How does energy calibration work?',
          'Add my first goal',
          'Set up daily habits',
          'Plan today’s tasks',
        ],
      },
    ],
    waitlistSubscribers: [],
  };
};

const storageKey = (userId?: string | null) =>
  userId ? `candence_user_${userId}` : 'candence_guest_session';

// Old demo data from the prototype that must never show up for real users.
const LEGACY_MARKERS = ['Red Bull', 'rebel basement', 'Cyber-Neon', 'Alex'];

export const loadState = (userId?: string | null, email?: string | null): UserState => {
  const fallbackName = email ? email.split('@')[0] : 'Friend';
  try {
    ['candence_state_v1', 'mindmate_state_v1'].forEach((key) => {
      const raw = localStorage.getItem(key);
      if (raw && LEGACY_MARKERS.some((m) => raw.includes(m))) localStorage.removeItem(key);
    });

    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) {
      const fresh = createFreshState(fallbackName);
      saveState(fresh, userId);
      return fresh;
    }
    if (raw.includes('Red Bull') || raw.includes('rebel basement')) {
      const fresh = createFreshState(fallbackName);
      saveState(fresh, userId);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<UserState> & Record<string, unknown>;
    // Drop fields from the removed finance and skills feature.
    delete parsed.financeEntries;
    delete parsed.skills;
    return { ...createFreshState(fallbackName), ...parsed } as UserState;
  } catch (err) {
    console.error('Failed to load user state from localStorage', err);
    return createFreshState(fallbackName);
  }
};

export const saveState = (state: UserState, userId?: string | null): void => {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(state));
  } catch (err) {
    console.error('Failed to save state to localStorage', err);
  }
};
