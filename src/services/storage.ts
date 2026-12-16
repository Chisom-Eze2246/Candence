import type { UserState } from '../types';

/** Local calendar date as YYYY-MM-DD (not UTC, so "today" is right near midnight). */
export const toLocalISODate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const todayISO = (): string => toLocalISODate(new Date());

export const nowTime = (): string =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export const makeId = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

/** "HH:MM" to minutes since midnight. */
export const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return ((h || 0) * 60 + (m || 0)) % 1440;
};

/** Minutes since midnight to "HH:MM" (wraps past midnight). */
export const fromMinutes = (mins: number): string => {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export const browserTimezone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

/** Sensible check-in times for a wake and sleep time. */
export const defaultCheckinTimes = (wakeTime: string, sleepTime: string) => ({
  morningCheckinTime: fromMinutes(toMinutes(wakeTime) + 30),
  eveningReflectionTime: fromMinutes(toMinutes(sleepTime) - 90),
});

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
    morningCheckinTime: '07:30',
    eveningReflectionTime: '21:30',
    morningCheckinEnabled: true,
    eveningReflectionEnabled: true,
    timezone: browserTimezone(),
    checkins: [],
    tourCompleted: false,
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

/** Removes everything this device stored for one account (used after deleting the account). */
export const clearLocalUserData = (userId: string): void => {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.includes(userId)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Storage unavailable: nothing to clear.
  }
};
