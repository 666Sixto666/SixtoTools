/* Opent altijd, ook zonder internet. Eigen voorvoegsel: raakt de bewaring van de oude app niet. */
const P = 'klankbord-app-', C = P + 'de0bcccf2a', LETTER = 'klankbord-letters';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith(P) && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))
    return e.respondWith(caches.open(LETTER).then(c => c.match(r).then(h => h || fetch(r).then(x => { if (x.ok || x.type === 'opaque') c.put(r, x.clone()); return x; }))));
  if (u.origin !== location.origin || /\/(data|api)\//.test(u.pathname)) return;
  if (r.mode === 'navigate') return e.respondWith(new Promise(ok => {
    let klaar = false; const cache = () => { if (klaar) return; klaar = true; caches.match('./index.html').then(h => ok(h || new Response('Zonder internet', { status: 503 }))); };
    const t = setTimeout(cache, 3000);
    fetch(r).then(x => { if (x.ok) { const k = x.clone(); caches.open(C).then(c => c.put('./index.html', k)); } if (!klaar) { klaar = true; clearTimeout(t); ok(x); } }).catch(() => { clearTimeout(t); cache(); });
  }));
  e.respondWith(caches.match(r).then(h => h || fetch(r).catch(() => new Response('', { status: 503 }))));
});
