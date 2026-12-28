import type { BeforeSendEvent } from '@vercel/analytics/react';

/** Query parameters worth keeping: where a visitor came from (TikTok, WhatsApp, ads, ambassadors). */
const KEEP = /^(utm_[a-z]+|ref|src)$/i;

/**
 * Cleans each page view before it goes to Vercel Web Analytics (no cookies, no personal data):
 * drops the private /admin page, and strips everything from the address except the
 * campaign tags above, so password-reset tokens and other details are never sent.
 */
export const cleanAnalyticsEvent = (event: BeforeSendEvent): BeforeSendEvent | null => {
  try {
    const url = new URL(event.url);
    if (url.pathname.toLowerCase().startsWith('/admin')) return null;
    const kept = new URLSearchParams();
    url.searchParams.forEach((value, key) => {
      if (KEEP.test(key)) kept.set(key.toLowerCase(), value.slice(0, 100));
    });
    const query = kept.toString();
    return { ...event, url: `${url.origin}${url.pathname}${query ? `?${query}` : ''}` };
  } catch {
    return null;
  }
};
