// Service worker restrito ao escopo deste app. Não remove dados de outros PWAs.
const SHELL = "pg-shell-v11", DATA = "pg-offline-cfb1d4d52a", LEGACY = "pg-texts-v2";
const FILES = ["./","index.html","app.js","books.js","i18n.js","db.js","opfs-worker.js","align.js","zip.js","offline.js","offline-manifest.json","style.css","manifest.webmanifest","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","texts/index.json","texts/difficulty.json","texts/verse_times_auto.json","playlists/index.json"];
const root = new URL(self.registration.scope);
self.addEventListener("install", e => e.waitUntil((async () => {
  const c = await caches.open(SHELL);
  await c.addAll(FILES.map(f => new Request(f,{cache:"reload"})));
  await self.skipWaiting();
})()));
self.addEventListener("activate", e => e.waitUntil((async () => {
  // mantém os textos antigos para fallback; nunca toca em caches de áudio ou de outros apps.
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const q = e.request, u = new URL(q.url);
  if(q.method!=="GET" || u.origin!==root.origin || !u.pathname.startsWith(root.pathname) || q.headers.get("X-Offline-Download")) return;
  const path = u.pathname.slice(root.pathname.length);
  const data = /^(texts|playlists)\//.test(path);
  e.respondWith((async()=>{
    const shell = await caches.open(SHELL);
    if(q.mode==="navigate"){
      try { const r=await fetch(q,{cache:"no-cache"}); if(r.ok)return r; }catch{}
      return (await shell.match("index.html")) || Response.error();
    }
    if(data){
      const cache=await caches.open(DATA);
      if(q.cache!=="no-cache" && q.cache!=="reload"){const hit=await cache.match(q);if(hit)return hit;}
      try{const r=await fetch(q,{cache:"no-cache"});if(r.ok){try{await cache.put(q,r.clone());}catch{} return r;}}catch{}
      return (await cache.match(q)) || (await shell.match(q)) || (await (await caches.open(LEGACY)).match(q)) || (await (await caches.open("pg-shell-v9")).match(q)) || Response.error();
    }
    const hit=await shell.match(q);
    if(hit)return hit;
    try{return await fetch(q);}catch{return Response.error();}
  })());
});
