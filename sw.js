// MediPflege Service Worker — Push-Benachrichtigungen empfangen
const CACHE = 'medi-pflege-v1';
const FILES = ['./', './index.html', './manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(clients.claim());
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).catch(() => caches.match('./index.html')))
  );
});

// Empfange Push-Nachrichten von ntfy.sh (via Service Worker Notification)
self.addEventListener('push', e => {
  const data = e.data ? e.data.text() : '💊 Medikament eingenommen';
  let title = '💊 Medikament eingenommen';
  let body = data;
  try {
    const parsed = JSON.parse(data);
    title = parsed.title || title;
    body = parsed.message || body;
  } catch {}

  e.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="%2327ae60"/><text y="75" x="50" text-anchor="middle" font-size="62">💊</text></svg>',
      badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="%2327ae60"/></svg>',
      vibrate: [300, 100, 300, 100, 500],
      tag: 'medi-' + Date.now(),
      requireInteraction: false,
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window' }).then(cs => {
      if (cs.length > 0) return cs[0].focus();
      return clients.openWindow('./index.html');
    })
  );
});

// Periodischer Sync (Polling als Fallback wenn Push nicht funktioniert)
self.addEventListener('message', e => {
  if (e.data?.type === 'SHOW_NOTIFICATION') {
    self.registration.showNotification(e.data.title, {
      body: e.data.body,
      vibrate: [300, 100, 300, 100, 500],
      tag: 'medi-' + Date.now(),
    });
  }
});
