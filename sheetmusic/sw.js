// 我的譜本：離線快取
const CACHE = 'sheetmusic-v17';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== 'sheetmusic-fonts').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 同網站的檔案：有網路就拿最新版並存起來，沒網路就用存好的
self.addEventListener('fetch', e => {
  const req = e.request;
  const u = new URL(req.url);
  if (req.method === 'GET' && /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open('sheetmusic-fonts').then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') c.put(req, r.clone());
      return r;
    }));
    return;
  }
  if (req.method !== 'GET' || u.origin !== self.location.origin) return;
  const nav = req.mode === 'navigate';
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const cached = nav
      ? (await c.match('./index.html')) || (await c.match('./'))
      : await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r.ok) c.put(nav ? './index.html' : req, r.clone()); return r; });
    if (cached) { e.waitUntil(net.catch(() => {})); return cached; }
    try { return await net; }
    catch (_) { return new Response('<meta charset="utf-8"><p style="font:18px sans-serif;padding:24px">譜本還沒存到這台裝置。請先在有網路的地方打開一次。</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } }); }
  })());
});
