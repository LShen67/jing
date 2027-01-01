// Keeps the last locked page on the phone, so the app opens without a connection.
// Only the encrypted page is stored: it still needs the password.
const CACHE = 'family-calendar-v1', FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'no-cache'})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  // Other apps share this web address, so only tidy up this app's own old copies.
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('family-calendar-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? self.registration.scope : url.origin + url.pathname;
  const fresh = fetch(key, {cache: 'no-cache'}).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  const saved = () => caches.open(CACHE).then(c => c.match(key));
  // The newest page wins. After four seconds without an answer, use the saved one.
  e.respondWith(Promise.race([
    fresh.then(res => res.ok ? res : saved().then(s => s || res)),
    new Promise(done => setTimeout(done, 4000)).then(saved).then(s => s || fresh),
  ]).catch(() => saved().then(s => s || Response.error())));
});
