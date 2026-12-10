/* Sixto Werkplaats — service worker
   Doel: de app opent altijd, ook zonder wifi in de werkplaats.
   Strategie: de pagina zelf eerst van het netwerk (max. 3 s, zodat een nieuwe
   versie meteen verschijnt), anders uit cache; de rest uit cache, op de
   achtergrond ververst.
   Bij een nieuwe versie: verhoog CACHE hieronder. Enkel oude caches van
   déze app worden gewist (zelfde voorvoegsel); andere Sixto-tools op
   hetzelfde domein blijven ongemoeid.
*/
const PREFIX = 'sixto-werkplaats-app-';
const CACHE = PREFIX + '10';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-180.png'
];
/* Lettertypes: enkel als ze er staan (een ontbrekend bestand mag de installatie niet breken). */
const OPTIONEEL = ['./fonts/Bitter.woff2', './fonts/IBMPlexSans.woff2', './fonts/Fraunces.woff2', './fonts/Inter.woff2'];

self.addEventListener('install', function(event){
  event.waitUntil(
    caches.open(CACHE).then(function(cache){
      return cache.addAll(ASSETS).then(function(){
        return Promise.all(OPTIONEEL.map(function(u){ return cache.add(u).catch(function(){}); }));
      });
    }).then(function(){
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function(event){
  event.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(key){
        return key.indexOf(PREFIX) === 0 && key !== CACHE;
      }).map(function(key){
        return caches.delete(key);
      }));
    }).then(function(){
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function(event){
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/data/') >= 0) return;   // postfoto's: altijd van het net, niet bewaren

  if (req.mode === 'navigate') {
    event.respondWith(new Promise(function(klaar){
      let gedaan = false;
      const uitCache = function(){
        if (gedaan) return; gedaan = true;
        caches.match('./index.html').then(function(hit){ klaar(hit || new Response('Offline', { status: 503 })); });
      };
      const wacht = setTimeout(uitCache, 3000);
      fetch(req).then(function(res){
        if (res && res.status === 200 && res.type === 'basic') {
          const kopie = res.clone();
          caches.open(CACHE).then(function(cache){ cache.put('./index.html', kopie); });
        }
        if (!gedaan) { gedaan = true; clearTimeout(wacht); klaar(res); }
      }).catch(function(){ clearTimeout(wacht); uitCache(); });
    }));
    return;
  }

  event.respondWith(
    caches.match(req).then(function(hit){
      if (hit) {
        /* Stil op de achtergrond verversen, zodat een nieuwe versie klaarstaat. */
        fetch(req).then(function(res){
          if (res && res.status === 200 && res.type === 'basic') {
            caches.open(CACHE).then(function(cache){ cache.put(req, res.clone()); });
          }
        }).catch(function(){});
        return hit;
      }

      return fetch(req).then(function(res){
        if (res && res.status === 200 && res.type === 'basic') {
          const kopie = res.clone();
          caches.open(CACHE).then(function(cache){ cache.put(req, kopie); });
        }
        return res;
      }).catch(function(){
        if (req.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return new Response('', { status: 503, statusText: 'Offline' });
      });
    })
  );
});
/* herbouw 7/12, 21 u */
