/* Service worker PO Dapur: aplikasi tetap terbuka walau sinyal lemah.
   Selalu coba ambil versi terbaru dari internet dulu, cadangan dari cache. */
const CACHE = 'po-dapur-v1';
const SHELL = ['/', '/platform.js', '/mobile.css', '/manifest.webmanifest', '/vendor/supabase.js', '/vendor/xlsx.full.min.js', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  const own = url.origin === self.location.origin;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if ((!own && !font) || url.pathname.startsWith('/api/')) return; // data & login selalu langsung ke server
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) c.put(req.mode === 'navigate' ? '/' : req, res.clone());
      return res;
    } catch (err) {
      const hit = await c.match(req.mode === 'navigate' ? '/' : req);
      if (hit) return hit;
      throw err;
    }
  })());
});
