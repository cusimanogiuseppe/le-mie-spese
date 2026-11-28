// Service worker: app installabile e utilizzabile offline.
// La versione arriva da index.html (sw.js?v=APP_VERSION): c'è un solo numero da aggiornare a ogni rilascio.
const VERSION = 'spese-' + (new URL(self.location.href).searchParams.get('v') || 'dev');
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
// Libreria Excel (caricata solo quando esporti): salvata con CORS, così la copia in cache è verificabile e non "opaca".
const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(async c => {
    await c.addAll(ASSETS);
    try { const r = await fetch(XLSX_URL, { mode: 'cors' }); if (r.ok) await c.put(XLSX_URL, r); } catch (_) { /* offline: verrà salvata al primo export */ }
  }));
  // Nessun skipWaiting automatico: la nuova versione si attiva quando tocchi "Aggiorna".
});

self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('spese-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    // Pagina: prima la rete (ultima versione), poi la copia salvata se sei offline.
    // cache:'no-cache' = chiede sempre al sito se c'è una versione nuova (evita la cache di 10 minuti di GitHub Pages)
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); }
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Solo file dell'app e la libreria Excel: niente altro viene messo in cache.
  if (url.origin !== location.origin && req.url !== XLSX_URL) return;
  e.respondWith(caches.match(req, { ignoreSearch: url.origin === location.origin }).then(hit => hit || fetch(req).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});
