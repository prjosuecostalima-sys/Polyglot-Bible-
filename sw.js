// Funciona sem internet: o app (HTML/JS/CSS) vem da rede quando possível, senão do cache;
// os textos bíblicos ficam no cache depois da primeira leitura.
const SHELL = "pg-shell-v7", TEXTS = "pg-texts-v2"; // v2: texto hebraico corrigido
const FILES = ["./", "index.html", "app.js", "books.js", "i18n.js", "db.js", "opfs-worker.js", "align.js", "zip.js", "style.css", "manifest.webmanifest",
  "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "texts/index.json", "texts/difficulty.json", "texts/verse_times_auto.json"];

self.addEventListener("install", e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== SHELL && k !== TEXTS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const isText = /\/texts\/[a-z]{3}_[a-z0-9]+\.json$/.test(url.pathname);
  if (isText) {
    e.respondWith(caches.open(TEXTS).then(async c => {
      const hit = await c.match(e.request); if (hit) return hit;
      const r = await fetch(e.request, { cache: "no-cache" }); if (r.ok) c.put(e.request, r.clone()); return r;
    }));
    return;
  }
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(SHELL).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
