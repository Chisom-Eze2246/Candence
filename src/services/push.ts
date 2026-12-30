import { deletePushSubscription, savePushSubscription } from './supabase';

/** Public half of the VAPID key pair (safe in the browser). Set in Vercel. */
const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

export type PushSupport =
  /** Ready to turn on. */
  | 'supported'
  /** iPhone/iPad in Safari: must be added to the Home Screen first (iOS 16.4+). */
  | 'ios-needs-install'
  /** This browser can't receive push notifications. */
  | 'unsupported'
  /** The app's notification keys haven't been set up yet. */
  | 'not-configured';

export const isIOS = (): boolean =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const isStandalone = (): boolean =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const getPushSupport = (): PushSupport => {
  const hasApis = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (isIOS() && !isStandalone()) return 'ios-needs-install';
  if (!hasApis) return 'unsupported';
  if (!VAPID_PUBLIC_KEY) return 'not-configured';
  return 'supported';
};

export const registerServiceWorker = (): void => {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('Service worker failed:', err));
  });
};

const urlBase64ToUint8Array = (base64: string): Uint8Array<ArrayBuffer> => {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
};

const registration = async (): Promise<ServiceWorkerRegistration | null> => {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register('/sw.js'));
  } catch {
    return null;
  }
};

/** Is this device currently subscribed to Candence notifications? */
export const isPushEnabled = async (): Promise<boolean> => {
  if (getPushSupport() !== 'supported' || Notification.permission !== 'granted') return false;
  const reg = await registration();
  return !!(await reg?.pushManager.getSubscription());
};

export type EnableResult = 'enabled' | 'denied' | 'unavailable' | 'failed';

/** Ask permission, subscribe this device and save it to the user's account. */
export const enablePush = async (userId: string): Promise<EnableResult> => {
  if (getPushSupport() !== 'supported' || !VAPID_PUBLIC_KEY) return 'unavailable';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';
  try {
    const reg = await registration();
    if (!reg) return 'failed';
    await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ||
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      }));
    return (await savePushSubscription(sub.toJSON(), userId)) ? 'enabled' : 'failed';
  } catch (err) {
    console.warn('Could not turn on notifications:', err);
    return 'failed';
  }
};

/**
 * Make sure this device's notifications belong to the signed-in account. A browser keeps its
 * subscription across sign-outs, so after switching accounts it may still be saved under the
 * previous one (which this user can't overwrite). In that case get a fresh subscription.
 * Runs silently: it never asks for permission.
 */
const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const syncPushForUser = async (userId: string): Promise<void> => {
  if (getPushSupport() !== 'supported' || !VAPID_PUBLIC_KEY || Notification.permission !== 'granted') return;
  try {
    const reg = await registration();
    const existing = await reg?.pushManager.getSubscription();
    if (!reg || !existing) return;
    // Made with an older key (the keys were replaced): get a new subscription with the current key.
    const usedKey = existing.options?.applicationServerKey;
    const keyChanged =
      usedKey instanceof ArrayBuffer &&
      toBase64Url(new Uint8Array(usedKey)) !== VAPID_PUBLIC_KEY.trim().replace(/=+$/, '');
    if (!keyChanged && (await savePushSubscription(existing.toJSON(), userId))) return;
    if (keyChanged) await deletePushSubscription(existing.endpoint, userId).catch(() => undefined);
    await existing.unsubscribe().catch(() => undefined);
    const fresh = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
    await savePushSubscription(fresh.toJSON(), userId);
  } catch (err) {
    console.warn('Could not refresh notifications for this account:', err);
  }
};

export const disablePush = async (userId: string): Promise<void> => {
  const reg = await registration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await deletePushSubscription(sub.endpoint, userId);
  await sub.unsubscribe().catch(() => undefined);
};

/** Show a notification from the page (used for task reminders while the app is open). */
export const showLocalNotification = async (title: string, options: NotificationOptions): Promise<void> => {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const reg = await registration();
  if (reg) {
    await reg.showNotification(title, options);
    return;
  }
  try {
    new Notification(title, options);
  } catch {
    /* some browsers only allow notifications from a service worker */
  }
};
