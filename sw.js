// Офлайн-кэш: файлы приложения сохраняются при установке,
// схемы и видео с сайта кэшируются при первом просмотре.
const VERSION = 'v1';
const APP = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/view.js', 'js/cube.js',
  'data/stages.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open('app-' + VERSION).then((c) => c.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((k) => k.startsWith('app-') && k !== 'app-' + VERSION).map((k) => caches.delete(k)),
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return; // видео отдаём напрямую
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // Сначала сеть (чтобы получать обновления), при отсутствии интернета — кэш.
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone();
      caches.open('app-' + VERSION).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
  } else if (url.pathname.endsWith('.svg')) {
    e.respondWith(caches.open('diagrams').then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      c.put(req, res.clone());
      return res;
    }));
  }
});
