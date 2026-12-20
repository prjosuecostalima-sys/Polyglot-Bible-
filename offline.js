// Download explícito e retomável do acervo público. Não altera IndexedDB/OPFS.
const PGOffline = (() => {
  let manifest, busy = false, stop = false, message = "";
  const el = id => document.getElementById(id);
  const update = () => {
    if (el("pgOfflineStatus")) el("pgOfflineStatus").textContent = message;
    if (el("pgOfflineDownload")) el("pgOfflineDownload").disabled = busy;
    if (el("pgOfflineStop")) el("pgOfflineStop").hidden = !busy;
  };
  async function info() {
    if (!manifest) {
      const r = await fetch("offline-manifest.json");
      if (!r.ok) throw Error("lista de arquivos indisponível");
      manifest = await r.json();
    }
    return manifest;
  }
  async function status() {
    if (busy) return;
    try {
      const m = await info(), c = await caches.open(m.cache), keys = new Set((await c.keys()).map(r => r.url));
      const ok = m.files.filter(p => keys.has(new URL(p, document.baseURI).href)).length;
      message = ok + " de " + m.files.length + " arquivos guardados (" + Math.ceil(m.bytes/1e6) + " MB no total). " +
        (ok === m.files.length ? "Conteúdo pronto para uso offline." : "Baixe ou retome com Wi-Fi.");
      if (!navigator.serviceWorker?.controller) message += " Após o download, reabra o aplicativo conectado para ativar o modo offline.";
    } catch(e) { message = "Não consegui verificar o conteúdo: " + e.message; }
    update();
  }
  async function download() {
    if (busy) return;
    if (!navigator.onLine) { message = "Conecte-se à internet para baixar."; update(); return; }
    busy = true; stop = false; message = "Preparando…"; update();
    try {
      if (navigator.storage?.persist) await navigator.storage.persist().catch(() => false);
      const m = await info(), c = await caches.open(m.cache);
      let done = 0, failed = 0;
      const pending = [...m.files];
      async function worker() {
        while (!stop && pending.length) {
          const p = pending.shift();
          try {
            if (!(await c.match(p))) {
              const r = await fetch(p, {cache:"reload", headers:{"X-Offline-Download":"1"}});
              if (!r.ok || !/json/i.test(r.headers.get("Content-Type") || "")) throw Error("HTTP " + r.status);
              await c.put(p,r);
            }
          } catch(e) { failed++; }
          done++; message = "Baixando: " + done + "/" + m.files.length + " · " + failed + " falha(s)."; update();
        }
      }
      await Promise.all([worker(),worker(),worker()]);
      busy = false; await status();
      if (failed) { message += " " + failed + " falha(s); toque novamente para retomar."; update(); }
    } catch(e) { busy = false; message = "Download interrompido: " + e.message; update(); }
  }
  return {bind() {
    if (el("pgOfflineDownload")) el("pgOfflineDownload").onclick = download;
    if (el("pgOfflineStop")) el("pgOfflineStop").onclick = () => { stop = true; message = "Parando…"; update(); };
    update(); status();
  }};
})();
