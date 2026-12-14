// Network passthrough, no cache: it exists only so browsers offer to install the app.
// Caching here would bring back stale versions after a deploy.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => e.respondWith(fetch(e.request)));
