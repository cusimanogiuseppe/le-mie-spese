// Service worker: app installabile e utilizzabile offline.
// Quando pubblichi una nuova versione, aumenta il numero qui sotto: l'app mostrerà "Nuova versione disponibile".
const VERSION = 'spese-v14';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
// Libreria Excel: salvata in cache alla prima apertura online, così l'esportazione funziona anche offline.
const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(async c => {
    await c.addAll(ASSETS);
    try { await c.add(new Request(XLSX_URL, { mode: 'no-cors' })); } catch (_) { /* offline: verrà salvata più tardi */ }
  }));
  // Nessun skipWaiting automatico: la nuova versione si attiva quando tocchi "Aggiorna".
});

self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    // Pagina: prima la rete (ultima versione), poi la copia salvata se sei offline.
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Altri file: prima la copia salvata, poi la rete (e la salva per la prossima volta).
  e.respondWith(caches.match(req, { ignoreVary: true }).then(hit => hit || fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});
