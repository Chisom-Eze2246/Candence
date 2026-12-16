/** Appearance: follow the device (Automatic), or always Light / Dark. Saved per device. */
export type ThemePref = 'system' | 'light' | 'dark';

const KEY = 'candence-theme';
const BAR = { light: '#f2f2f7', dark: '#000000' };
const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)');

export const getThemePref = (): ThemePref => {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
};

/** Whether the app is showing dark colors right now. */
export const isDarkActive = (pref: ThemePref = getThemePref()): boolean =>
  pref === 'dark' || (pref === 'system' && !!darkQuery()?.matches);

/** Keep the browser / iPhone status bar color in step with the app. */
const syncThemeColor = (pref: ThemePref) => {
  const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  metas.forEach((m) => {
    const forScheme = m.media.includes('dark') ? 'dark' : 'light';
    m.content = pref === 'system' ? BAR[forScheme] : BAR[pref];
  });
};

export const applyTheme = (pref: ThemePref): void => {
  const root = document.documentElement;
  if (pref === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', pref);
  syncThemeColor(pref);
};

export const setThemePref = (pref: ThemePref): void => {
  try {
    if (pref === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    /* still applies for this visit */
  }
  applyTheme(pref);
};
