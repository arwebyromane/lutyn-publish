/* ============================================================
   LUTYN — Service worker (PWA)
   - Rend le calendrier installable et utilisable hors connexion.
   - Stratégie « réseau d'abord » pour les fichiers du site : quand
     le téléphone est en ligne, il récupère toujours la dernière
     version (nouveaux jours, corrections) ; hors ligne, il se sert
     de la copie en cache.
   - Polices Google : « cache d'abord » (elles ne changent jamais).
   VERSION est remplacée automatiquement par scripts/build.sh
   (date et heure de la construction) : chaque publication crée un
   nouveau cache et supprime l'ancien. Ne pas la modifier à la main.
   ============================================================ */

const VERSION = 'lutyn-20261207224946';
const MAX_DAY = 25;

// Fichiers préchargés à l'installation (ceux qui n'existent pas encore sont ignorés)
const PRECACHE = [
  './', './index.html', './manifest.webmanifest',
  './css/index.css', './css/lutyn-shared.css',
  './js/index.js', './js/lutyn-shared.js',
  './images/icons/icon-192.png', './images/icons/icon-512.png',
  ...Array.from({ length: MAX_DAY }, (_, i) => './jour' + (i + 1) + '.html'),
  // Photos : Jours 3, 8, 11, 16 et une par jour de l'Acte III (17 à 25), en .PNG ou .jpg
  ...[3, 8, 11, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25].flatMap(d => ['PNG', 'jpg'].map(ext => './images/photo-jour' + d + '.' + ext))
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then(cache =>
      Promise.all(PRECACHE.map(url => cache.add(url).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);

  // Polices Google : cache d'abord
  if(url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'){
    event.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put(req, copy));
        return res;
      }))
    );
    return;
  }

  // Fichiers du site : réseau d'abord, cache en secours.
  // cache:'no-cache' oblige le navigateur à revalider auprès de GitHub Pages au lieu de
  // resservir une copie de son cache HTTP (jusqu'à 10 min) : une publication est visible aussitôt.
  if(url.origin === self.location.origin){
    event.respondWith(
      fetch(req, { cache: 'no-cache' }).then(res => {
        if(res.ok){
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() =>
        caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html'))
      )
    );
  }
});
