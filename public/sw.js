/* Candence service worker: shows morning check-in and evening reflection
   notifications, even when the app is closed, and opens the right screen on tap. */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'Candence';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/mindmate-mascot.jpg',
      badge: '/favicon.svg',
      tag: data.tag || 'candence',
      renotify: true,
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin) {
          await client.focus();
          // Already open: ask the app to show the check-in instead of reloading it.
          const checkin = new URL(target).searchParams.get('checkin');
          if (checkin) return client.postMessage({ checkin });
          if ('navigate' in client) return client.navigate(target);
          return undefined;
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});
