/* Ao alterar qualquer arquivo do app, incremente VERSION. */
const VERSION = '7';
const PREFIX = 'tanque-';
const CACHE = PREFIX + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'tema.js', 'calc.js', 'voz.js', 'app.js', 'manifest.webmanifest',
  'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c =>
    (await c.match(r.mode === 'navigate' ? 'index.html' : r, { ignoreSearch: true })) || fetch(r)));
});
