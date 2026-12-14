// Macht die App offline nutzbar. Bei jeder Änderung an der App die VERSION erhöhen,
// sonst zeigt das Handy weiter den alten Stand.
const VERSION = 11;
const CACHE = `einkaufsliste-v${VERSION}`;
const FILES = ['./', 'style.css', 'data.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'papier.webp', 'graphit.png', 'kugel.webp', 'riss-block.svg', 'riss-oben.svg', 'riss-unten.svg', 'patrick-hand.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('einkaufsliste-v') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  }));
});
