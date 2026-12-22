// Offline support: app files are cached so it opens at the gym with no signal.
// Bump VERSION whenever you change app files so phones pick up the update.
const VERSION = 'gym-v23';
const SHELL = ['./', './index.html', './app.js', './extras.js', './chat.js', './coach.js', './motion.js', './data.js', './data-qxeen.js', './figures.js', './library.js', './config.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png', './maskable-512.png'];
const CDN = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))) // skip the HTTP cache so a new version never installs stale files
.then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('gym-v') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin, cdn = CDN.includes(url.hostname);
  if (!same && !cdn) return; // Supabase API & storage always go to the network
  // stale-while-revalidate: answer from cache instantly, refresh in the background
  e.respondWith(caches.open(VERSION).then(async c => {
    let hit = await c.match(req, { ignoreSearch: same }); if (hit && hit.type === 'opaque' && req.mode === 'cors') hit = null; // an old copy the integrity check can't read
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net; if (res) return res;
    if (req.mode === 'navigate') return c.match('./index.html');
    return new Response('', { status: 504 });
  }));
});
