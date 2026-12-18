// Armazenamento no iPhone (IndexedDB): áudios, textos importados e dados do usuário.
'use strict';

const IDB = (() => {
  let dbp = null;
  let NAME = "polyglot"; try { NAME = localStorage.getItem("pgdb") || "polyglot"; } catch (e) {}
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains("tracks")) db.createObjectStore("tracks", { keyPath: "id" });
        if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs");
        if (!db.objectStoreNames.contains("editions")) db.createObjectStore("editions", { keyPath: "id" });
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      };
      r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); dbp = null; }; db.onclose = () => { dbp = null; }; resolve(db); };
      r.onerror = () => { dbp = null; reject(r.error); };
      r.onblocked = () => { dbp = null; reject(new Error("armazenamento bloqueado — feche outras janelas do app")); };
      setTimeout(() => { dbp = null; reject(new Error("o armazenamento do iPhone não abriu (20 s)")); }, 20000);
    });
    return dbp;
  }
  // Tenta de novo uma vez, reabrindo a conexão (o iOS às vezes derruba a conexão do IndexedDB)
  async function run(fn, ms = 15000, retry = true) {
    const once = () => Promise.race([open().then(fn), new Promise((_, rej) => setTimeout(() => rej(new Error("o armazenamento do iPhone não respondeu em " + Math.round(ms / 1000) + " s")), ms))]);
    try { return await once(); } catch (e) { if (!retry) throw e; dbp = null; return await once(); }
  }
  const done = tx => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error("abortado")); });
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  return {
    get(store, key) { return run(db => req(db.transaction(store).objectStore(store).get(key))); },
    all(store) { return run(db => req(db.transaction(store).objectStore(store).getAll()), 60000); },
    put(store, value, key) { return run(db => { const tx = db.transaction(store, "readwrite"); tx.objectStore(store).put(value, key); return done(tx); }); },
    del(store, key) { return run(db => { const tx = db.transaction(store, "readwrite"); tx.objectStore(store).delete(key); return done(tx); }); },
    async test() { await IDB.put("kv", Date.now(), "_test"); return IDB.get("kv", "_test"); },
    // Grava vários áudios de uma vez: [{meta, blob}]
    putTracks(items) {
      return run(db => { const tx = db.transaction(["tracks", "blobs"], "readwrite");
        for (const it of items) { tx.objectStore("tracks").put(it.meta); tx.objectStore("blobs").put(it.blob, it.meta.id); }
        return done(tx); }, 180000, false);
    },
    deleteTracks(ids) {
      return run(db => { const tx = db.transaction(["tracks", "blobs"], "readwrite");
        for (const id of ids) { tx.objectStore("tracks").delete(id); tx.objectStore("blobs").delete(id); }
        return done(tx); }, 60000);
    },
    name() { return NAME; },
    // Troca para um banco novo (o antigo fica no iPhone, mas deixa de ser usado)
    switchToNew() { const n = "polyglot-" + Date.now().toString(36); try { localStorage.setItem("pgdb", n); } catch (e) {} NAME = n; dbp = null; return n; },
    // Testa se o IndexedDB inteiro responde (banco descartável)
    probe(ms = 8000) {
      return Promise.race([new Promise((res, rej) => { const r = indexedDB.open("pg-probe-" + Date.now(), 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => { const n = r.result.name; r.result.close(); indexedDB.deleteDatabase(n); res(true); }; r.onerror = () => rej(r.error); }),
        new Promise((_, rej) => setTimeout(() => rej(new Error("IndexedDB inteiro travado")), ms))]);
    },
    kvGet(key) { return IDB.get("kv", key); },
    kvSet(key, value) { return IDB.put("kv", value, key); },
    keys(store) { return run(db => req(db.transaction(store).objectStore(store).getAllKeys()), 20000, false); },
    kind: "idb"
  };
})();

