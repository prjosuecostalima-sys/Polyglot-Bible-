// Grava arquivos no espaço de arquivos do app (OPFS). Roda em segundo plano porque o
// Safari só permite gravar arquivos grandes com segurança dentro de um worker.
'use strict';
let queue = Promise.resolve();

async function dirOf(parts, create) {
  let d = await navigator.storage.getDirectory();
  for (const p of parts) d = await d.getDirectoryHandle(p, { create });
  return d;
}

async function write(path, data) {
  const parts = path.split("/"), name = parts.pop();
  const dir = await dirOf(parts, true);
  const fh = await dir.getFileHandle(name, { create: true });
  const buf = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : new TextEncoder().encode(String(data));
  const h = await fh.createSyncAccessHandle();
  try { h.truncate(0); let off = 0; while (off < buf.length) off += h.write(buf.subarray(off), { at: off }); h.flush(); }
  finally { h.close(); }
  return buf.length;
}

async function remove(path) {
  const parts = path.split("/"), name = parts.pop();
  try { const dir = await dirOf(parts, false); await dir.removeEntry(name, { recursive: true }); } catch (e) { if (e.name !== "NotFoundError") throw e; }
}

self.onmessage = e => {
  const { id, op, path, data, paths } = e.data;
  queue = queue.then(async () => {
    try {
      let r = null;
      if (op === "write") r = await write(path, data);
      else if (op === "writeMany") { for (const it of data) await write(it.path, it.data); r = data.length; }
      else if (op === "remove") await remove(path);
      else if (op === "removeMany") { for (const p of paths) await remove(p); }
      self.postMessage({ id, ok: true, r });
    } catch (err) { self.postMessage({ id, ok: false, err: (err && (err.name + ": " + err.message)) || String(err) }); }
  });
};
