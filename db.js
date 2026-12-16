// Armazenamento no iPhone (IndexedDB): áudios, textos importados e dados do usuário.
'use strict';

const DB = (() => {
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const r = indexedDB.open("polyglot", 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains("tracks")) db.createObjectStore("tracks", { keyPath: "id" });
        if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs");
        if (!db.objectStoreNames.contains("editions")) db.createObjectStore("editions", { keyPath: "id" });
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return dbp;
  }
  const done = tx => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error("abortado")); });
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  return {
    async get(store, key) { const db = await open(); return req(db.transaction(store).objectStore(store).get(key)); },
    async all(store) { const db = await open(); return req(db.transaction(store).objectStore(store).getAll()); },
    async put(store, value, key) { const db = await open(); const tx = db.transaction(store, "readwrite"); tx.objectStore(store).put(value, key); return done(tx); },
    async del(store, key) { const db = await open(); const tx = db.transaction(store, "readwrite"); tx.objectStore(store).delete(key); return done(tx); },
    // Grava vários áudios de uma vez: [{meta, blob}]
    async putTracks(items) {
      const db = await open(); const tx = db.transaction(["tracks", "blobs"], "readwrite");
      for (const it of items) { tx.objectStore("tracks").put(it.meta); tx.objectStore("blobs").put(it.blob, it.meta.id); }
      return done(tx);
    },
    async deleteTracks(ids) {
      const db = await open(); const tx = db.transaction(["tracks", "blobs"], "readwrite");
      for (const id of ids) { tx.objectStore("tracks").delete(id); tx.objectStore("blobs").delete(id); }
      return done(tx);
    },
    kvGet(key) { return DB.get("kv", key); },
    kvSet(key, value) { return DB.put("kv", value, key); }
  };
})();
