import type { UserState } from '../types';

/** Local calendar date as YYYY-MM-DD (not UTC, so "today" is right near midnight). */
export const toLocalISODate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const todayISO = (): string => toLocalISODate(new Date());

/** "2026-12-20" as a short, friendly date: "Sat 20 Dec" (adds the year if it isn't this year). */
export const formatShortDate = (iso?: string): string => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  const sameYear = y === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
};

/** "Today", "Tomorrow", "Yesterday" or the short date. */
export const relativeDay = (iso?: string): string => {
  if (!iso) return '';
  const today = todayISO();
  const shift = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return toLocalISODate(d);
  };
  if (iso === today) return 'Today';
  if (iso === shift(1)) return 'Tomorrow';
  if (iso === shift(-1)) return 'Yesterday';
  return formatShortDate(iso);
};

/**
 * Days in a row a habit was done, counting back from today (or from yesterday, so a
 * streak isn't lost just because today isn't logged yet).
 */
export const currentStreak = (dates: string[]): number => {
  const set = new Set(dates);
  const d = new Date();
  if (!set.has(toLocalISODate(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(toLocalISODate(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
};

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
const welcomeText = (name?: string) =>
  `Hi ${name || 'there'}! I'm your Candence coach. Ask me to plan your day, break a goal into small steps, or help when things feel like too much.`;

const WELCOME_SUGGESTIONS = ['Plan my day', 'Break down my goal', 'How does energy planning work?', 'Help me start a habit'];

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
    taskRemindersEnabled: true,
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
        text: welcomeText(name),
        timestamp: nowTime(),
        suggestions: WELCOME_SUGGESTIONS,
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
    // Older welcome messages said the workspace was "completely fresh", even once it wasn't.
    if (Array.isArray(parsed.chatHistory)) {
      parsed.chatHistory = parsed.chatHistory.map((m) =>
        m.id?.startsWith('c-welcome') && m.text?.includes('completely fresh')
          ? { ...m, text: welcomeText(typeof parsed.name === 'string' ? parsed.name : fallbackName), suggestions: WELCOME_SUGGESTIONS }
          : m,
      );
    }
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
