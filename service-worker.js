const CACHE_NAME = 'report-pwa-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './service-worker.js',
  // Ícones
  './icons/icon-192.png',
  './icons/icon-512.png',
  // Libs remotas não podem ser “precacheadas” direto, mas ficam em runtime cache
];

// Precache básico
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// Limpa caches antigos
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map(k => (k !== CACHE_NAME ? caches.delete(k) : null)));
  })());
  self.clientsClaim();
});

// Estratégia: Network falling back to cache, com cache de runtime para a CDN do XLSX
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Cache para a CDN do xlsx em runtime
  const isXlsxCdn = url.hostname === 'cdn.jsdelivr.net';
  event.respondWith((async () => {
    try {
      const network = await fetch(event.request);
      // cacheia runtime alguns requests (xlsx)
      if (isXlsxCdn && network && network.ok) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(event.request, network.clone());
      }
      return network;
    } catch (e) {
      // fallback para cache offline
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      // fallback final para a raiz
      return cache.match('./');
    }
  })());
});
