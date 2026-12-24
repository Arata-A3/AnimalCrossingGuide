// 電波のない所でも開けるようにする。ネットワーク優先で、つながらないときだけ保存分を返す。
// 印の同期（別のサイトの Worker との通信）は通さず、このサイトのファイルだけを扱う。
const CACHE = 'animalcrossingguide-v1';
const FILES = [
  './', 'index.html', 'months.html', 'zukan.html', 'hana.html', 'checklist.html',
  'style.css', 'version.json', 'manifest.webmanifest',
  'data.js', 'guide.js', 'lists.js', 'hana.js', 'search.js', 'marks.js', 'qrcode.js', 'update.js', 'version-history.js',
  'checklist-data.js', 'checklist.js', 'cook-data.js', 'diy-data.js',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => Promise.all(FILES.map((f) => fetch(new Request(f, { cache: 'no-cache' })).then((r) => { if (r.ok) return c.put(keyOf(new URL(f, self.location)), r); }).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('animalcrossingguide-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// ?v= の付いた URL も同じ1つの保存にまとめる（古い版の保存が増えないように）
function keyOf(url) {
  const u = new URL(url);
  const p = u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname;
  return u.origin + p;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const fresh = req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' });
  e.respondWith(fetch(fresh).then((res) => {
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(keyOf(req.url), copy)));
    }
    return res;
  }).catch(() => caches.match(keyOf(req.url)).then((r) => r || caches.match(req, { ignoreSearch: true })).then((r) => r || Response.error())));
});
