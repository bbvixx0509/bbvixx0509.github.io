// 인터넷이 없어도 앱이 열리게 파일을 폰에 담아 둔다. 새 버전이 있으면 항상 새것을 먼저 쓴다.
// 이 파일은 자동으로 만든다. 지도 그림(다른 사이트에서 받는 것)은 담지 않는다.
const V = 'rootlog-1228i';
const CORE = ['./', 'fonts/pretendard.css', 'fonts/gasoek.css', 'fonts/gasoek-core.woff2', 'lib/exifr.js', 'icons/icon.svg', 'manifest.webmanifest', 'js/app.js?v=1228i', 'js/backup.js?v=1228i', 'js/config.js?v=1228i', 'js/data.js?v=1228i', 'js/engine/analyze.js?v=1228i', 'js/engine/format.js?v=1228i', 'js/engine/geo.js?v=1228i', 'js/engine/photos.js?v=1228i', 'js/engine/pois.js?v=1228i', 'js/grow.js?v=1228i', 'js/kmap.js?v=1228i', 'js/links.js?v=1228i', 'js/mapsvg.js?v=1228i', 'js/metro.js?v=1228i', 'js/native.js?v=1228i', 'js/places.js?v=1228i', 'js/poster.js?v=1228i', 'js/samples.js?v=1228i', 'js/share.js?v=1228i', 'js/spots.js?v=1228i', 'js/trips.js?v=1228i', 'js/vmap.js?v=1228i'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('rootlog-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
const keep = (req, res) => { if (res.ok && res.status === 200) { const copy = res.clone(); caches.open(V).then((c) => c.put(req, copy)).catch(() => {}); } return res; };
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), base = new URL('./', self.location);
  if (e.request.method !== 'GET' || u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
  if (e.request.mode === 'navigate') {
    // 첫 화면은 인터넷이 되면 새것, 안 되면 담아 둔 것
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) keep(new Request('./'), r); return r; }).catch(() => caches.match('./')));
    return;
  }
  // 나머지는 버전 번호가 붙어 있거나 잘 안 바뀌니 담아 둔 것 먼저
  e.respondWith(caches.open(V).then((c) => c.match(e.request)).then((hit) => hit || fetch(e.request).then((r) => keep(e.request, r))));
});
