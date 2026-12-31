'use strict';
// Service worker: guarda el código de la app para que abra al instante y sin internet.
// Nunca toca tus datos (viven en IndexedDB del navegador).
// IMPORTANTE: al publicar cualquier cambio hay que subir VERSION aquí, APP_VERSION en app.js y los ?v= de index.html.
const VERSION = '3.0';
const CACHE = 'finanzas-v' + VERSION;
const SHELL = [
  './',
  'index.html',
  'app.css',
  'app.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png'
];

// La versión nueva se descarga completa o no se instala: nunca se mezclan archivos de dos versiones.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('finanzas-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => { if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage(VERSION); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE)
      .then((c) => c.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true }))
      .then((hit) => hit || fetch(req))
  );
});
