// Armazenamento no iPhone (IndexedDB): áudios, textos importados e dados do usuário.
'use strict';

const DB = (() => {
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
    async test() { await DB.put("kv", Date.now(), "_test"); return DB.get("kv", "_test"); },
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
    kvGet(key) { return DB.get("kv", key); },
    kvSet(key, value) { return DB.put("kv", value, key); }
  };
})();
