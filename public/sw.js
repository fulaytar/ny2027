// Сторінка — спершу з мережі, щоб оновлення приходили одразу; файли з хешем у назві — з пам'яті
const BOX = 'ny2027-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== BOX).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const keep = (res) => { if (res.ok) { const c = res.clone(); e.waitUntil(caches.open(BOX).then((b) => b.put(r.mode === 'navigate' ? '/' : r, c))); } return res; };
  if (r.mode === 'navigate') { if (u.pathname === '/') e.respondWith(fetch(r).then(keep).catch(() => caches.match('/'))); return; }
  if (u.pathname.startsWith('/assets/')) e.respondWith(caches.match(r).then((c) => c || fetch(r).then(keep)));
});
