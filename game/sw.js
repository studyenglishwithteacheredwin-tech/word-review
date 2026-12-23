// Keeps the games on the device, so they work offline after the first time. The words and pictures come from the app itself.
const CACHE = 'word-review-game-v2';
const SHELL = ['./', 'index.html', 'style.css', ...['bump', 'core', 'data', 'main', 'says', 'stage', 'tiles', 'ui'].map(f => `js/${f}.js`), ...['andika.woff2', 'lilita.woff2', 'captain.webp', 'heroes.webp', 'lava.webp', 'poster.webp', 'sea.webp', 'ship.webp', 'three.core.min.js', 'three.module.min.js', 'voice-2.mp3'].map(f => `assets/${f}`)];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('word-review-game-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const keep = r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; };
  if (url.pathname.includes('/assets/')) e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(keep)));   // big files: saved copy first
  else e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(keep).catch(() => caches.match(e.request)));                      // pages and code: newest first
});
