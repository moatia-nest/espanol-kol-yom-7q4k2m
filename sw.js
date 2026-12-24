const CACHE = 'espanol-kol-yom-v30';
const SHELL = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return c.add(u).catch(function () {});
    }));
  }).then(function () {
    return fetch('./index.html');
  }).then(function (r) {
    return r.text();
  }).then(function (t) {
    warm(t);
  }).catch(function () {}));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function warm(html) {
  try {
    const m = html.match(/(?:src|href)="\.\/([^"]+)"/g) || [];
    m.forEach(function (s) {
      const u = './' + s.replace(/^.*="\.\//, '').replace(/"$/, '');
      fetch(u).then(function (r) {
        if (r && r.status === 200) caches.open(CACHE).then(function (c) { c.put(u, r); });
      }).catch(function () {});
    });
  } catch (x) {}
}

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) {
      const cp = r.clone();
      cp.text().then(function (t) { caches.open(CACHE).then(function (c) { c.put('./index.html', r.clone()); }); warm(t); }).catch(function () {});
      return r;
    }).catch(function () {
      return caches.match('./index.html').then(function (hit) { return hit || caches.match('./'); });
    }));
    return;
  }

  e.respondWith(caches.match(req).then(function (hit) {
    const net = fetch(req).then(function (r) {
      if (r && r.status === 200) { const cp = r.clone(); caches.open(CACHE).then(function (c) { c.put(req, cp); }); }
      return r;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
