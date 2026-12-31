/* SudokuPro – service worker: funciona sin conexión y se actualiza solo */
const VERSION = 'sudokupro-v11';
const ASSETS = ['./', 'index.html', 'css/style.css', 'js/generator.js', 'js/hints.js', 'js/sound.js', 'js/stats.js', 'js/app.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => {
  // 'reload' evita que el caché HTTP del navegador entregue archivos viejos al instalar
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(ASSETS.map((u) => fetch(new Request(u, { cache: 'reload' })).then((r) => r.ok && c.put(u, r))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const same = new URL(e.request.url).origin === location.origin;
  // red primero (revalidando siempre) con respaldo en caché para uso sin conexión
  e.respondWith(fetch(same ? e.request.url : e.request, same ? { cache: 'no-cache' } : undefined).then((r) => {
    if (r.ok && same) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request).then((m) => m || caches.match('index.html'))));
});
