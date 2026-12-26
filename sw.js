// 電波のない所でも開けるようにする。版の付いたファイル（?v=）は保存分を先に使い、ページはネットワーク優先（遅いときと、つながらないときは保存分）。
// 印の同期（別のサイトの Worker との通信）は通さず、このサイトのファイルだけを扱う。
const CACHE = 'animalcrossingguide-v2';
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

// 保存して返す（同じファイルの古い版の保存は消す）
function store(e, key, res) {
  if (!res.ok || res.type !== 'basic') return;
  const copy = res.clone();
  const path = new URL(key).pathname;
  e.waitUntil(caches.open(CACHE).then((c) => c.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.url !== key && new URL(k.url).pathname === path).map((k) => c.delete(k))))
    .then(() => c.put(key, copy))));
}
const offline = (req) => caches.match(keyOf(req.url)).then((r) => r || caches.match(req, { ignoreSearch: true })).then((r) => r || Response.error());
const NAV_WAIT = 3000; // ページの読み込みがこれより遅ければ、保存分を先に出す

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // 版の付いたファイルは中身が変わらないので、保存分があればネットワークに問い合わせない（版が上がると URL が変わる）
  if (req.mode !== 'navigate' && url.searchParams.has('v')) {
    e.respondWith(caches.match(req.url).then((hit) => hit || fetch(new Request(req, { cache: 'no-cache' }))
      .then((res) => { store(e, req.url, res); return res; })
      .catch(() => offline(req))));
    return;
  }
  const fresh = req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' });
  const net = fetch(fresh).then((res) => { store(e, keyOf(req.url), res); return res; });
  if (req.mode !== 'navigate') { e.respondWith(net.catch(() => offline(req))); return; }
  // ページ: 回線が遅いときは保存分を出す（古ければ update.js が新しい版で開き直す）
  e.respondWith(new Promise((resolve) => {
    let done = false;
    const give = (r) => { if (!done && r) { done = true; resolve(r); } };
    const timer = setTimeout(() => caches.match(keyOf(req.url)).then(give), NAV_WAIT);
    net.then((r) => { clearTimeout(timer); give(r); }).catch(() => { clearTimeout(timer); offline(req).then(give); });
  }));
});
