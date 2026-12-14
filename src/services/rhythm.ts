import type { CheckIn, CheckInKind, DailyRhythm } from '../types';
import { fromMinutes, todayISO, toMinutes } from './storage';

export interface RhythmWindow {
  label: string;
  start: string;
  end: string;
  hint: string;
}

/**
 * The day's energy windows, worked out from wake and sleep times.
 * Alertness usually peaks 2 to 5 hours after waking, dips in the early
 * afternoon, picks up again, then winds down before sleep.
 */
export const rhythmWindows = (wakeTime: string, sleepTime: string): RhythmWindow[] => {
  const wake = toMinutes(wakeTime);
  const sleep = toMinutes(sleepTime);
  return [
    { label: 'Deep focus', start: fromMinutes(wake + 120), end: fromMinutes(wake + 300), hint: 'Your hardest, most important work.' },
    { label: 'Afternoon dip', start: fromMinutes(wake + 420), end: fromMinutes(wake + 540), hint: 'Light admin, a walk, or a short rest.' },
    { label: 'Second wind', start: fromMinutes(wake + 540), end: fromMinutes(wake + 660), hint: 'Meetings, study review, creative work.' },
    { label: 'Wind down', start: fromMinutes(sleep - 90), end: fromMinutes(sleep), hint: 'Screens off, reflect, plan tomorrow.' },
  ];
};

export const findCheckin = (checkins: CheckIn[], kind: CheckInKind, day = todayISO()) =>
  checkins.find((c) => c.kind === kind && c.day === day);

const dismissKey = (kind: CheckInKind) => `candence_checkin_skipped_${kind}_${todayISO()}`;

export const skipCheckinToday = (kind: CheckInKind) => {
  try {
    localStorage.setItem(dismissKey(kind), '1');
  } catch {
    /* ignore */
  }
};

const skippedToday = (kind: CheckInKind) => {
  try {
    return localStorage.getItem(dismissKey(kind)) === '1';
  } catch {
    return false;
  }
};

/**
 * Which check-in to offer when the app opens, if any: the morning one from its
 * time until noon, the evening one from its time until midnight.
 */
export const dueCheckin = (rhythm: DailyRhythm, checkins: CheckIn[], now = new Date()): CheckInKind | null => {
  const mins = now.getHours() * 60 + now.getMinutes();
  const morning = toMinutes(rhythm.morningCheckinTime);
  const evening = toMinutes(rhythm.eveningReflectionTime);
  if (
    rhythm.morningCheckinEnabled &&
    mins >= morning &&
    mins < 12 * 60 &&
    !findCheckin(checkins, 'morning') &&
    !skippedToday('morning')
  ) {
    return 'morning';
  }
  if (
    rhythm.eveningReflectionEnabled &&
    mins >= evening &&
    mins >= 12 * 60 &&
    !findCheckin(checkins, 'evening') &&
    !skippedToday('evening')
  ) {
    return 'evening';
  }
  return null;
};
