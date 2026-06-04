// ════════════════════════════════════════════════
//  MediPflege Service Worker
//  Behandelt Push-Benachrichtigungen + Offline
// ════════════════════════════════════════════════
const CACHE_VERSION = 'medi-pflege-v2';
const FILES_TO_CACHE = ['./', './index.html', './manifest.json'];

// ── Installation ──
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_VERSION).then(c => c.addAll(FILES_TO_CACHE))
  );
  self.skipWaiting();
});

// ── Aktivierung ──
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// ── Fetch (Offline-Fallback) ──
self.addEventListener('fetch', e => {
  if (e.request.url.includes('ntfy.sh') || e.request.url.includes('firebase')) {
    return; // Live-Data nicht cachen
  }
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).catch(() => caches.match('./index.html')))
  );
});

// ── Push-Event (von ntfy.sh oder FCM) ──
self.addEventListener('push', e => {
  let title = '💊 Medikament';
  let body  = 'Neue Einnahme bestätigt';
  let data  = {};

  try {
    if (e.data) {
      const text = e.data.text();
      try {
        const parsed = JSON.parse(text);
        title = parsed.title || title;
        body  = parsed.message || parsed.body || body;
        data  = parsed;
      } catch {
        body = text;
      }
    }
  } catch (err) {
    console.error('Push parse error:', err);
  }

  e.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="%2327ae60"/><text y="75" x="50" text-anchor="middle" font-size="62">💊</text></svg>',
      badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="%2327ae60"/></svg>',
      vibrate: [300, 100, 300, 100, 500],
      tag: 'medi-' + Date.now(),
      data,
      requireInteraction: false,
      renotify: true,
    })
  );
});

// ── Push-Nachricht angeklickt ──
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
      // Wenn schon ein Fenster offen → fokussieren
      for (const c of cs) {
        if (c.url.includes('medi-pflege') && 'focus' in c) {
          return c.focus();
        }
      }
      // Sonst neues öffnen
      if (self.clients.openWindow) {
        return self.clients.openWindow('./index.html');
      }
    })
  );
});

// ── Manuell: Notification von App auslösen ──
self.addEventListener('message', e => {
  if (e.data?.type === 'SHOW_NOTIFICATION') {
    self.registration.showNotification(e.data.title || '💊 MediPflege', {
      body: e.data.body || '',
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="%2327ae60"/><text y="75" x="50" text-anchor="middle" font-size="62">💊</text></svg>',
      vibrate: [300, 100, 300, 100, 500],
      tag: 'medi-' + Date.now(),
      renotify: true,
    });
  }
});
