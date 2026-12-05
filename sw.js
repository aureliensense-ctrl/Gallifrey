// Service worker de Gallifrey : le site reste utilisable sur le terrain sans réseau.
// - la page : réseau d'abord (pour recevoir les mises à jour), copie locale si le réseau ne répond pas ;
// - les bibliothèques du CDN et les polices (versions figées) : copie locale d'abord ;
// - les API publiques (Géorisques, ADEME, BAN, IGN) : jamais mises en cache, le site affiche déjà un message si elles ne répondent pas.
const CACHE = 'gallifrey-v1';
const PAGE = ['./', './index.html', './manifest.webmanifest', './icons/icone-192.png', './icons/icone-512.png', './icons/icone.svg'];
const LIBS = [
  'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js',
  'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
  'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
];
const FIXE = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/|fonts\.googleapis\.com\/|fonts\.gstatic\.com\/)/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(PAGE);
    // bibliothèques : chargées en mode no-cors comme par les balises <script>, une absence n'empêche pas l'installation
    await Promise.all(LIBS.map(u => fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)).catch(() => {})));
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (FIXE.test(r.url)) {
    e.respondWith(caches.match(r.url).then(hit => hit || fetch(r).then(res => {
      const copie = res.clone(); caches.open(CACHE).then(c => c.put(r.url, copie)); return res;
    })));
    return;
  }
  if (u.origin === location.origin) {
    e.respondWith(fetch(r).then(res => {
      if (res.ok) { const copie = res.clone(); caches.open(CACHE).then(c => c.put(r, copie)); }
      return res;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(hit => hit || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
  }
});
