// 냥법사 운영 — 형 폰 알림만 (tools/build-site.cjs). 저장해 두는 것 없음.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
// the operator page and its files always fresh, as the game's sw.js did for it (2026-11-18 · 11-23)
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req.url, { cache: 'no-store' }).catch(() => fetch(req)));
});
// one alert at a time (tag): a newer one takes the older one's place
self.addEventListener('push', (e) => {
  let m = {};
  try { m = (e.data && e.data.json()) || {}; } catch (er) { m = {}; }
  const title = typeof m.title === 'string' && m.title ? m.title : '냥법사 감시';
  const body = typeof m.body === 'string' ? m.body : '';
  e.waitUntil(self.registration.showNotification(title, { body, tag: 'cw-watch', renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: 'ops.html' } }));
});
// a tap brings back an open operator page, else opens it
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || 'ops.html';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const open = cs.find((c) => new URL(c.url).pathname.endsWith('/ops.html') && typeof c.focus === 'function');
    return open ? open.focus() : self.clients.openWindow(url);
  }));
});
