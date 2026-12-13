// 디데이 서비스 워커: 한 번 열면 인터넷 없이도 열리게 저장
const V = "dday-v20";
const CORE = ["./", "index.html", "lunar.js", "saju.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "fonts/dongle-bold.woff2", "fonts/gaegu-bold.woff2"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.mode === "navigate") {
    const isPage = /\/(index\.html)?$/.test(new URL(req.url).pathname);
    e.respondWith(fetch(req.url, {cache: "no-cache"}).then(r => { if (r.ok && isPage) { const cp = r.clone(); caches.open(V).then(c => c.put("index.html", cp)); } return r; }).catch(() => isPage ? caches.match("index.html") : caches.match(req).then(h => h || caches.match("index.html"))));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put(req, cp)); } return r; })));
});
