const CACHE_NAME = 'moja-poeziya-v15-chernila';
const FONT_CACHE = 'moja-poeziya-fonts-v1';
const APP_ASSETS = [
  './', './index.html', './manifest.json',
  './splash-night.jpg', './shelf.jpg', './feather.png',
  './art-01.jpg', './art-02.jpg', './art-03.jpg', './art-04.jpg', './art-05.jpg', './art-06.jpg', './art-07.jpg', './art-08.jpg', './art-09.jpg', './art-10.jpg', './art-11.jpg', './art-12.jpg',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png'
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Отсутствующий файл не должен мешать установке нового воркера.
    await Promise.all(APP_ASSETS.map(async asset => {
      try {
        const response = await fetch(asset, { cache: 'reload' });
        if (response.ok) await cache.put(asset, response);
      } catch (_) { /* пропускаем временно недоступный файл */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keep = [CACHE_NAME, FONT_CACHE];
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => !keep.includes(key)).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Шрифты Google: из кэша сразу, обновление в фоне — красиво и офлайн.
  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(FONT_CACHE);
      const cached = await cache.match(request);
      const network = fetch(request).then(response => {
        if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
        return response;
      }).catch(() => cached);
      return cached || network;
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Свои файлы: сначала сеть (свежая версия), при офлайне — кэш.
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (err) {
      const cached = await caches.match(request, { ignoreSearch: true });
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const shell = await caches.match('./index.html');
        if (shell) return shell;
      }
      throw err;
    }
  })());
});
