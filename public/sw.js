// Minimal service worker so browsers allow installing PingPharma as a native-style app.
// Passes all requests straight to the network so the app never serves stale code or data.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});