// Armazenamento novo (web 5.0): arquivos do próprio app (OPFS), que no iPhone é mais estável
// que o IndexedDB. Mesma interface do antigo; o IndexedDB só é usado se o aparelho não tiver OPFS.
const FS = (() => {
  let NAME = "pg1"; try { NAME = localStorage.getItem("pgfs") || "pg1"; } catch (e) {}
  const enc = k => { let s = encodeURIComponent(String(k)).replace(/\*/g, "%2A"); if (s === "." || s === "..") s = "%2E" + s; return s.length > 180 ? s.slice(0, 150) + "~" + hash(s) : s; };
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const timeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("os arquivos do app não responderam em " + Math.round(ms / 1000) + " s (" + what + ")")), ms))]);

  // worker que grava
  let W = null, seq = 0; const pending = new Map();
  function worker() {
    if (W) return W;
    W = new Worker("opfs-worker.js");
    W.onmessage = e => { const p = pending.get(e.data.id); if (!p) return; pending.delete(e.data.id); e.data.ok ? p.res(e.data.r) : p.rej(new Error(e.data.err)); };
    W.onerror = e => { for (const p of pending.values()) p.rej(new Error("worker: " + (e.message || "erro"))); pending.clear(); W = null; };
    return W;
  }
  const call = (msg, ms = 60000) => timeout(new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); worker().postMessage({ ...msg, id }); }), ms, msg.op);
  const P = (...a) => NAME + "/" + a.join("/");

  // leitura (direto, sem worker)
  async function fileAt(path) {
    const parts = path.split("/"), name = parts.pop();
    try { let d = await navigator.storage.getDirectory(); for (const p of parts) d = await d.getDirectoryHandle(p); return await (await d.getFileHandle(name)).getFile(); }
    catch (e) { if (e.name === "NotFoundError" || e.name === "TypeError") return null; throw e; }
  }
  async function list(dirPath) {
    try { let d = await navigator.storage.getDirectory(); for (const p of dirPath.split("/")) d = await d.getDirectoryHandle(p); const out = []; for await (const [n, h] of d.entries()) if (h.kind === "file") out.push(n); return out; }
    catch (e) { if (e.name === "NotFoundError") return []; throw e; }
  }
  const readJSON = async path => { const f = await fileAt(path); if (!f) return undefined; try { return JSON.parse(await f.text()); } catch (e) { return undefined; } };

  // lista de áudios: um arquivo JSON, gravado alternando entre A e B (se um corromper, sobra o outro)
  let T = null, tSeq = 0, tSave = Promise.resolve();
  async function tracks() {
    if (T) return T;
    const [a, b] = await Promise.all([readJSON(P("tracks-a.json")), readJSON(P("tracks-b.json"))]);
    const best = [a, b].filter(x => x && Array.isArray(x.items)).sort((x, y) => y.seq - x.seq)[0];
    T = new Map((best ? best.items : []).map(t => [t.id, t])); tSeq = best ? best.seq : 0;
    return T;
  }
  function saveTracks() {
    tSave = tSave.catch(() => {}).then(() => { tSeq++; return call({ op: "write", path: P(tSeq % 2 ? "tracks-a.json" : "tracks-b.json"), data: JSON.stringify({ seq: tSeq, items: [...T.values()] }) }, 60000); });
    return tSave;
  }

  const kvPath = (k, bin) => P("kv", enc(k) + (bin ? ".bin" : ".json"));
  const api = {
    kind: "opfs",
    name() { return NAME; },
    async get(store, key) {
      return timeout((async () => {
        if (store === "tracks") return (await tracks()).get(key);
        if (store === "blobs") return (await fileAt(P("blobs", enc(key)))) || undefined;
        if (store === "editions") return readJSON(P("editions", enc(key) + ".json"));
        const j = await readJSON(kvPath(key)); if (j !== undefined) return j.v;
        return (await fileAt(kvPath(key, true))) || undefined;
      })(), 15000, "ler " + store);
    },
    async all(store) {
      return timeout((async () => {
        if (store === "tracks") return [...(await tracks()).values()];
        const dir = store === "editions" ? "editions" : store === "kv" ? "kv" : null; if (!dir) return [];
        const out = []; for (const n of await list(P(dir))) if (n.endsWith(".json")) { const j = await readJSON(P(dir, n)); if (j !== undefined) out.push(dir === "kv" ? j.v : j); }
        return out;
      })(), 60000, "ler tudo de " + store);
    },
    async put(store, value, key) {
      if (store === "tracks") { (await tracks()).set(value.id, value); return saveTracks(); }
      if (store === "blobs") return call({ op: "write", path: P("blobs", enc(key)), data: value }, 120000);
      if (store === "editions") return call({ op: "write", path: P("editions", enc(value.id) + ".json"), data: JSON.stringify(value) }, 120000);
      if (value instanceof Blob) { await call({ op: "remove", path: kvPath(key) }); return call({ op: "write", path: kvPath(key, true), data: value }, 120000); }
      return call({ op: "write", path: kvPath(key), data: JSON.stringify({ v: value }) });
    },
    async del(store, key) {
      if (store === "tracks") { (await tracks()).delete(key); return saveTracks(); }
      if (store === "blobs") return call({ op: "remove", path: P("blobs", enc(key)) });
      if (store === "editions") return call({ op: "remove", path: P("editions", enc(key) + ".json") });
      return call({ op: "removeMany", paths: [kvPath(key), kvPath(key, true)] });
    },
    async putTracks(items) {
      await call({ op: "writeMany", data: items.map(it => ({ path: P("blobs", enc(it.meta.id)), data: it.blob })) }, 180000);
      const m = await tracks(); for (const it of items) m.set(it.meta.id, it.meta);
      return saveTracks();
    },
    async deleteTracks(ids) {
      await call({ op: "removeMany", paths: ids.map(id => P("blobs", enc(id))) }, 120000);
      const m = await tracks(); for (const id of ids) m.delete(id);
      return saveTracks();
    },
    async test() { await api.put("kv", Date.now(), "_test"); return api.get("kv", "_test"); },
    async probe(ms = 8000) { const p = "pg-probe/" + Date.now(); await call({ op: "write", path: p, data: "ok" }, ms); const f = await fileAt(p); await call({ op: "remove", path: "pg-probe" }, ms); if (!f) throw new Error("arquivo de teste não apareceu"); return true; },
    switchToNew() { const n = "pg-" + Date.now().toString(36); try { localStorage.setItem("pgfs", n); } catch (e) {} NAME = n; T = null; return n; },
    kvGet(key) { return api.get("kv", key); },
    kvSet(key, value) { return api.put("kv", value, key); },

    // Traz do armazenamento antigo (IndexedDB) playlists, estrelas, ajustes, marcações, textos importados e fotos.
    // Os áudios não são copiados (são reimportados). Depois apaga o banco antigo para liberar espaço.
    async migrateFromIDB(log = () => {}) {
      const st = (await api.kvGet("_migrated")) || {};
      if (st.done) return null;
      st.tries = (st.tries || 0) + 1;
      if (st.tries > 6) { await api.kvSet("_migrated", { done: true, gaveUp: true }); return null; }
      await api.kvSet("_migrated", st);
      if (!self.indexedDB) { await api.kvSet("_migrated", { done: true }); return null; }
      const to = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("antigo travado")), ms))]);
      let kvKeys;
      try { kvKeys = await to(IDB.keys("kv"), 8000); } catch (e) { return { pending: true, error: e.message }; }
      const n = { kv: 0, playlists: 0, editions: 0, photos: 0 };
      for (const k of kvKeys) {
        if (k === "_test" || k === "_testblob") continue;
        const old = await to(IDB.get("kv", k), 15000); if (old === undefined) continue;
        const cur = await api.kvGet(k);
        if (k === "playlists" || k === "playlists_bak") {
          const mine = Array.isArray(cur) ? cur : [], ids = new Set(mine.map(p => p.id));
          const add = (Array.isArray(old) ? old : []).filter(p => p && !ids.has(p.id));
          if (add.length) { await api.kvSet(k, mine.concat(add)); if (k === "playlists") n.playlists += add.length; }
        } else if (k === "photos") { const s = new Set([...(cur || []), ...(old || [])]); await api.kvSet(k, [...s]); }
        else if (k === "marks" && cur && typeof cur === "object") { await api.kvSet(k, { ...old, ...cur }); }
        else if (k === "settings" && cur && typeof cur === "object") { await api.kvSet(k, { ...old, ...cur }); }
        else if (cur === undefined) { await api.kvSet(k, old); n.kv++; }
        log("Copiando dados antigos… " + n.kv);
      }
      try { for (const e of await to(IDB.all("editions"), 60000)) if (!(await api.get("editions", e.id))) { await api.put("editions", e); n.editions++; } } catch (e) {}
      try {
        const keys = (await to(IDB.keys("blobs"), 20000)).filter(k => String(k).startsWith("photo:"));
        for (const k of keys) { if (await api.get("blobs", k)) continue; const b = await to(IDB.get("blobs", k), 15000); if (b) { await api.put("blobs", b, k); n.photos++; } log("Copiando fotos… " + n.photos + "/" + keys.length); }
      } catch (e) {}
      await api.kvSet("_migrated", { done: true, at: Date.now(), n });
      // apaga os bancos antigos (com os áudios) para liberar o espaço
      try { const names = new Set(["polyglot", IDB.name()]); for (const nm of names) indexedDB.deleteDatabase(nm); } catch (e) {}
      return n;
    }
  };
  return api;
})();

const DB = (navigator.storage && navigator.storage.getDirectory && self.Worker) ? FS : IDB;
