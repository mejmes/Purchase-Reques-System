/* =========================================================================
   Service worker: lets the installed app open without an internet
   connection. It only caches the app's own files and the libraries it
   loads; saved PRs stay in the browser's own storage and never pass
   through here.

   - App files (HTML, CSS, JS): network first, so an update is picked up as
     soon as you are online; the cached copy is used when offline.
   - Libraries and fonts from CDNs: cache first, since their URLs carry a
     fixed version number and never change.

   Bump CACHE when you want every installed copy to drop its old cache.
   ========================================================================= */
const CACHE = 'nrcp-pr-v1';
const APP_SHELL = [
  './',
  './NRCP_PR_System.html',
  './NRCP_PR_System_User_Manual.html',
  './style.css',
  './script.js',
  './ict-catalog.js',
  './manifest.webmanifest',
  './icons/icon-32.png',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if(url.origin === location.origin){
    // network first; keep a fresh copy for offline use
    event.respondWith(
      fetch(req).then(res => {
        if(res.ok){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() =>
        caches.match(req).then(hit => hit ||
          // a versioned file (style.css?v=...) not cached yet: fall back to any cached version
          caches.match(req, {ignoreSearch: true}).then(any => any ||
            (req.mode === 'navigate' ? caches.match('./NRCP_PR_System.html') : Response.error())))
      )
    );
    return;
  }

  // cross-origin libraries and fonts: cache first
  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if(res.ok || res.type === 'opaque'){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});
