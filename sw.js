// Offline cache. Network first, so updates always reach people; falls back to the cache without a connection.
const CACHE = 'touchchess-v5';
const FILES = ['./', 'index.html', 'css/styles.css',
  'js/i18n.js', 'js/i18n-es.js', 'js/vendor/chess.js', 'js/lessons.js', 'js/lessons-es.js', 'js/puzzles.js', 'js/engine.js', 'js/app.js', 'js/overlay.js', 'js/class.js',
  'fonts/atkinson-400.woff2', 'fonts/atkinson-700.woff2',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
// Stockfish is 7 MB, so the app does not wait for it: it is saved in the background once the app is ready offline.
const ENGINE = ['js/vendor/stockfish/stockfish.js', 'js/vendor/stockfish/stockfish.wasm'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(() => caches.open(CACHE)).then(c => Promise.all(ENGINE.map(f => c.match(f).then(hit => hit || c.add(f)))))
    .catch(() => {})));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit =>
    hit || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
