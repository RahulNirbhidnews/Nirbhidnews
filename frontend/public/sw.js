// Nirbhid News Service Worker — Background Web Push Notifications

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Nirbhid News',
    body: 'New breaking story published. Tap to read now.',
    url: '/',
    image: null,
    tag: 'nirbhid-news',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const uniqueTag =
    payload.tag && payload.tag !== 'nirbhid-news' && payload.tag !== 'nirbhid-admin-broadcast'
      ? payload.tag
      : `nirbhid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const options = {
    body: payload.body,
    icon: payload.image || '/assets/editor-rahul-jogdand.png',
    badge: '/assets/editor-rahul-jogdand.png',
    tag: uniqueTag,
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      url: payload.url || '/',
    },
  };

  if (payload.image) {
    options.image = payload.image;
  }

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});

