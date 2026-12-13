// Only the signed-out shell is cacheable. Never cache API or identity traffic.
const cacheName = 'loops-__CACHE_KEY__';
const assets = __FILES__;
const urls = new Set(assets.map((path) => new URL(path, self.registration.scope).href));
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.addAll(assets))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith('loops-') && k !== cacheName) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.href === self.registration.scope) url.pathname += 'index.html';
  if (!urls.has(url.href)) return;
  e.respondWith(
    caches
      .open(cacheName)
      .then((c) => c.match(url.href))
      .then((hit) => hit || fetch(e.request)),
  );
});
self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Closing the Loops', {
      body: 'You have a team request to review. Sign in to see it.',
      tag: 'loops-request',
      icon: './icon.svg',
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const sessions = await self.clients.matchAll({ type: 'window' });
      const open = sessions.find((w) => new URL(w.url).pathname === '/');
      if (open) return open.focus();
      return self.clients.openWindow('/');
    })(),
  );
});
