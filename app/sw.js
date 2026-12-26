// Powłoka aplikacji: najpierw sieć, pamięć podręczna tylko gdy brak połączenia.
// Zapytania do Dane Rolne (ceny, normy) nigdy nie trafiają do pamięci podręcznej.
const CACHE = 'obrok-shell-1';
const SHELL = ['./', 'index.html', 'style.css', 'app.mjs', 'core.mjs', 'art.mjs', 'icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.registration.navigationPreload?.enable()).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Otwarcie strony pobiera sama przeglądarka (preload): zapytanie z tego skryptu nie ma nagłówka „document",
  // więc licznik wejść nie widziałby osób, które wracają.
  e.respondWith(Promise.resolve(e.preloadResponse).then(p => p || fetch(e.request)).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
