// PATRA service worker: works offline and receives files/text shared from other apps.
const C = 'patra-v7';
const CORE = ['./', './index.html', './view.html', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== 'patra-share').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method === 'POST' && u.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      const fd = await req.formData();
      const c = await caches.open('patra-share');
      const f = fd.get('file');
      const meta = {title: fd.get('title') || '', text: fd.get('text') || '', url: fd.get('url') || '', name: (f && f.name) || '', type: (f && f.type) || ''};
      await c.put('./shared-meta', new Response(JSON.stringify(meta)));
      if (f && f.size) await c.put('./shared-file', new Response(f)); else await c.delete('./shared-file');
      return Response.redirect('./?shared=1', 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    // newest page when online, saved copy when offline
    e.respondWith(fetch(req).then(r => { const cl = r.clone(); caches.open(C).then(c => c.put('./index.html', cl)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  const keep = u.origin === location.origin || u.hostname === 'cdnjs.cloudflare.com' || u.hostname.startsWith('fonts.g');
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (keep && r.ok) { const cl = r.clone(); caches.open(C).then(c => c.put(req, cl)); }
    return r;
  })));
});
