// Polyglot Bible Studio — versão web (PWA). Áudios guardados no próprio iPhone (IndexedDB).
'use strict';

const VERSION = "web 6.11";
const LANGS = [
  { id: "Greek", pt: "Grego" }, { id: "Hebrew", pt: "Hebraico", rtl: true }, { id: "Latin", pt: "Latim" },
  { id: "German", pt: "Alemão" }, { id: "French", pt: "Francês" }, { id: "Spanish", pt: "Espanhol" }, { id: "English", pt: "Inglês" }];
const LANG = Object.fromEntries(LANGS.map(l => [l.id, l]));
// Só grego e hebraico (áudio por versículo). As outras línguas têm só áudio por capítulo e a divisão em versos não é confiável.
const activeLangs = () => S.settings.allLangs ? LANGS : LANGS.filter(l => l.id === "Greek" || l.id === "Hebrew" || S.tracks.some(t => t.lang === l.id && t.source === "biblebrain"));
const BUILTIN = [
  { id: "grc_sblgnt", lang: "Greek", name: "SBL Greek New Testament", t: "nt" },
  { id: "heb_wlc", lang: "Hebrew", name: "Westminster Leningrad (com vogais)", t: "ot" },
  { id: "heb_nt", lang: "Hebrew", name: "NT hebraico (sem vogais)", t: "nt" },
  { id: "lat_vulgata", lang: "Latin", name: "Vulgata Clementina" },
  { id: "deu_luther1912", lang: "German", name: "Lutherbibel 1912" },
  { id: "fra_lsg", lang: "French", name: "Louis Segond 1910" },
  { id: "fra_crampon", lang: "French", name: "Bible Crampon 1923" },
  { id: "spa_pdt", lang: "Spanish", name: "Palabra de Dios para Todos" },
  { id: "spa_rv1909", lang: "Spanish", name: "Reina-Valera 1909" },
  { id: "eng_bsb", lang: "English", name: "Berean Standard Bible" }];
const BELIEFS = [["1 Escrituras Sagradas","2Tm 3:16-17"],["2 Trindade","Dt 6:4"],["3 Deus Pai","Jo 3:16"],["4 Deus Filho","Jo 1:1-3"],["5 Deus Espírito Santo","Jo 14:16-18"],["6 Criação","Gn 1:1"],["7 Natureza humana","Gn 1:26-28"],["8 O grande conflito","Ap 12:7-9"],["9 Vida, morte e ressurreição de Cristo","Is 53:4-6"],["10 A experiência da salvação","2Co 5:17-21"],["11 Crescimento em Cristo","Cl 2:15"],["12 A igreja","Mt 16:18"],["13 O remanescente e sua missão","Ap 14:6-12"],["14 Unidade no corpo de Cristo","Ef 4:4-6"],["15 Batismo","Rm 6:3-6"],["16 Ceia do Senhor","1Co 11:23-26"],["17 Dons e ministérios espirituais","Rm 12:4-8"],["18 O dom de profecia","Jl 2:28-29"],["19 A lei de Deus","Êx 20:1-17"],["20 O sábado","Gn 2:1-3"],["21 Mordomia","Ml 3:8-12"],["22 Conduta cristã","1Co 6:19-20"],["23 Casamento e família","Gn 2:18-25"],["24 Ministério de Cristo no santuário celestial","Hb 8:1-2"],["25 Segunda vinda de Cristo","Tt 2:13"],["26 Morte e ressurreição","1Ts 4:13-17"],["27 O milênio e o fim do pecado","Ap 20:1-6"],["28 A nova terra","Ap 21:1-5"]];

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const fmt = s => { s = Math.max(0, s || 0); return Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"); };
function toast(msg, ms = 2600) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, ms); }

// ---------- Estado ----------
const S = {
  tab: "study",
  settings: { lang: "Greek", order: "bible", repeats: 1, speed: 1, gap: 0, autoAdvance: true, showTr: true, textSize: 22, editions: {}, collections: {}, carText: true, book: "", mode: "chapter" },
  tracks: [], lib: {}, userEditions: [], index: {}, difficulty: {}, autoTimes: {},
  texts: {}, loadingTexts: {}, playlists: [], marks: {}, times: {},
  view: null,      // passagem aberta: {lang, book, chapter, start, end}
  filter: ""
};
const saveSettings = () => DB.kvSet("settings", S.settings);
// Salva as playlists e guarda uma cópia de segurança da maior coleção já vista (para recuperar se sumirem)
const savePlaylists = async () => {
  if (S.storageFailed) throw new Error("armazenamento indisponível nesta abertura");
  await DB.kvSet("playlists", S.playlists);
  try {
    const bak = (await DB.kvGet("playlists_bak")) || [];
    const ids = new Set(S.playlists.map(p => p.id)), merged = [...S.playlists, ...bak.filter(p => !ids.has(p.id) && !S.deletedPl?.has(p.id))];
    await DB.kvSet("playlists_bak", merged);
  } catch (e) {}
};
async function recoverPlaylists() {
  const bak = (await DB.kvGet("playlists_bak")) || [];
  const ids = new Set(S.playlists.map(p => p.id)), add = bak.filter(p => !ids.has(p.id));
  S.settings.hiddenBuiltin = []; saveSettings();
  S.playlists.push(...add); S.deletedPl = new Set();
  await DB.kvSet("playlists", S.playlists); await loadBuiltinPlaylists();
  toast(add.length ? `Recuperei ${add.length} playlists.` : "Não achei cópia salva neste aparelho. Importe o arquivo de novo (📥 Importar).", 5000); render();
}
const saveMarks = () => DB.kvSet("marks", S.marks);

// ---------- Textos ----------
function editionsFor(lang) {
  const user = S.userEditions.filter(e => e.lang === lang);
  return [...user, ...BUILTIN.filter(e => e.lang === lang)];
}
function editionFor(lang, book) {
  const nt = Books.isNT(book), key = lang + (nt ? ".nt" : ".ot");
  const fits = editionsFor(lang).filter(e => !e.t || (e.t === "nt") === nt);
  return fits.find(e => e.id === S.settings.editions[key]) || fits[0] || null;
}
function translationEdition(book) {
  const user = S.userEditions.find(e => e.lang === "English" && /niv/i.test(e.id + e.name));
  return user || editionFor("English", book);
}
async function loadEdition(id) {
  if (S.texts[id]) return S.texts[id];
  if (S.loadingTexts[id]) return S.loadingTexts[id];
  S.loadingTexts[id] = (async () => {
    let chapters = {};
    const u = S.userEditions.find(e => e.id === id);
    if (u) chapters = (await DB.get("editions", id))?.chapters || {};
    else { const r = await fetch("texts/" + id + ".json"); chapters = (await r.json()).chapters; }
    S.texts[id] = chapters;
    return chapters;
  })().finally(() => { delete S.loadingTexts[id]; });
  return S.loadingTexts[id];
}
function chapterMax(ed, key) {
  if (!ed) return 0;
  if (ed.index) return ed.index[key] || 0;
  return S.index[ed.id]?.chapters?.[key] || 0;
}
function versesOf(ed, key) {
  const ch = ed && S.texts[ed.id] && S.texts[ed.id][key];
  if (!ch) return null;
  return Object.keys(ch).filter(k => /^\d+$/.test(k)).map(Number).sort((a, b) => a - b).map(n => [n, ch[n]]);
}

// ---------- Biblioteca de áudios ----------
function trackRef(t) { return t.manual || t.ref; }
function collectionOf(t) { const p = (t.path || "").split("/"); return p.length > 1 ? p[0] : "Arquivos"; }
function buildLib() {
  const lib = {};
  for (const t of S.tracks) {
    const r = trackRef(t); if (!r) continue;
    const L = lib[t.lang] = lib[t.lang] || {};
    const key = r.book + "." + r.chapter;
    const g = L[key] = L[key] || { verses: {}, chapters: {} };
    if (r.verse) { if (!g.verses[r.verse]) g.verses[r.verse] = t; }
    else { const c = collectionOf(t); (g.chapters[c] = g.chapters[c] || []).push(t); }
  }
  for (const L of Object.values(lib)) for (const g of Object.values(L)) for (const arr of Object.values(g.chapters))
    arr.sort((a, b) => ((trackRef(a).part || "") + a.name).localeCompare((trackRef(b).part || "") + b.name));
  S.lib = lib;
}
function chapterAudio(lang, key) {
  const g = S.lib[lang] && S.lib[lang][key]; if (!g) return null;
  const vs = Object.keys(g.verses).map(Number).sort((a, b) => a - b);
  if (vs.length) return { kind: "verses", verses: vs.map(v => [v, g.verses[v]]) };
  const cols = Object.keys(g.chapters); if (!cols.length) return null;
  const pref = S.settings.collections[lang];
  const files = g.chapters[cols.includes(pref) ? pref : cols[0]];
  return { kind: "chapter", files };
}
function collectionsFor(lang) {
  const set = new Set(); for (const t of S.tracks) if (t.lang === lang && trackRef(t) && !trackRef(t).verse) set.add(collectionOf(t)); return [...set].sort();
}

// Lista de capítulos de um idioma (texto ou áudio), na ordem escolhida.
function chapterList(lang) {
  const keys = new Set();
  for (const e of editionsFor(lang)) {
    const idx = e.index || S.index[e.id]?.chapters || {};
    for (const k of Object.keys(idx)) keys.add(k);
  }
  for (const k of Object.keys(S.lib[lang] || {})) keys.add(k);
  let list = [...keys].map(k => { const [b, c] = k.split("."); return { key: k, book: b, chapter: +c }; })
    .filter(x => Books.info[x.book]);
  list.sort((a, b) => Books.rank(a.book) - Books.rank(b.book) || a.chapter - b.chapter);
  if (S.settings.order === "difficulty") {
    const d = S.difficulty[LANG[lang].pt] || [];
    const pos = Object.fromEntries(d.map((k, i) => [k, i]));
    list.sort((a, b) => (pos[a.key] ?? 1e6) - (pos[b.key] ?? 1e6) || Books.rank(a.book) - Books.rank(b.book) || a.chapter - b.chapter);
  }
  return list;
}
function difficultyRank(lang, key) { const d = S.difficulty[LANG[lang].pt]; if (!d) return null; const i = d.indexOf(key); return i < 0 ? null : i + 1; }

// ---------- Etiquetas ID3 (título gravado dentro do MP3) ----------
async function readId3(blob) {
  try {
    const head = new Uint8Array(await blob.slice(0, 65536).arrayBuffer());
    const out = {};
    const dec = (enc, b) => {
      if (enc === 0) return Array.from(b, c => String.fromCharCode(c)).join("");
      if (enc === 3) return new TextDecoder("utf-8").decode(b);
      if (enc === 1) return new TextDecoder(b[0] === 0xfe ? "utf-16be" : "utf-16le").decode(b.subarray(2));
      return new TextDecoder("utf-16be").decode(b);
    };
    if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) {
      const ver = head[3], size = (head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9];
      let p = 10; const end = Math.min(10 + size, head.length);
      while (p + 10 < end) {
        const id = String.fromCharCode(head[p], head[p + 1], head[p + 2], head[p + 3]);
        if (!/^[A-Z0-9]{4}$/.test(id)) break;
        const len = ver === 4 ? (head[p + 4] << 21) | (head[p + 5] << 14) | (head[p + 6] << 7) | head[p + 7] : (head[p + 4] << 24) | (head[p + 5] << 16) | (head[p + 6] << 8) | head[p + 7];
        if (len <= 0 || p + 10 + len > head.length) break;
        if (["TIT2", "TALB", "TRCK"].includes(id)) {
          const b = head.subarray(p + 11, p + 10 + len);
          out[{ TIT2: "title", TALB: "album", TRCK: "track" }[id]] = dec(head[p + 10], b).replace(/\u0000/g, "").trim();
        }
        p += 10 + len;
      }
    }
    if (!out.title && blob.size > 128) {
      const t = new Uint8Array(await blob.slice(blob.size - 128).arrayBuffer());
      if (t[0] === 0x54 && t[1] === 0x41 && t[2] === 0x47) {
        const str = (a, b) => Array.from(t.subarray(a, b), c => String.fromCharCode(c)).join("").replace(/\u0000/g, "").trim();
        out.title = str(3, 33); out.album = str(63, 93);
      }
    }
    return out;
  } catch (e) { return {}; }
}
// Para arquivos sem referência no nome: tenta o título gravado no MP3
async function refFromTags(t) {
  if (!t.tags) { const blob = await DB.get("blobs", t.id); t.tags = blob ? await readId3(blob) : {}; await DB.put("tracks", t); }
  const g = t.tags || {};
  for (const s of [g.title, (g.album || "") + " " + (g.title || "")]) { const r = s && (Ref.fromTitle(s.trim()) || Ref.parse(s.trim())); if (r) return r; }
  return null;
}

// ---------- Importação de áudios ----------
const AUDIO_RE = /\.(mp3|m4a|wav|aac|flac|mp4)$/i;
const skipName = n => { const base = n.split("/").pop(); return base.startsWith(".") || n.startsWith("__MACOSX/") || n.includes("/__MACOSX/"); };
// Junta arquivos soltos e o conteúdo de arquivos .zip numa lista de itens {name, path, size, blob()}
async function collectItems(fileList) {
  const items = [];
  const nz = fileList.filter(f => /\.zip$/i.test(f.name)).length; let iz = 0;
  for (const f of fileList) {
    if (/\.zip$/i.test(f.name)) {
      showProgress("Abrindo zip: " + f.name, iz++, nz);
      let entries;
      try { entries = await Zip.list(f); } catch (e) { toast("Não consegui abrir " + f.name + ": " + e.message, 5000); continue; }
      const zipBase = f.name.replace(/\.zip$/i, "");
      for (const en of entries) {
        if (en.name.endsWith("/") || skipName(en.name) || !AUDIO_RE.test(en.name)) continue;
        const inner = en.name.includes("/") ? en.name : zipBase + "/" + en.name;
        items.push({ name: en.name.split("/").pop(), path: inner, size: en.size, blob: () => Zip.read(f, en) });
      }
    } else if (AUDIO_RE.test(f.name) && !f.name.startsWith(".")) {
      items.push({ name: f.name, path: f.webkitRelativePath || f.name, size: f.size, type: f.type, blob: async () => new Blob([await f.arrayBuffer()], { type: f.type || "audio/mpeg" }) });
    }
  }
  return items;
}
async function importFiles(fileList, lang) {
  const items = await collectItems([...fileList]);
  if (!items.length) { hideProgress(); toast("Nenhum arquivo de áudio encontrado."); return; }
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
  const known = new Set(S.tracks.map(t => t.lang + "|" + t.name + "|" + t.size));
  let added = 0, skipped = 0, failed = 0, unknown = 0;
  let wake = null; try { wake = await navigator.wakeLock?.request("screen"); } catch (e) {}
  showProgress("Importando áudios…", 0, items.length);
  const batch = [];
  let stopped = null;
  const flush = async () => {
    if (!batch.length) return;
    try { await DB.putTracks(batch); }
    catch (e) { await new Promise(r => setTimeout(r, 1500)); try { await DB.putTracks(batch); } catch (e2) { stopped = e2; batch.length = 0; return; } }
    for (const b of batch) S.tracks.push(b.meta); batch.length = 0;
    await new Promise(r => setTimeout(r, 30)); // deixa o armazenamento respirar
  };
  const where = it => { const z = it.path.split("/")[0]; return z.length > 40 ? z.slice(0, 40) + "…" : z; };
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const k = lang + "|" + it.name + "|" + it.size;
    if (known.has(k)) { skipped++; continue; }
    known.add(k);
    let ref = Ref.fromPath(it.path), tags;
    try {
      let blob = await it.blob();
      if (!blob.type) blob = new Blob([blob], { type: /\.m4a$/i.test(it.name) ? "audio/mp4" : "audio/mpeg" });
      if (!ref) { tags = await readId3(blob); for (const s of [tags.title, (tags.album || "") + " " + (tags.title || "")]) { const r = s && (Ref.fromTitle(s.trim()) || Ref.parse(s.trim())); if (r) { ref = null; tags.ref = r; break; } } }
      if (!ref && !(tags && tags.ref)) unknown++;
      batch.push({ meta: { id: uid(), lang, name: it.name, path: it.path, size: it.size, ref, manual: tags && tags.ref ? tags.ref : null, tags: tags || null, added: Date.now() }, blob });
      added++;
    } catch (e) { failed++; }
    if (batch.length >= 15) await flush();
    if (stopped) break;
    if (i % 5 === 0) showProgress("Importando: " + where(it), i + 1, items.length);
  }
  if (!stopped) await flush();
  try { wake && wake.release(); } catch (e) {}
  hideProgress();
  buildLib();
  if (stopped) { toast(`⚠️ Parei: o armazenamento não respondeu (${stopped.message}). Já salvei ${S.tracks.filter(t => t.lang === lang).length} áudios de ${LANG[lang].pt}. Feche e abra o app e escolha os mesmos zips de novo: os que já entraram são pulados.`, 15000); render(); return; }
  toast(`Importados ${added}` + (skipped ? ` · já existiam ${skipped}` : "") + (failed ? ` · falhas ${failed}` : "") + (unknown ? ` · ${unknown} sem referência` : ""), 6000);
  render();
}
function showProgress(title, done, total) {
  const sh = $("#sheet"); sh.hidden = false;
  sh.innerHTML = `<div class="panel"><h2>${esc(title)}</h2><div class="bar"><div style="width:${total ? Math.round(100 * done / total) : 0}%"></div></div><div class="muted">${done} de ${total}. Deixe a tela aberta.</div></div>`;
}
function hideProgress() { $("#sheet").hidden = true; $("#sheet").innerHTML = ""; }


// ---------- Fotos dos capítulos (memorização) ----------
// Guardadas no mesmo armazenamento dos áudios (blobs, chave "photo:GEN.1"); a lista fica em kv "photos".
S.photos = new Set(); S.photoUrls = {};
const IMG_RE = /\.(jpe?g|png|heic|heif|webp|gif)$/i;
// Abreviações do projeto de fotos (padrão português das pastas "N. Livro XXimagens")
const PHOTO_ABBR = { gn:"GEN", ex:"EXO", lv:"LEV", nm:"NUM", nu:"NUM", dt:"DEU", js:"JOS", jz:"JDG", rt:"RUT", "1sm":"1SA", "2sm":"2SA", "1rs":"1KI", "2rs":"2KI", "1cr":"1CH", "2cr":"2CH",
  ed:"EZR", ne:"NEH", et:"EST", "jó":"JOB", job:"JOB", sl:"PSA", pv:"PRO", ec:"ECC", ct:"SNG", is:"ISA", jr:"JER", lm:"LAM", ez:"EZK", dn:"DAN", os:"HOS", jl:"JOL", am:"AMO", ob:"OBA",
  jn:"JON", mq:"MIC", na:"NAM", hc:"HAB", sf:"ZEP", ag:"HAG", zc:"ZEC", ml:"MAL", mt:"MAT", mc:"MRK", lc:"LUK", jo:"JHN", sjo:"JHN", at:"ACT", rm:"ROM", "1co":"1CO", "2co":"2CO",
  gl:"GAL", ef:"EPH", fp:"PHP", cl:"COL", "1ts":"1TH", "2ts":"2TH", "1tm":"1TI", "2tm":"2TI", tt:"TIT", fl:"PHM", fm:"PHM", hb:"HEB", tg:"JAS", "1pd":"1PE", "2pd":"2PE", "1pe":"1PE", "2pe":"2PE",
  "1jo":"1JN", "2jo":"2JN", "3jo":"3JN", jd:"JUD", ap:"REV" };
function photoRef(path) {
  const q = path.replace(IMG_RE, ""), parts = q.split("/"), name = parts[parts.length - 1].trim();
  const order = Object.keys((S.index.eng_bsb || {}).chapters || {}), books = [...new Set(order.map(k => k.split(".")[0]))];
  // 1) "Gn05", "1Sm03", "Jó01", "Jo08. 25", "Dt06 " — abreviação + capítulo
  const m = name.match(/^([1-3]?\s?[A-Za-zÀ-ÿ]{1,4})\s*[_.-]?\s*0*(\d{1,3})/);
  if (m) {
    let book = PHOTO_ABBR[m[1].replace(/\s/g, "").toLowerCase()];
    // a pasta "40 Mateus Mtimagens" manda, quando o caminho vem junto
    for (let i = parts.length - 2; i >= 0 && !book; i--) { const f = parts[i].match(/^(\d{1,2})\s*[.-]?\s/); if (f && +f[1] >= 1 && +f[1] <= 66) book = books[+f[1] - 1]; }
    if (!book) { const r = Ref.parse(name); if (r) book = r.book; }
    if (book) return book + "." + +m[2];
  }
  let r = Ref.parse(name) || Ref.fromPath(q + ".mp3");
  if (r && r.book && r.chapter) return r.book + "." + r.chapter;
  const n = name.match(/^0*(\d{1,4})$/);
  if (n) {
    for (let i = parts.length - 2; i >= 0; i--) { const f = parts[i].match(/^(\d{1,2})\s*[.-]?\s/); if (f && +f[1] >= 1 && +f[1] <= 66) return books[+f[1] - 1] + "." + +n[1]; const g = Ref.parse(parts[i]); if (g && g.book) return g.book + "." + +n[1]; }
    const k = +n[1]; if (k >= 1 && k <= order.length) return order[k - 1]; // número corrido 1–1189
  }
  return null;
}
async function shrinkImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("imagem ilegível")); i.src = url; });
    const max = 1400, s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(b => res(b || file), "image/jpeg", 0.85));
  } finally { URL.revokeObjectURL(url); }
}
async function importPhotos(fileList) {
  const items = [];
  for (const f of fileList) {
    if (/\.zip$/i.test(f.name)) {
      showProgress("Abrindo " + f.name, 0, 1);
      try { for (const en of await Zip.list(f)) if (!en.name.endsWith("/") && !skipName(en.name) && IMG_RE.test(en.name)) items.push({ path: en.name, file: async () => new File([await Zip.read(f, en)], en.name.split("/").pop()) }); }
      catch (e) { toast("Não consegui abrir " + f.name + ": " + e.message, 6000); }
    } else if (IMG_RE.test(f.name)) items.push({ path: f.webkitRelativePath || f.name, file: async () => f });
  }
  if (!items.length) { hideProgress(); toast("Nenhuma foto encontrada."); return; }
  let ok = 0, kept = 0; const bad = [];
  const edited = new Set((await DB.kvGet("photosEdited").catch(() => null)) || []);
  for (let i = 0; i < items.length; i++) {
    const key = photoRef(items[i].path);
    if (!key) { bad.push(items[i].path.split("/").pop()); continue; }
    try {
      const blob = await shrinkImage(await items[i].file());
      // foto pintada no app: a pintura fica; a nova vira só a "original" (para Restaurar)
      if (edited.has(key)) { await DB.put("blobs", blob, "photoOrig:" + key); kept++; continue; }
      await DB.put("blobs", blob, "photo:" + key);
      if (S.photoUrls[key]) { URL.revokeObjectURL(S.photoUrls[key]); delete S.photoUrls[key]; }
      S.photos.add(key); ok++;
    } catch (e) { bad.push(items[i].path.split("/").pop() + " (" + e.message + ")"); }
    if (i % 3 === 0) showProgress("Importando fotos…", i + 1, items.length);
  }
  try { await DB.kvSet("photos", [...S.photos]); } catch (e) {}
  hideProgress(); render();
  toast(`🖼 ${ok} fotos importadas` + (kept ? ` · ${kept} pintadas no app foram mantidas` : "") + (bad.length ? ` · ${bad.length} sem capítulo reconhecido (ex.: ${bad.slice(0, 3).join(", ")})` : ""), 9000);
}
async function photoUrl(key) {
  if (!S.photos.has(key)) return null;
  if (S.photoUrls[key]) return S.photoUrls[key];
  const b = await DB.get("blobs", "photo:" + key); if (!b) return null;
  return S.photoUrls[key] = URL.createObjectURL(b);
}
// As fotos seguem a numeração das Bíblias em português (igual à inglesa). O texto hebraico tem
// outra divisão em alguns lugares (Joel 3:1 hebraico = Joel 2:28; Malaquias 3:19 = 4:1; Números 17:1 = 16:36…),
// então a foto vem do capítulo português do versículo que está tocando.
function photoChapter() {
  const v = S.view; if (!v) return 1;
  if (isReading(v.lang, v.book)) {
    const ed = editionFor(v.lang, v.book);
    if (v.lang === "Greek" && v.book === "PSA") return lxxPsalmPT(v.chapter);
    const al = ed && PAIRS[ed.id] ? align2For(ed.id, v.book) : null, rows = al && al[v.chapter];
    const r1 = rows && (rows[1] || rows[Object.keys(rows)[0]]);
    return r1 && r1[2] ? r1[2][0] : v.chapter;
  }
  if (v.lang !== "Hebrew" || Books.isNT(v.book)) return v.chapter;
  const al = alignFor(v.book), rows = al && al[v.chapter]; if (!rows) return v.chapter;
  const verse = (P.verse && rows[P.verse]) ? P.verse : 1, row = rows[verse];
  return row && row[2] ? row[2][0] : v.chapter;
}
// ---------- Pincel preto nas fotos dos capítulos ----------
async function editPhoto(key) {
  const b = await DB.get("blobs", "photo:" + key); if (!b) return;
  const hasOrig = !!(await DB.get("blobs", "photoOrig:" + key).catch(() => null));
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(b); });
  const W = img.naturalWidth, H = img.naturalHeight;
  const ov = document.createElement("div"); ov.className = "pheditor";
  ov.innerHTML = `<div class="phbar"><button id="phCancel">Cancelar</button><span class="grow"></span><button id="phUndo">↩︎</button><button class="primary" id="phSave">Salvar</button></div>
    <div class="phwrap"><canvas id="phCanvas" width="${W}" height="${H}"></canvas></div>
    <div class="phbar"><span class="muted small">Pincel:</span><button data-w="0.012">fino</button><button data-w="0.03" class="on">médio</button><button data-w="0.07">grosso</button><span class="grow"></span>${hasOrig ? `<button id="phRestore" style="color:var(--red)">Restaurar original</button>` : ""}</div>`;
  document.body.appendChild(ov); document.body.style.overflow = "hidden";
  const cv = ov.querySelector("#phCanvas"), ctx = cv.getContext("2d");
  let width = 0.03, strokes = [], cur = null;
  const redraw = () => { ctx.drawImage(img, 0, 0, W, H); ctx.strokeStyle = "#000"; ctx.fillStyle = "#000"; ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const s of strokes) { ctx.lineWidth = s.w; ctx.beginPath(); ctx.moveTo(s.p[0][0], s.p[0][1]); for (const [x, y] of s.p) ctx.lineTo(x, y); if (s.p.length === 1) ctx.lineTo(s.p[0][0] + 0.1, s.p[0][1]); ctx.stroke(); } };
  redraw();
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  cv.addEventListener("pointerdown", e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); cur = { w: width * Math.max(W, H), p: [pt(e)] }; strokes.push(cur); redraw(); });
  cv.addEventListener("pointermove", e => { if (!cur) return; e.preventDefault(); cur.p.push(pt(e)); const n = cur.p.length; ctx.lineWidth = cur.w; ctx.beginPath(); ctx.moveTo(...cur.p[n - 2]); ctx.lineTo(...cur.p[n - 1]); ctx.stroke(); });
  const up = () => { cur = null; }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  ov.querySelectorAll("[data-w]").forEach(bt => bt.onclick = () => { width = +bt.dataset.w; ov.querySelectorAll("[data-w]").forEach(x => x.classList.toggle("on", x === bt)); });
  const close = () => { ov.remove(); document.body.style.overflow = ""; URL.revokeObjectURL(img.src); };
  const refresh = () => { if (S.photoUrls[key]) { URL.revokeObjectURL(S.photoUrls[key]); delete S.photoUrls[key]; } const box = $("#chPhoto"); if (box) box.dataset.key = ""; showChapterPhoto(); };
  ov.querySelector("#phCancel").onclick = () => { if (!strokes.length || confirm("Sair sem salvar a pintura?")) close(); };
  ov.querySelector("#phUndo").onclick = () => { strokes.pop(); redraw(); };
  ov.querySelector("#phSave").onclick = async () => {
    if (!strokes.length) { close(); return; }
    const out = await new Promise(r => cv.toBlob(r, "image/jpeg", 0.9));
    if (!hasOrig) await DB.put("blobs", b, "photoOrig:" + key);
    await DB.put("blobs", out, "photo:" + key);
    const ed = new Set((await DB.kvGet("photosEdited").catch(() => null)) || []); ed.add(key); await DB.kvSet("photosEdited", [...ed]);
    close(); refresh(); toast("Foto salva com a pintura.");
  };
  const rs = ov.querySelector("#phRestore");
  if (rs) rs.onclick = async () => {
    if (!confirm("Voltar à foto original, sem nenhuma pintura?")) return;
    const o = await DB.get("blobs", "photoOrig:" + key); if (o) await DB.put("blobs", o, "photo:" + key);
    await DB.del("blobs", "photoOrig:" + key);
    const ed = new Set((await DB.kvGet("photosEdited").catch(() => null)) || []); ed.delete(key); await DB.kvSet("photosEdited", [...ed]);
    close(); refresh(); toast("Foto original restaurada.");
  };
}
// Salmos da LXX → numeração das Bíblias em português
function lxxPsalmPT(c) { return c <= 8 || c >= 148 ? c : c === 9 ? 9 : c <= 112 ? c + 1 : c === 113 ? 114 : c <= 115 ? 116 : c <= 145 ? c + 1 : 147; }
async function showChapterPhoto() {
  const box = $("#chPhoto"); if (!box || !S.view) return;
  const key = S.view.book + "." + photoChapter();
  if (box.dataset.key === key && (box.querySelector("img") || box.dataset.busy)) return;
  box.dataset.key = key; box.dataset.busy = "1";
  const url = await photoUrl(key).catch(() => null);
  delete box.dataset.busy; if (box.dataset.key !== key) return;
  if ($("#chPhoto") !== box) return;
  box.innerHTML = url ? `<img src="${url}" alt="Foto de ${esc(key)}"><button class="phedit" onclick="editPhoto('${key}')" aria-label="Pintar a foto">✏️</button>` : `<div class="nophoto">🖼 Sem foto para ${esc(Books.name(S.view.book))} ${key.split(".")[1]}<br><span class="small">Importe as fotos em Ajustes → Fotos dos capítulos</span></div>`;
}


// ---------- Bible Brain (Faith Comes By Hearing): áudio por capítulo + tempo exato de cada versículo ----------
const BB = "https://4.dbt.io/api";
const BB_LANGS = [["Latin", "lat"], ["German", "deu"], ["French", "fra"], ["Spanish", "spa"], ["English", "eng"], ["Greek", "grc"], ["Hebrew", "heb"]];
async function bbGet(path, params = {}) {
  const key = S.settings.bbKey; if (!key) throw new Error("falta a chave do Bible Brain");
  const q = new URLSearchParams({ v: "4", key, ...params });
  const r = await fetch(`${BB}/${path}${path.includes("?") ? "&" : "?"}${q}`);
  if (!r.ok) throw new Error(`Bible Brain respondeu ${r.status}`);
  return r.json();
}
async function bbSearch() {
  const out = $("#bbOut"); out.innerHTML = "Procurando…";
  try {
    // filesets que têm tempo por versículo
    const ts = await bbGet("timestamps"); const tsIds = new Set(JSON.stringify(ts).match(/[A-Z0-9_-]{6,}/g) || []);
    let html = "";
    for (const [lang, code] of BB_LANGS) {
      let page = 1, rows = [];
      while (page < 6) {
        const d = await bbGet("bibles", { language_code: code, media: "audio", limit: "100", page: String(page) });
        rows.push(...(d.data || [])); if (!d.meta || !d.meta.pagination || page >= (d.meta.pagination.total_pages || 1)) break; page++;
      }
      const items = [];
      for (const b of rows) for (const fs of Object.values(b.filesets || {}).flat()) {
        if (!/^audio/.test(fs.type || "")) continue;
        const timed = tsIds.has(fs.id);
        items.push({ lang, bible: b.name || b.vname || b.abbr, abbr: b.abbr, id: fs.id, type: fs.type, size: fs.size, timed });
      }
      items.sort((x, y) => y.timed - x.timed);
      html += `<h3 style="margin:12px 0 4px">${esc(LANG[lang].pt)}</h3>` + (items.length ? items.map(i => `<div class="row small" style="gap:6px;margin:3px 0"><span class="grow">${i.timed ? "⏱ " : "· "}${esc(i.bible)} <span class="muted">${esc(i.id)} · ${esc(i.size || "")}${i.type.includes("drama") ? " · dramatizado" : ""}</span></span>${i.timed ? `<button data-bb='${esc(JSON.stringify(i))}'>Baixar</button>` : `<span class="muted">sem tempos</span>`}</div>`).join("") : `<div class="muted small">nada em áudio</div>`);
    }
    out.innerHTML = html + `<p class="muted small">⏱ = tem o tempo exato de início de cada versículo.</p>`;
    out.querySelectorAll("[data-bb]").forEach(b => b.onclick = () => bbDownloadAsk(JSON.parse(b.dataset.bb)));
  } catch (e) { out.innerHTML = `<span style="color:var(--orange)">❌ ${esc(e.message)}</span>`; }
}
async function bbDownloadAsk(fs) {
  const books = await bbGet(`bibles/filesets/${fs.id}/books`, { fileset_type: fs.type }).catch(() => null);
  let list = (books && books.data || []).map(b => ({ book: b.book_id, chapters: b.chapters || [] }));
  if (!list.length) { toast("Não consegui a lista de livros deste áudio.", 6000); return; }
  const ans = prompt(`${fs.bible} (${fs.id}): ${list.length} livros.\nQuais baixar? Escreva "todos" ou abreviações separadas por vírgula (ex.: GEN, EXO, MAT).`, "MAT");
  if (!ans) return;
  if (ans.trim().toLowerCase() !== "todos") { const want = new Set(ans.toUpperCase().split(/[,\s]+/).filter(Boolean)); list = list.filter(b => want.has(b.book)); }
  bbDownload(fs, list);
}
async function bbDownload(fs, list) {
  const total = list.reduce((s, b) => s + b.chapters.length, 0); let done = 0, ok = 0; const errs = [];
  let wake = null; try { wake = await navigator.wakeLock?.request("screen"); } catch (e) {}
  const known = new Set(S.tracks.map(t => t.path));
  for (const b of list) for (const ch of b.chapters) {
    showProgress(`Bible Brain: ${Books.name(b.book)} ${ch}`, done++, total);
    const path = `Bible Brain ${fs.id}/${b.book} ${ch}.mp3`;
    if (known.has(path)) continue;
    try {
      const f = await bbGet(`bibles/filesets/${fs.id}/${b.book}/${ch}`, { type: fs.type });
      const url = f.data && f.data[0] && f.data[0].path; if (!url) throw new Error("sem arquivo");
      const r = await fetch(url); if (!r.ok) throw new Error("download " + r.status);
      const blob = new Blob([await r.blob()], { type: "audio/mpeg" });
      const t = await bbGet(`timestamps/${fs.id}/${b.book}/${ch}`);
      const times = {}; for (const x of t.data || []) { const v = +(x.verse_start || x.verse || 0); if (v && times[v] == null) times[v] = +x.timestamp; }
      if (!Object.keys(times).length) throw new Error("sem tempos");
      const meta = { id: uid(), lang: fs.lang, name: `${b.book} ${ch}.mp3`, path, size: blob.size, ref: { book: b.book, chapter: +ch }, manual: { book: b.book, chapter: +ch }, added: Date.now(), source: "biblebrain" };
      await DB.putTracks([{ meta, blob }]);
      await DB.kvSet("times:" + meta.id, { times, free: times, anchored: true, exact: true, at: Date.now(), ed: "biblebrain" });
      S.tracks.push(meta); ok++;
    } catch (e) { errs.push(`${b.book} ${ch}: ${e.message}`); if (errs.length >= 3 && ok === 0) break; }
    if (errs.length >= 3 && ok === 0) break;
  }
  try { wake && wake.release(); } catch (e) {}
  hideProgress(); buildLib(); render();
  toast(`Bible Brain: ${ok} capítulos baixados com o tempo de cada versículo` + (errs.length ? ` · ${errs.length} falhas (ex.: ${errs[0]})` : ""), 12000);
}


// ---------- Cores: cada palavra do original e a sua tradução inglesa (BSB) na mesma cor ----------
const RAINBOW_DARK = ["#ff6b6b", "#ffa94d", "#ffe066", "#69db7c", "#4dabf7", "#9775fa", "#f783ac"];
const RAINBOW_LIGHT = ["#d62828", "#e06c00", "#a88400", "#2b8a3e", "#1864ab", "#5f3dc4", "#c2255c"];
let RAINBOW = document.documentElement.dataset.theme === "light" ? RAINBOW_LIGHT : RAINBOW_DARK;
if (document.documentElement.dataset.theme === "light") { const b = document.getElementById("themeBtn"); if (b) b.textContent = "🌙"; const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = "#f6f4ef"; }
function toggleTheme() {
  const light = document.documentElement.dataset.theme !== "light";
  if (light) document.documentElement.dataset.theme = "light"; else delete document.documentElement.dataset.theme;
  try { localStorage.setItem("pgTheme", light ? "light" : "dark"); } catch (e) {}
  RAINBOW = light ? RAINBOW_LIGHT : RAINBOW_DARK;
  const b = document.getElementById("themeBtn"); if (b) b.textContent = light ? "🌙" : "☀️";
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = light ? "#f6f4ef" : "#0f1115";
  render();
}
S.align = {};
function alignFor(book) {
  if (S.align[book] !== undefined) return S.align[book] instanceof Promise ? null : S.align[book];
  S.align[book] = fetch(`texts/align/${book}.json`).then(r => r.ok ? r.json() : null).catch(() => null)
    .then(d => { S.align[book] = d; if (d && S.tab === "study") render(); });
  return null;
}
// ---------- Só as palavras mais raras coloridas ----------
// Frequência de cada forma no livro inteiro da edição; em cada verso pintamos as 3 palavras mais raras
// (e a tradução delas). Modo "todas" pinta tudo, como antes.
S.freq = {};
const normW = w => w.normalize("NFD").replace(/[\u0591-\u05C7]/g, "").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").replace(/ς/g, "σ");
function freqOf(edId) {
  if (S.freq[edId]) return S.freq[edId];
  const T = S.texts[edId]; if (!T) return null;
  const f = new Map();
  for (const ch of Object.values(T)) for (const t of Object.values(ch)) for (const w of String(t).split(/[\s־]+/)) { const n = normW(w); if (n) f.set(n, (f.get(n) || 0) + 1); }
  return S.freq[edId] = f;
}
const RARE_N = 3, RARE_COLORS_DARK = ["#ff6b6b", "#4dabf7", "#69db7c"], RARE_COLORS_LIGHT = ["#d62828", "#1864ab", "#2b8a3e"];
// devolve Map grupo → cor, só para os grupos das palavras mais raras do verso
// Grego do NT e hebraico: lista pronta das 3 palavras mais raras por LEMA (sem nomes próprios)
S.rareIdx = {};
function rareList(edId) {
  if (S.rareIdx[edId] !== undefined) return S.rareIdx[edId] instanceof Promise ? null : S.rareIdx[edId];
  if (!["heb_wlc", "grc_sblgnt"].includes(edId)) return S.rareIdx[edId] = false;
  S.rareIdx[edId] = fetch(`texts/rare/${edId}.json`).then(r => r.ok ? r.json() : false).catch(() => false).then(d => { S.rareIdx[edId] = d; if (d && S.tab === "study") render(); });
  return null;
}
function rareGroups(edId, toks, sg, key, n) {
  const rl = rareList(edId), lst = rl && key && rl[key] && rl[key][n];
  let pick;
  if (lst) pick = [...new Set(lst.map(i => sg[i]).filter(Boolean))].slice(0, RARE_N);
  else {
    const f = freqOf(edId); if (!f) return null;
    const best = new Map(), de = edId.startsWith("deu");
    toks.forEach((t, i) => { const g = sg[i]; const w = normW(t); if (!g || w.length < 3) return;
      if (!de && i > 0 && /^\p{Lu}/u.test(t.replace(/^[^\p{L}]+/u, ""))) return;   // nomes próprios (no alemão todo substantivo é maiúsculo)
      const c = f.get(w) || 1; if (!best.has(g) || c < best.get(g).c) best.set(g, { c, len: w.length }); });
    pick = [...best.entries()].sort((x, y) => x[1].c - y[1].c || y[1].len - x[1].len).slice(0, RARE_N).map(([g]) => g);
  }
  const cols = RAINBOW === RAINBOW_LIGHT ? RARE_COLORS_LIGHT : RARE_COLORS_DARK;
  return new Map(pick.sort((x, y) => x - y).map((g, k) => [g, cols[k]]));
}
const colorMode = () => S.settings.colors === false ? "none" : S.settings.colorMode || "all";

// Uma cor diferente para cada palavra do verso (até 44 no verso mais longo), sem repetir.
// Até 7 palavras: o arco-íris de sempre. Acima disso: tons espalhados pelo círculo de cores
// (palavras vizinhas ficam com tons bem distantes), alternando claro/escuro quando são muitas.
const PAL_CACHE = {};
function versePalette(n) {
  const light = RAINBOW === RAINBOW_LIGHT, k = (light ? "L" : "D") + n;
  if (PAL_CACHE[k]) return PAL_CACHE[k];
  let out;
  if (n <= RAINBOW.length) out = RAINBOW.slice(0, Math.max(n, 1));
  else {
    const levels = n > 26 ? 3 : n > 14 ? 2 : 1;
    const Ls = light ? [34, 46, 26] : [70, 58, 82], Sat = light ? 85 : 90;
    out = [];
    for (let i = 0; i < n; i++) {
      const hue = Math.round((i * 137.508) % 360), L = Ls[i % levels];
      // amarelos/verdes-claros ficam ilegíveis no fundo branco: escurece um pouco
      const adj = light ? (hue > 35 && hue < 200 ? L - 12 : L) : (hue > 205 && hue < 285 ? Math.min(L + 12, 76) : L);
      out.push(`hsl(${hue} ${Sat}% ${adj}%)`);
    }
  }
  return PAL_CACHE[k] = out;
}
function colorPair(ed, book, ch, n, src, tr, form, enWords) {
  if (S.settings.colors === false || !ed || !["heb_wlc", "grc_sblgnt"].includes(ed.id)) return null;
  const al = alignFor(book), row = al && al[ch] && al[ch][n]; if (!row) return null;
  const [sg, eg, eref] = row, heb = ed.id === "heb_wlc";
  if (eref) { const te = translationEdition(book), vv = te && versesOf(te, book + "." + eref[0]); const f = vv && vv.find(x => x[0] === eref[1]); if (f) tr = f[1]; }
  let col;
  if (colorMode() === "rare") {
    const toks = src.split(heb ? /[\s־]+/ : /\s+/).filter(Boolean), rg = rareGroups(ed.id, heb ? (src.match(/[^\s־]+־?/g) || []) : toks, sg, book + "." + ch, n) || new Map();
    col = g => rg.has(g) ? ` style="color:${rg.get(g)};font-weight:600"` : "";
  } else { const pal = versePalette(Math.max(0, ...sg, ...eg)); col = g => g ? ` style="color:${pal[g - 1]}"` : ""; }
  const fN = form ? form.replace(/[\u0591-\u05AF\u05BD\u05C0\u05C3]/g, "") : null;
  let i = 0, studyG = 0;
  const sHtml = src.replace(heb ? /[^\s־]+־?|\s+/g : /\S+|\s+/g, tok => {
    if (/^\s+$/.test(tok)) return tok;
    const g = sg[i++] || 0, study = fN && tok.replace(/[^\p{L}\p{M}]/gu, "") === fN.replace(/[^\p{L}\p{M}]/gu, "");
    if (study && g && !studyG) studyG = g;
    return vocabSpan(tok, i - 1, col(g), study ? " study" : "");
  });
  let j = 0; const want = enWords ? enWords.map(w => w.toLowerCase()) : null; let wi = 0;
  const tHtml = tr ? esc(tr).replace(/[\p{L}\p{N}’'][\p{L}\p{N}’'-]*/gu, w => {
    const g = eg[j++] || 0; let study = false;
    if (studyG) study = g === studyG;
    else if (want && wi < want.length && w.toLowerCase() === want[wi]) { study = true; wi++; }
    return `<span class="w${study ? " study" : ""}"${col(g)}>${w}</span>`;
  }) : "";
  return [sHtml, tHtml];
}

// ---------- Tempos dos versículos (áudio por capítulo) ----------
// Ajuste aprendido com as marcações do usuário, por idioma: mediana de (marca − tempo achado pelo app)
S.calib = {};
async function computeCalib(lang) {
  const diffs = [];
  for (const [id, mk] of Object.entries(S.marks)) {
    const t = S.tracks.find(x => x.id === id); if (!t || t.lang !== lang) continue;
    const saved = await DB.kvGet("times:" + id); const free = saved && (saved.free || (!saved.anchored && saved.times)); if (!free) continue;
    for (const [v, m] of Object.entries(mk)) if (free[v] != null && +v > 1) diffs.push(m - free[v]);
  }
  diffs.sort((a, b) => a - b);
  const shift = diffs.length >= 3 ? Math.max(-3, Math.min(3, diffs[Math.floor(diffs.length / 2)])) : 0;
  S.calib[lang] = { shift: Math.round(shift * 100) / 100, n: diffs.length };
  return S.calib[lang];
}
async function timesFor(track) {
  if (S.times[track.id]) return S.times[track.id];
  const saved = await DB.kvGet("times:" + track.id);
  if (!saved) return null;
  const mk = S.marks[track.id] || {};
  let t = { ...saved.times };
  if (!Object.keys(mk).length && !saved.exact) {            // capítulo sem marcações: aplica o ajuste aprendido nos outros
    const c = S.calib[track.lang] || await computeCalib(track.lang);
    if (c.shift) for (const v in t) t[v] = Math.max(0, Math.round((t[v] + c.shift) * 100) / 100);
  }
  S.times[track.id] = { ...t, ...mk };
  return S.times[track.id];
}
async function syncTrack(track, quiet) {
  const r = trackRef(track); const key = r.book + "." + r.chapter;
  const ed = editionFor(track.lang, r.book);
  if (!ed) { if (!quiet) toast("Sem texto deste idioma para sincronizar."); return null; }
  await loadEdition(ed.id);
  let vv = versesOf(ed, key);
  if (!vv || !vv.length) { if (!quiet) toast("Texto do capítulo não encontrado."); return null; }
  if (r.from) vv = vv.filter(v => v[0] >= r.from && (!r.to || v[0] <= r.to));
  const blob = await DB.get("blobs", track.id);
  const mk = S.marks[track.id] || {};
  const res = await Align.run(blob, vv, mk);
  await DB.kvSet("times:" + track.id, { times: res.times, free: res.free, anchored: Object.keys(mk).length > 0, at: Date.now(), ed: ed.id });
  delete S.times[track.id];
  return timesFor(track);
}
async function syncAll(lang) {
  const todo = [];
  for (const [key, g] of Object.entries(S.lib[lang] || {})) {
    const a = chapterAudio(lang, key);
    if (a && a.kind === "chapter" && a.files.length === 1 && !(await DB.kvGet("times:" + a.files[0].id))) todo.push(a.files[0]);
  }
  if (!todo.length) { toast("Todos os capítulos já estão sincronizados."); return; }
  let wake = null; try { wake = await navigator.wakeLock?.request("screen"); } catch (e) {}
  let done = 0, fail = 0; S.syncCancel = false;
  for (const t of todo) {
    if (S.syncCancel) break;
    showProgress(`Sincronizando ${LANG[lang].pt}… (pode parar e continuar depois)`, done, todo.length);
    $("#sheet .panel").insertAdjacentHTML("beforeend", `<button class="danger" style="margin-top:12px" onclick="S.syncCancel=true">Parar</button>`);
    try { if (!(await syncTrack(t, true))) fail++; } catch (e) { fail++; }
    done++;
  }
  try { wake && wake.release(); } catch (e) {}
  hideProgress();
  toast(`Sincronizados ${done - fail} de ${todo.length}` + (fail ? ` (${fail} sem texto)` : ""), 5000);
}

// ---------- Player ----------
const audio = new Audio();
audio.preload = "auto";
const P = {
  passage: null,    // {lang, book, chapter, start, end, whole}
  kind: null,       // "verses" | "chapter" | null
  items: [],        // verses: [[v, track]]; chapter: [track]
  idx: 0, verse: 1, times: null, repeatCount: 0, playing: false, gapTimer: null, url: null,
  playlist: null,   // {id, index}
  loadedTrack: null
};
function curRef() { return P.passage ? Books.abbr(P.passage.book) + " " + P.passage.chapter + ":" + P.verse : "—"; }

async function openPassage(lang, book, chapter, start = null, end = null, opts = {}) {
  stopVocab();
  stopGap();
  const key = book + "." + chapter;
  const a = chapterAudio(lang, key);
  const ed = editionFor(lang, book);
  if (ed) loadEdition(ed.id).then(() => render());
  const tr = translationEdition(book); if (tr && lang !== "English") loadEdition(tr.id).then(() => render());
  const whole = start == null;
  P.passage = { lang, book, chapter, start: start ?? 1, end: whole ? null : (end ?? start), whole, from: opts.from || null };
  P.playlist = opts.playlist || null;
  P.repeatCount = 0;
  S.view = { lang, book, chapter };
  S.settings.lang = lang; saveSettings();
  if (!a) { P.kind = null; P.items = []; P.verse = opts.from || P.passage.start; pause(); render(); if (opts.autoplay) skipOrWarn(opts, "Sem áudio para " + Ref.short({ book, chapter, verse: start, end }) + " em " + LANG[lang].pt); return; }
  P.kind = a.kind; S.skipped = 0;
  if (a.kind === "verses") {
    let vs = a.verses;
    const first = opts.from || P.passage.start;
    if (!whole) vs = vs.filter(([v]) => v >= P.passage.start && v <= P.passage.end);
    P.items = vs; P.idx = Math.max(0, vs.findIndex(([v]) => v >= first));
    if (!vs.length) { P.kind = null; render(); skipOrWarn(opts, "Sem áudio para " + Ref.short({ book, chapter, verse: P.passage.start, end: P.passage.end })); return; }
    P.verse = vs[P.idx][0];
  } else {
    P.items = a.files; P.idx = 0; P.verse = opts.from || P.passage.start; P.times = null;
  }
  render();
  if (opts.autoplay !== false) await startItem(true);
}

// Numa playlist, um item sem áudio não para tudo: avisa e passa para o próximo.
function skipOrWarn(opts, msg) {
  if (opts && opts.playlist) {
    toast(msg + " — pulando.", 2500);
    S.skipped = (S.skipped || 0) + 1;
    if (S.skipped > 25) { S.skipped = 0; toast("Muitos itens seguidos sem áudio. Importe os áudios deste idioma.", 5000); return; }
    setTimeout(() => plStep(1), 1200);
  } else toast(msg + ".", 3500);
}
async function loadTrack(track) {
  if (P.loadedTrack === track.id) return;
  const blob = await DB.get("blobs", track.id);
  if (!blob) { toast("Áudio não encontrado no aparelho."); return; }
  if (P.url) URL.revokeObjectURL(P.url);
  P.url = URL.createObjectURL(blob);
  audio.src = P.url; P.loadedTrack = track.id;
  audio.playbackRate = selectedSpeed("speed"); audio.defaultPlaybackRate = selectedSpeed("speed");
}
async function startItem(fromSelection) {
  stopGap();
  if (P.kind === "verses") {
    const [v, t] = P.items[P.idx]; P.verse = v;
    await loadTrack(t); audio.currentTime = 0;
  } else if (P.kind === "chapter") {
    const t = P.items[P.idx];
    await loadTrack(t);
    P.times = P.items.length === 1 ? await timesFor(t) : null;
    const needVerse = !P.passage.whole || (P.passage.from && P.passage.from > 1) || P.verse > 1;
    if (P.items.length === 1 && !P.times && needVerse) {
      toast("Sincronizando este capítulo…", 8000);
      try { P.times = await syncTrack(t); } catch (e) { toast("Não foi possível sincronizar: " + e.message); }
    }
    let at = 0;
    if (fromSelection && P.times && P.idx === 0) { const s = P.times[P.verse]; if (s != null) at = Math.max(0, s - 0.15); }
    await waitMeta(); audio.currentTime = at;
  } else return;
  audio.playbackRate = selectedSpeed("speed");
  try { await audio.play(); } catch (e) { toast("Toque em ▶︎ para tocar."); }
  updateMedia();
}
function waitMeta() { return audio.readyState >= 1 ? Promise.resolve() : new Promise(r => { audio.addEventListener("loadedmetadata", r, { once: true }); setTimeout(r, 3000); }); }
function stopGap() { if (P.gapTimer) { clearTimeout(P.gapTimer); P.gapTimer = null; } }
function play() { stopVocab(); if (!P.kind) return; if (!P.loadedTrack) return startItem(true); audio.play().catch(() => {}); }
function pause() { stopGap(); audio.pause(); }
function toggle() { if (P.gapTimer) { pause(); return; } if (audio.paused) play(); else pause(); }

// Fim de um versículo/arquivo ou do trecho
function endTimeForPassage() {
  if (P.kind !== "chapter" || P.passage.whole || !P.times) return null;
  const nxt = P.times[P.passage.end + 1];
  return nxt != null ? nxt - 0.1 : null;
}
function onTick() {
  if (P.kind === "chapter" && P.times) {
    const t = audio.currentTime; let best = null, bt = -1;
    for (const [k, v] of Object.entries(P.times)) if (v <= t + 0.05 && v > bt) { bt = v; best = +k; }
    if (best != null && best !== P.verse) { P.verse = best; onVerseChange(); }
    const end = endTimeForPassage();
    if (end != null && t >= end && !audio.paused) passFinished();
  }
  updateProgress();
}
function nextAfterGap(fn) {
  const g = S.settings.gap; if (g > 0) { audio.pause(); P.gapTimer = setTimeout(() => { P.gapTimer = null; fn(); }, g * 1000); renderControls(); } else fn();
}
audio.addEventListener("ended", () => {
  if (P.kind === "verses") {
    if (P.idx < P.items.length - 1) nextAfterGap(() => { P.idx++; startItem(); onVerseChange(); });
    else passFinished();
  } else if (P.kind === "chapter") {
    if (P.idx < P.items.length - 1) { P.idx++; startItem(); } else passFinished();
  }
});
audio.addEventListener("timeupdate", onTick);
audio.addEventListener("play", () => { P.playing = true; renderControls(); updateMedia(); });
audio.addEventListener("pause", () => { P.playing = false; renderControls(); });

function passFinished() {
  const reps = S.settings.repeats;
  P.repeatCount++;
  if (reps === 0 || P.repeatCount < reps) {
    nextAfterGap(() => {
      if (P.kind === "verses") { P.idx = 0; P.verse = P.items[0][0]; }
      else { P.idx = 0; P.verse = P.passage.start; }
      startItem(true); onVerseChange();
    });
    return;
  }
  P.repeatCount = 0;
  if (P.playlist) { nextAfterGap(() => plStep(1)); return; }
  if (!S.settings.autoAdvance) { pause(); renderControls(); return; }
  if (P.passage.whole) nextAfterGap(() => stepChapter(1));
  else if (P.passage.end === P.passage.start) nextAfterGap(() => stepVerse(1)); // modo versículo: passa ao próximo
  else { pause(); renderControls(); }
}
function versesAvailable() {
  const p = P.passage; if (!p) return [];
  const key = p.book + "." + p.chapter;
  const a = chapterAudio(p.lang, key);
  if (a && a.kind === "verses") return a.verses.map(v => v[0]);
  const ed = editionFor(p.lang, p.book); const n = chapterMax(ed, key) || (ed && versesOf(ed, key)?.length) || 0;
  return Array.from({ length: n }, (_, i) => i + 1);
}
function stepVerse(d) {
  if (!P.passage) return;
  if (P.passage.whole) {
    if (P.kind === "verses") {
      const i = P.idx + d;
      if (i < 0) { P.idx = 0; } else if (i >= P.items.length) { stepChapter(1); return; } else P.idx = i;
      startItem(); onVerseChange(); return;
    }
    if (P.kind === "chapter" && P.times) {
      const v = P.verse + d, s = P.times[v];
      if (s != null) { audio.currentTime = Math.max(0, s - 0.15); P.verse = v; onVerseChange(); if (audio.paused) play(); }
      else if (d > 0) stepChapter(1);
      return;
    }
    if (P.kind === "chapter") { audio.currentTime = Math.max(0, audio.currentTime + d * 10); return; }
  }
  const avail = versesAvailable();
  if (P.passage.end !== P.passage.start) { // trecho: anda um bloco do mesmo tamanho
    const len = P.passage.end - P.passage.start + 1, max = avail.length ? avail[avail.length - 1] : P.passage.end;
    let a = d > 0 ? P.passage.end + 1 : Math.max(1, P.passage.start - len);
    if (a > max) { const n = neighborChapter(1); if (n) openPassage(P.passage.lang, n.book, n.chapter, 1, Math.min(len, 999), { autoplay: true }); return; }
    openPassage(P.passage.lang, P.passage.book, P.passage.chapter, a, Math.min(max, a + len - 1), { autoplay: true }); return;
  }
  const cur = P.passage.start;
  const nv = avail.find(v => d > 0 ? v > cur : false) ?? (d < 0 ? [...avail].reverse().find(v => v < cur) : null);
  if (nv == null) { if (d > 0) { const n = neighborChapter(1); if (n) openPassage(P.passage.lang, n.book, n.chapter, 1, 1, { autoplay: true }); } return; }
  openPassage(P.passage.lang, P.passage.book, P.passage.chapter, nv, nv, { autoplay: true, playlist: null });
}
function neighborChapter(d) {
  const p = P.passage || S.view; if (!p) return null;
  const list = chapterList(p.lang).filter(x => chapterAudio(p.lang, x.key));
  const i = list.findIndex(x => x.book === p.book && x.chapter === p.chapter);
  return i < 0 ? list[0] : list[i + d] || null;
}
function stepChapter(d) {
  const n = neighborChapter(d);
  if (!n) { pause(); toast("Fim da lista."); return; }
  openPassage((P.passage || S.view).lang, n.book, n.chapter, null, null, { autoplay: true });
}
function seekTo(sec) { if (P.kind) { audio.currentTime = sec; } }
function seekBy(d) { if (P.kind) audio.currentTime = Math.max(0, Math.min((audio.duration || 0) - 0.2, audio.currentTime + d)); }
// volta ao início do versículo que está tocando
function restartVerse() {
  if (!P.kind) return;
  const s = P.kind === "chapter" && P.times ? P.times[P.verse] : null;
  audio.currentTime = s != null ? Math.max(0, s - 0.1) : 0;
  if (audio.paused) toggle();
}

function onVerseChange() {
  document.querySelectorAll(".v.on").forEach(e => e.classList.remove("on"));
  const el = document.getElementById("v" + P.verse);
  if (el) { el.classList.add("on"); const r = el.getBoundingClientRect(); if (S.tab === "study" && !isReadingView() && r.top < innerHeight && r.bottom > 0 && (r.top < 80 || r.bottom > innerHeight - 90)) el.scrollIntoView({ block: "center", behavior: "smooth" }); }
  updateNow(); renderMini(); renderCar(); updateMedia();
}
function updateMedia() {
  if (!("mediaSession" in navigator) || !P.passage) return;
  const title = curRef();
  if (updateMedia.last === title) return; updateMedia.last = title;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist: LANG[P.passage.lang].pt + " · Polyglot", album: Ref.label({ book: P.passage.book, chapter: P.passage.chapter }), artwork: [{ src: "icons/icon-512.png", sizes: "512x512", type: "image/png" }] });
  } catch (e) {}
}
if ("mediaSession" in navigator) {
  const ms = navigator.mediaSession, set = (a, f) => { try { ms.setActionHandler(a, f); } catch (e) {} };
  set("play", () => play()); set("pause", () => pause());
  set("nexttrack", () => stepVerse(1)); set("previoustrack", () => stepVerse(-1));
  set("seekforward", null); set("seekbackward", null);
}

// Marcação manual do início de um versículo (áudio por capítulo).
// O versículo marcado é sempre "o seguinte ao último já marcado antes deste ponto", sem depender dos tempos automáticos.
function nextMarkVerse() {
  if (P.kind !== "chapter" || P.items.length !== 1) return null;
  const mk = S.marks[P.items[0].id] || {}, now = audio.currentTime + 0.05;
  let last = 0; for (const [v, t] of Object.entries(mk)) if (t <= now && +v > last) last = +v;
  return last + 1;
}
function markNext() {
  if (P.kind !== "chapter" || P.items.length !== 1) return;
  const t = P.items[0], v = nextMarkVerse();
  S.marks[t.id] = S.marks[t.id] || {}; S.marks[t.id][v] = Math.round(audio.currentTime * 100) / 100; saveMarks();
  S.lastMark = { id: t.id, v };
  P.times = { ...(P.times || {}), [v]: S.marks[t.id][v] }; S.times[t.id] = P.times;
  delete S.calib[t.lang];
  P.verse = v; onVerseChange(); updateMarkBtn(); toast(`v. ${v} marcado em ${fmt(audio.currentTime)}`, 1500);
}
async function undoMark() {
  const m = S.lastMark; if (!m || !S.marks[m.id]) { toast("Nada para desfazer."); return; }
  delete S.marks[m.id][m.v]; saveMarks(); delete S.times[m.id]; S.lastMark = null;
  if (P.items[0] && P.items[0].id === m.id) P.times = await timesFor(P.items[0]);
  updateMarkBtn(); toast(`Marca do v. ${m.v} desfeita.`, 1500);
}
function updateMarkBtn() { const b = $("#markBtn"); const v = nextMarkVerse(); if (b && v) b.textContent = `⏱ Marcar início do v. ${v}`; }
async function adjustRest() {
  const t = P.items && P.items[0]; if (P.kind !== "chapter" || !t) return;
  const n = Object.keys(S.marks[t.id] || {}).length;
  toast(n ? `Recalculando o resto do capítulo a partir das suas ${n} marcas…` : "Sincronizando…", 8000);
  P.times = await syncTrack(t); toast("Pronto."); render();
}

// ---------- Playlists ----------
// Aleatório: uma ordem embaralhada por playlist, refeita a cada início
function plOrder(pl, fresh) {
  if (!S.settings.shuffle) return null;
  if (fresh || !S.shuf || S.shuf.id !== pl.id || S.shuf.order.length !== pl.items.length) {
    const o = pl.items.map((_, i) => i); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    S.shuf = { id: pl.id, order: o };
  }
  return S.shuf.order;
}
function plStart(id) { const pl = S.playlists.find(p => p.id === id); if (!pl) return; const o = plOrder(pl, true); playPlaylistItem(id, o ? o[0] : 0); }
function plStep(d) {
  if (!P.playlist) return; const pl = S.playlists.find(p => p.id === P.playlist.id); if (!pl) return;
  const o = plOrder(pl); if (!o) return playPlaylistItem(pl.id, Math.max(0, P.playlist.index + d));
  let pos = o.indexOf(P.playlist.index) + d;
  if (pos >= o.length) { if (pl.loop) { const n = plOrder(pl, true); return playPlaylistItem(pl.id, n[0]); } pause(); P.playlist = null; toast("Fim da playlist."); return; }
  playPlaylistItem(pl.id, o[Math.max(0, pos)]);
}
function toggleShuffle() { S.settings.shuffle = !S.settings.shuffle; S.shuf = null; saveSettings(); toast(S.settings.shuffle ? "🔀 Aleatório ligado" : "Ordem normal"); render(); }
function playPlaylistItem(id, index) {
  const pl = S.playlists.find(p => p.id === id); if (!pl) return;
  if (index >= pl.items.length) { if (pl.loop && pl.items.length) index = 0; else { pause(); P.playlist = null; toast("Fim da playlist."); return; } }
  const it = pl.items[index];
  openPassage(it.lang, it.book, it.chapter, it.start ?? null, it.end ?? it.start ?? null, { autoplay: true, playlist: { id, index } });
}
function addToPlaylist(item) {
  const sh = $("#sheet"); sh.hidden = false;
  sh.innerHTML = `<div class="panel"><h2>Adicionar ${esc(Ref.label({ book: item.book, chapter: item.chapter, verse: item.start, end: item.end }))}</h2>
    <ul class="list">${S.playlists.filter(p => p.kind !== "vocabulary").map(p => `<li><div class="t">${esc(p.name)}<div class="sub">${p.items.length} itens</div></div><button class="primary" data-add="${p.id}">Adicionar</button></li>`).join("") || '<li class="muted">Nenhuma playlist ainda.</li>'}</ul>
    <div class="row" style="margin-top:10px"><button class="grow" id="plNew">+ Nova playlist</button><button class="grow" id="plClose">Fechar</button></div></div>`;
  sh.querySelectorAll("[data-add]").forEach(b => b.onclick = () => { const p = S.playlists.find(x => x.id === b.dataset.add); p.items.push({ ...item }); savePlaylists(); hideProgress(); toast("Adicionado a " + p.name); });
  $("#plNew").onclick = () => { const n = prompt("Nome da playlist:"); if (n) { S.playlists.push({ id: uid(), name: n, items: [{ ...item }] }); savePlaylists(); hideProgress(); toast("Criada: " + n); } };
  $("#plClose").onclick = hideProgress;
}

// ---------- Telas ----------
function setTab(tab) { S.tab = tab; document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab)); render(); window.scrollTo(0, 0); }
function render() {
  $("#langBadge").textContent = LANG[S.settings.lang].pt;
  const v = $("#view");
  if (S.tab === "study") renderStudy(v);
  else if (S.tab === "chapters") renderChapters(v);
  else if (S.tab === "playlists") renderPlaylists(v);
  else renderSettings(v);
  renderMini();
  hydratePao(v);
}

// Botões de idioma: sempre visíveis. Trocar de idioma mantém o mesmo trecho.
const LANG_SHORT = { Greek: "Grego", Hebrew: "Hebr.", Latin: "Latim", German: "Alem.", French: "Franc.", Spanish: "Esp.", English: "Ingl." };
function langChips(cur) {
  const L = activeLangs();
  return `<div class="chips langs" style="grid-template-columns:repeat(${L.length},1fr)">${L.map(l => {
    const n = S.tracks.filter(t => t.lang === l.id).length;
    return `<button class="chip${l.id === cur ? " on" : ""}${n ? "" : " noaudio"}" data-lang="${l.id}">${LANG_SHORT[l.id]}</button>`;
  }).join("")}</div>`;
}
function bindLangChips(root, onPick) { root.querySelectorAll("[data-lang]").forEach(b => b.onclick = () => onPick(b.dataset.lang)); }
function switchLang(lang) {
  S.settings.lang = lang; S.settings.book = ""; saveSettings();
  if (S.view) {
    const p = P.passage && P.passage.book === S.view.book && P.passage.chapter === S.view.chapter ? P.passage : null;
    const wasPlaying = !audio.paused;
    if (p) {
      const mode = S.settings.mode;
      if (mode === "chapter") openPassage(lang, p.book, p.chapter, null, null, { autoplay: wasPlaying, from: P.verse });
      else openPassage(lang, p.book, p.chapter, p.start, p.end, { autoplay: wasPlaying });
    } else { S.view.lang = lang; render(); }
  } else render();
  toast(LANG[lang].pt);
}

// Modo de repetição: capítulo inteiro, um versículo ou um trecho (do versículo X ao Y)
function setMode(mode) {
  S.settings.mode = mode; S.rangeStart = null; saveSettings();
  const p = P.passage;
  if (p && S.view && p.book === S.view.book && p.chapter === S.view.chapter) {
    const v = P.verse || 1, playing = !audio.paused;
    if (mode === "chapter") openPassage(p.lang, p.book, p.chapter, null, null, { autoplay: playing, from: v });
    else if (mode === "verse") openPassage(p.lang, p.book, p.chapter, v, v, { autoplay: playing });
    else { pause(); render(); toast("Toque no primeiro e depois no último versículo do trecho.", 4000); }
  } else { render(); if (mode === "range") toast("Toque no primeiro e depois no último versículo do trecho.", 4000); }
}
function tapVerse(n) {
  const { lang, book, chapter } = S.view, mode = S.settings.mode;
  const p = P.passage && P.passage.lang === lang && P.passage.book === book && P.passage.chapter === chapter ? P.passage : null;
  S.noScroll = true; setTimeout(() => S.noScroll = false, 800);
  if (mode === "verse") { openPassage(lang, book, chapter, n, n, { autoplay: true }); return; }
  if (mode === "range") {
    if (S.rangeStart == null) { S.rangeStart = n; pause(); render(); toast(`Início: v. ${n}. Agora toque no último versículo.`, 4000); return; }
    const a = Math.min(S.rangeStart, n), b = Math.max(S.rangeStart, n); S.rangeStart = null;
    openPassage(lang, book, chapter, a, b, { autoplay: true }); return;
  }
  // capítulo: tocar a partir deste versículo
  if (P.kind === "chapter" && p && p.whole && P.times && P.times[n] != null) { audio.currentTime = Math.max(0, P.times[n] - 0.15); P.verse = n; onVerseChange(); play(); return; }
  openPassage(lang, book, chapter, null, null, { autoplay: true, from: n });
}
function statusLine(p) {
  if (S.settings.mode === "range" && S.rangeStart) return `Trecho começa no v. ${S.rangeStart} — agora toque no último versículo`;
  if (!p) return "Toque num versículo para começar";
  const reps = S.settings.repeats, r = reps === 1 ? "" : ` · vez ${P.repeatCount + 1} de ${reps || "∞"}`;
  const what = p.whole ? `capítulo ${p.chapter} (agora no v. ${P.verse})` : p.start === p.end ? `versículo ${p.start}` : `versículos ${p.start} a ${p.end}`;
  return (audio.paused && !P.gapTimer ? "Pronto: " : "Tocando: ") + what + r;
}

// Por que este texto está tocando: categoria/nota do item da playlist
function nowContext() {
  const pl = P.playlist && S.playlists.find(x => x.id === P.playlist.id); if (!pl) return null;
  const it = pl.items[P.playlist.index] || {};
  const reason = it.note || pl.name.replace(/\s*\(p\. [\d-]+\)$/, "");
  const page = it.page || pl.page;
  const link = pl.link ? pl.link.replace(/p\+\d+$/, "p+" + page) : null;
  const form = (it.note || "").match(/—\s*(\S+)\s*\(/);
  return { pl, it, reason, page, link, form: form ? form[1] : null, sub: it.note && pl.group ? pl.name : (pl.group || "") };
}
function highlightForm(text, form) {
  const t = esc(text); if (!form) return t;
  const f = esc(form).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return t.replace(new RegExp("(^|[\\s(“\"'·,;.־])(" + f + ")(?=[\\s,.;·:!?”\"')־׃]|$)", "gu"), '$1<mark>$2</mark>');
}
// destaca, na tradução inglesa, as palavras que traduzem a forma estudada (alinhamento da BSB)
function highlightWords(text, words) {
  const t = esc(text); if (!words || !words.length) return t;
  let out = "", pos = 0;
  for (const w of words) {
    const re = new RegExp("(^|[^\\p{L}])(" + esc(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?![\\p{L}])", "u");
    const m = re.exec(t.slice(pos)); if (!m) continue;
    const s = pos + m.index + m[1].length; out += t.slice(pos, s) + "<mark>" + m[2] + "</mark>"; pos = s + m[2].length;
  }
  return (out + t.slice(pos)).replace(/<\/mark>(\s+)<mark>/g, "$1");
}
function trFor(p, n, trMap) {
  const ctx = nowContext(), it = ctx && ctx.it;
  if (it && it.en && n === it.start) {
    let txt = trMap[n];
    if (it.enRef) { const tr = translationEdition(p.book), vv = tr && versesOf(tr, p.book + "." + it.enRef[0]); const f = vv && vv.find(x => x[0] === it.enRef[1]); if (f) txt = f[1]; }
    return txt ? highlightWords(txt, it.en) : "";
  }
  return trMap[n] ? esc(trMap[n]) : "";
}
// ⭐ favoritos: uma playlist "Meus melhores versos" (grego e hebraico juntos)
function favList() {
  let pl = S.playlists.find(p => p.id === "favoritos");
  if (!pl) { pl = { id: "favoritos", name: "⭐ Meus melhores versos", group: "★ Meus melhores versos", source: "Favoritos", items: [] }; S.playlists.unshift(pl); }
  return pl;
}
function isFav(lang, book, chapter, v) { const pl = S.playlists.find(p => p.id === "favoritos"); return !!(pl && pl.items.some(i => i.lang === lang && i.book === book && i.chapter === chapter && i.start === v)); }
function toggleFav(lang, book, chapter, v) {
  const pl = favList(), i = pl.items.findIndex(x => x.lang === lang && x.book === book && x.chapter === chapter && x.start === v);
  if (i >= 0) { pl.items.splice(i, 1); toast("Tirado dos melhores versos"); }
  else { pl.items.push({ lang, book, chapter, start: v, end: v, note: "⭐ " + Books.abbr(book) + " " + chapter + ":" + v }); toast("⭐ Guardado nos melhores versos (" + pl.items.length + ")"); }
  savePlaylists().catch(() => {});
  document.querySelectorAll(`[data-star="${v}"]`).forEach(s => s.textContent = i >= 0 ? "☆" : "★");
  if (P.verse === v) { const n = $("#nowStar"); if (n) n.textContent = i >= 0 ? "☆" : "★"; }
}
function nowRefText() {
  const p = P.passage; if (!p) return S.view ? Books.abbr(S.view.book) + " " + S.view.chapter : "";
  return `${Books.abbr(p.book)} ${p.chapter}:${P.verse}`;
}
function nowVersesHtml() {
  const p = P.passage; if (!p || !S.view) return "";
  const ed = editionFor(p.lang, p.book), vv = versesOf(ed, p.book + "." + p.chapter); if (!vv) return "";
  const tr = p.lang !== "English" && S.settings.showTr ? translationEdition(p.book) : null, tvv = tr ? versesOf(tr, p.book + "." + p.chapter) : null;
  const trMap = tvv ? Object.fromEntries(tvv) : {};
  const nums = vv.filter(([n]) => n === P.verse); // sempre o versículo que está tocando agora
  const ctx = nowContext();
  return nums.map(([n, t]) => {
    const it = ctx && ctx.it && n === ctx.it.start ? ctx.it : null;
    const cp = colorPair(ed, p.book, p.chapter, n, t, trMap[n], ctx && ctx.form, it && it.en);
    if (cp) return `<div class="nowv" data-v="${n}">${verseNumber(n)}${cp[0]}${cp[1] ? `<div class="nowtr">${cp[1]}</div>` : ""}</div>`;
    return `<div class="nowv" data-v="${n}">${verseNumber(n)}${vocabWords(t, ed.id === "heb_wlc", ctx && ctx.form)}${(x => x ? `<div class="nowtr">${x}</div>` : "")(trFor(p, n, trMap))}</div>`;
  }).join("");
}
function updateNow() {
  const r = $("#nowRef"); if (r && r.firstChild) r.firstChild.textContent = nowRefText() + " ";
  const ns = $("#nowStar"); if (ns && S.view) ns.textContent = isFav(S.view.lang, S.view.book, S.view.chapter, P.verse) ? "★" : "☆";
  document.querySelectorAll("#vstrip button.on").forEach(b => b.classList.remove("on"));
  const sb = document.querySelector(`#vstrip [data-vs="${P.verse}"]`); if (sb) { sb.classList.add("on"); const st = $("#vstrip"); if (st) st.scrollLeft = sb.offsetLeft - st.clientWidth / 2 + sb.clientWidth / 2; }
  const t = $("#nowText"); if (t) { t.innerHTML = nowVersesHtml(); hydratePao(t); }
  showChapterPhoto();
}
function renderStudy(v) {
  $("#title").textContent = "Estudo";
  const lang = S.view ? S.view.lang : S.settings.lang;
  if (S.view && isReading(lang, S.view.book)) return renderReading(v, lang, S.view.book, S.view.chapter);
  if (!S.view) {
    v.innerHTML = `${langChips(lang)}<div class="card"><h2>Bem-vindo</h2><p class="muted">Escolha um capítulo na aba <b>Capítulos</b> ou uma playlist. Para ouvir, importe os áudios do seu iCloud (aba Capítulos → Importar). Os textos já estão aqui.</p>
      <button class="primary" onclick="setTab('chapters')">Escolher capítulo</button></div>`;
    bindLangChips(v, switchLang); return;
  }
  const { book, chapter } = S.view, key = book + "." + chapter;
  const ed = editionFor(lang, book), vv = versesOf(ed, key);
  const tr = lang !== "English" && S.settings.showTr ? translationEdition(book) : null, tvv = tr ? versesOf(tr, key) : null;
  const trMap = tvv ? Object.fromEntries(tvv) : {};
  if (ed && !S.texts[ed.id]) loadEdition(ed.id).then(() => S.tab === "study" && render()).catch(() => toast("Não consegui carregar o texto (sem internet?)."));
  if (tr && !S.texts[tr.id]) loadEdition(tr.id).then(() => S.tab === "study" && render()).catch(() => {});
  const a = chapterAudio(lang, key);
  const p = P.passage && P.passage.book === book && P.passage.chapter === chapter && P.passage.lang === lang ? P.passage : null;
  const sel = p && !p.whole ? [p.start, p.end] : S.rangeStart ? [S.rangeStart, S.rangeStart] : null;
  const rtl = LANG[lang].rtl, cls = rtl ? "rtl" : lang === "Greek" ? "greek" : "";
  const mode = p ? (p.whole ? "chapter" : p.start === p.end ? "verse" : "range") : S.settings.mode, reps = S.settings.repeats;
  const ctx = p ? nowContext() : null;
  const syncNote = a && a.kind === "chapter" && a.files.length > 1 ? `<div class="warn">Capítulo em ${a.files.length} partes: sem acompanhamento por versículo.</div>` : "";
  v.innerHTML = `
  <div class="stickybar">
    ${a && a.kind === "chapter" && a.files.length === 1 && p ? `<div class="row markrow"><button class="primary grow" id="markBtn" onclick="markNext()">⏱ Marcar início do v. ${nextMarkVerse() || 1}</button><button onclick="undoMark()" title="Desfazer a última marca">↩︎</button><button onclick="adjustRest()" title="Recalcular o resto do capítulo com as suas marcas">↻</button></div>` : ""}
  </div>
  <div class="card now">
    <div class="row"><div class="grow"><div class="nowref" id="nowRef">${esc(nowRefText())} <button class="starbtn" id="nowStar" onclick="toggleFav('${lang}','${book}',${chapter},P.verse||1)">${isFav(lang, book, chapter, P.verse || 1) ? "★" : "☆"}</button></div>${p && !p.whole && p.end !== p.start ? `<div class="muted small">trecho ${p.start}–${p.end}</div>` : ""}</div>
      <div style="text-align:right"><div class="muted">${esc(Books.name(book))} · ${esc(LANG[lang].pt)}</div><button class="ghost" onclick="setTab('chapters')">Trocar</button>${readBtn(lang, book, chapter)}</div></div>
    ${ctx ? `<div class="why${ctx.it.flag === "disputed" ? " disputed" : ""}">
        <div class="whysub">${esc(ctx.sub)} · ${S.settings.shuffle && S.shuf && S.shuf.id === ctx.pl.id ? "🔀 " + (S.shuf.order.indexOf(P.playlist.index) + 1) : P.playlist.index + 1} de ${ctx.pl.items.length}</div>
        <div class="whymain">${esc(ctx.reason).replace(/[\u0590-\u05FF][\u0590-\u05FF־]*/g, m => `<bdi dir="rtl">${m}</bdi>`)}</div>
        <div class="whyrow">${ctx.it.flag === "disputed" ? `<span class="tag" style="color:var(--orange)">discutível</span>` : ""}${ctx.it.flag === "cf" ? `<span class="tag">veja também</span>` : ""}
          ${ctx.page ? `<span class="muted small">p. ${ctx.page}</span>` : ""}${ctx.link ? `<a href="${esc(ctx.link)}" target="_blank" rel="noopener">📖 Abrir no Logos</a>` : ""}
          <span class="grow"></span><button class="ghost${S.settings.shuffle ? " on" : ""}" onclick="toggleShuffle()" title="Aleatório">🔀${S.settings.shuffle ? " on" : ""}</button><button class="ghost" onclick="plStep(-1)">◀︎ item</button><button class="ghost" onclick="plStep(1)">item ▶︎</button></div>
      </div>` : ""}
    <div class="chphoto" id="chPhoto"></div>
    <div class="nowtext ${cls}" id="nowText">${nowVersesHtml() || `<div class="muted">Escolha um versículo acima (${mode === "chapter" ? "toca o capítulo a partir dele" : mode === "verse" ? "repete o versículo" : "toque no primeiro e no último"}).</div>`}</div>
    <div class="status" id="status" hidden>${esc(statusLine(p))}</div>
    ${syncNote}
    <div id="ctl"></div>
    ${dailyBadge(lang)}
    <div style="margin-top:10px">${langChips(lang)}</div>
    <div class="row" style="gap:6px;margin-top:10px">
      <div class="seg grow" id="mode">
        <button data-m="chapter" class="${mode === "chapter" ? "on" : ""}">Capítulo</button>
        <button data-m="verse" class="${mode === "verse" ? "on" : ""}">Versículo</button>
        <button data-m="range" class="${mode === "range" ? "on" : ""}">Trecho</button>
      </div>
      <select id="repSel" class="repsel">${[[1, "1×"], [3, "3×"], [5, "5×"], [10, "10×"], [0, "∞"]].map(([n, l]) => `<option value="${n}"${n === reps ? " selected" : ""}>🔁 ${l}</option>`).join("")}</select>
    </div>
    <div class="row" style="margin-top:8px;flex-wrap:wrap">
      <button onclick="openCar()">🚗 Carro</button>
      <button onclick="addToPlaylist({lang:'${lang}',book:'${book}',chapter:${chapter},start:${p && !p.whole ? p.start : null},end:${p && !p.whole ? p.end : null}})">+ Playlist</button>
      ${a ? "" : `<span class="muted small grow" style="text-align:right">⚠️ sem áudio neste idioma</span>`}
    </div>
  </div>
  <div class="label" style="margin:14px 4px 2px">${esc(Books.name(book))} ${chapter}</div>
  <div class="verses ${cls}" style="--text-size:${S.settings.textSize}px">
    ${vv ? vv.map(([n, t]) => `<div class="v${p && n === P.verse ? " on" : ""}${sel && n >= sel[0] && n <= sel[1] ? " sel" : ""}" id="v${n}" data-v="${n}">${verseNumber(n)}<span class="star" data-star="${n}">${isFav(lang, book, chapter, n) ? "★" : "☆"}</span>${(cp => cp ? cp[0] + (cp[1] ? `<span class="tr">${cp[1]}</span>` : "") : (vocabWords(t, ed.id === "heb_wlc", p && ctx && sel && n >= sel[0] && n <= sel[1] ? ctx.form : null)) + (trMap[n] ? `<span class="tr">${esc(trMap[n])}</span>` : ""))(colorPair(ed, book, chapter, n, t, trMap[n], p && ctx && sel && n >= sel[0] && n <= sel[1] ? ctx.form : null, p && ctx && ctx.it && n === ctx.it.start ? ctx.it.en : null))}</div>`).join("")
      : `<p class="muted">${ed ? "Carregando texto…" : "Sem texto para este livro em " + LANG[lang].pt + (book && !Books.isNT(book) && lang === "Greek" ? ". Importe a LXX em Ajustes." : ".")}</p>`}
  </div>`;
  bindLangChips(v, switchLang);
  v.querySelectorAll("[data-m]").forEach(b => b.onclick = () => setMode(b.dataset.m));
  $("#repSel").onchange = e => { S.settings.repeats = +e.target.value; P.repeatCount = 0; saveSettings(); updateStatus(); renderCar(); };
  v.querySelectorAll(".v").forEach(el => el.onclick = () => tapVerse(+el.dataset.v));
  v.querySelectorAll(".star").forEach(s => s.onclick = e => { e.stopPropagation(); toggleFav(lang, book, chapter, +s.dataset.star); });
  showChapterPhoto();
  renderControls();
  // mini player na aba Estudo só aparece quando os controles saem da tela
  if (window.IntersectionObserver) {
    if (S.ctlObs) S.ctlObs.disconnect();
    S.ctlObs = new IntersectionObserver(es => { S.ctlVisible = es[0].isIntersecting; renderMini(); });
    const c = $("#ctl"); if (c) S.ctlObs.observe(c);
  }
}
// ---------- Modo leitura (latim, alemão, francês, espanhol, inglês e LXX) ----------
// Áudio por capítulo, sem acompanhar versículo e sem playlists: foto fixa em cima, texto corrido embaixo
// com a tradução pintada palavra a palavra (alinhamento calculado para a edição que o áudio lê).
const READ_LANGS = ["Latin", "German", "French", "Spanish", "English"];
function isReading(lang, book) { return READ_LANGS.includes(lang) || (lang === "Greek" && !!book && !Books.isNT(book)); }
function isReadingView() { return S.tab === "study" && S.view && isReading(S.view.lang, S.view.book); }
const PAIRS = { grc_lxx: "eng_brenton", deu_luther1912: "eng_bsb", fra_lsg: "eng_bsb", spa_pdt: "eng_bsb", lat_novavulgata: "eng_bsb", eng_niv: "por_nvi" };
S.align2 = {};
function align2For(dir, book) {
  const k = dir + "/" + book;
  if (S.align2[k] !== undefined) return S.align2[k] instanceof Promise ? null : S.align2[k];
  S.align2[k] = fetch(`texts/align/${k}.json`).then(r => r.ok ? r.json() : null).catch(() => null)
    .then(d => { S.align2[k] = d; if (d && isReadingView()) render(); });
  return null;
}
function readingTranslation(lang, ed) {
  const id = ed && PAIRS[ed.id] || (lang === "English" ? "por_nvi" : "eng_bsb");
  if (id === "por_nvi") return S.userEditions.find(e => e.id === "por_nvi") || null;
  return { id };
}
function colorRow(src, tr, sg, eg, edId, key, n) {
  let col;
  if (colorMode() === "rare") { const rg = rareGroups(edId, src.split(/\s+/).filter(Boolean), sg, key, n) || new Map(); col = g => rg.has(g) ? ` style="color:${rg.get(g)};font-weight:600"` : ""; }
  else { const pal = versePalette(Math.max(0, ...sg, ...eg)); col = g => g ? ` style="color:${pal[g - 1]}"` : ""; }
  let i = 0, j = 0;
  const s = src.replace(/\S+|\s+/g, tok => /^\s+$/.test(tok) ? tok : vocabSpan(tok, i, col(sg[i++] || 0)));
  const t = tr ? esc(tr).replace(/[\p{L}\p{N}’'][\p{L}\p{N}’'-]*/gu, w => `<span class="w"${col(eg[j++] || 0)}>${w}</span>`) : "";
  return [s, t];
}
function renderReading(v, lang, book, chapter) {
  const key = book + "." + chapter, ed = editionFor(lang, book), vv = versesOf(ed, key);
  const tr = readingTranslation(lang, ed);
  if (ed && !S.texts[ed.id]) loadEdition(ed.id).then(() => isReadingView() && render()).catch(() => toast("Não consegui carregar o texto (sem internet?)."));
  if (tr && !S.texts[tr.id]) loadEdition(tr.id).then(() => isReadingView() && render()).catch(() => {});
  const T = tr && S.texts[tr.id];
  const al = ed && PAIRS[ed.id] && S.settings.colors !== false ? align2For(ed.id, book) : null, rows = al && al[chapter];
  const a = chapterAudio(lang, key);
  const p = P.passage && P.passage.book === book && P.passage.chapter === chapter && P.passage.lang === lang;
  const cls = lang === "Greek" ? "greek" : "";
  const trOf = (n, row) => { if (!T) return ""; if (row && row[2]) { const c = T[book + "." + row[2][0]]; return c ? c[row[2][1]] || "" : ""; } return (T[key] || {})[n] || ""; };
  const verse = ([n, t]) => {
    const row = rows && rows[n], trt = S.settings.showTr ? trOf(n, row) : "";
    const [sh, th] = row ? colorRow(t, trt, row[0], row[1], ed.id, key, n) : [vocabWords(t, ed.id === "heb_wlc"), esc(trt)];
    return `<div class="rv" data-v="${n}">${verseNumber(n)}${sh}${th ? `<span class="tr">${th}</span>` : ""}</div>`;
  };
  const trNote = lang === "English" && !tr ? `<div class="warn">Para ver a NVI em português embaixo, importe o arquivo <b>por_nvi.json</b> em Ajustes → Textos.</div>` : "";
  v.innerHTML = `
  <div class="readtop">
    <div class="chphoto" id="chPhoto"></div>
    <div class="row" style="align-items:center"><div class="grow"><div class="readref">${esc(Books.name(book))} ${chapter}</div><div class="muted small">${esc(LANG[lang].pt)} · ${esc(ed ? ed.name : "sem texto")}${tr && T ? " → " + esc(tr.id === "eng_brenton" ? "Brenton" : tr.id === "por_nvi" ? "NVI" : "BSB") : ""}</div></div>
      <div style="text-align:right"><button class="ghost" onclick="setTab('chapters')">Trocar</button>${readBtn(lang, book, chapter)}</div></div>
    ${a ? (p ? `<div id="ctl"></div>` : `<button class="primary" style="width:100%;margin-top:8px" onclick="openPassage('${lang}','${book}',${chapter},null,null,{autoplay:true})">▶︎ Ouvir ${esc(Books.name(book))} ${chapter}</button>`) : `<div class="muted small" style="margin-top:6px">⚠️ sem áudio deste capítulo em ${esc(LANG[lang].pt)}</div>`}
    ${dailyBadge(lang)}
  </div>
  <div style="margin-top:10px">${langChips(lang)}</div>
  ${trNote}
  <div class="verses reading ${cls}" style="--text-size:${S.settings.textSize}px">
    ${vv ? vv.map(verse).join("") : `<p class="muted">${ed ? "Carregando texto…" : "Sem texto para este livro em " + LANG[lang].pt + (!Books.isNT(book) && lang === "Greek" ? ". Importe a LXX em Ajustes." : ".")}</p>`}
  </div>`;
  bindLangChips(v, switchLang);
  showChapterPhoto();
  if (p) renderControls(); else renderMini();
}
function updateStatus() {
  updateMarkBtn();
  const s = $("#status"); if (!s || !S.view) return;
  const p = P.passage && P.passage.book === S.view.book && P.passage.chapter === S.view.chapter && P.passage.lang === S.view.lang ? P.passage : null;
  s.textContent = statusLine(p);
}
async function resync() { const a = P.items && P.items[0]; if (P.kind !== "chapter" || !a) return; toast("Sincronizando…", 8000); P.times = await syncTrack(a); toast("Sincronizado."); render(); }

const speeds = [0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 1, 1.1, 1.15, 1.2, 1.25, 1.3, 1.4, 1.5, 1.6, 1.75, 2];
function selectedSpeed(key) {
  return speeds.includes(S.settings[key]) ? S.settings[key] : 1;
}
function speedBar(key, title) {
  const rate = selectedSpeed(key);
  return `<div class="row" data-speed-bar="${key}" style="gap:5px;margin:7px 0">
    <span class="grow small">${title}</span>
    <button type="button" aria-label="Diminuir velocidade de ${title}" onclick="stepSpeed('${key}',-1)" style="min-width:40px;min-height:38px" ${rate===speeds[0]?'disabled':''}>−</button>
    <select aria-label="Velocidade de ${title}" style="width:83px;padding:6px;font-size:16px" onchange="setSpeed('${key}',+this.value)">${speeds.map(v=>`<option value="${v}" ${v===rate?'selected':''}>${String(v).replace('.',',')}×</option>`).join('')}</select>
    <button type="button" aria-label="Aumentar velocidade de ${title}" onclick="stepSpeed('${key}',1)" style="min-width:40px;min-height:38px" ${rate===speeds.at(-1)?'disabled':''}>+</button>
  </div>`;
}
function stepSpeed(key, delta) {
  setSpeed(key, speeds[speeds.indexOf(selectedSpeed(key))+delta]);
}
function setSpeed(key, rate) {
  if (!['speed','vocabSpeed'].includes(key) || !speeds.includes(rate)) return;
  S.settings[key] = rate;
  if (key === 'speed') {
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
  }
  document.querySelectorAll('[data-speed-bar="'+key+'"]').forEach(bar=>{
    bar.querySelector('select').value=String(rate);
    const buttons=bar.querySelectorAll('button');
    buttons[0].disabled=rate===speeds[0];
    buttons[1].disabled=rate===speeds.at(-1);
  });
  saveSettings().catch(()=>toast("Não consegui guardar a velocidade."));
}
function renderControls() {
  const c = $("#ctl"); updateStatus();
  if (!c) { renderMini(); renderCar(); return; }
  const playing = !audio.paused || !!P.gapTimer;
  c.innerHTML = `
    <input type="range" class="progress" id="prog" min="0" max="${audio.duration || 0}" step="0.1" value="${audio.currentTime || 0}">
    <div class="row muted small"><span id="tcur">${fmt(audio.currentTime)}</span><span class="grow"></span>${S.tab === "study" && !isReadingView() ? `<button class="ghost small" onclick="restartVerse()">↺ início do versículo</button><span class="grow"></span>` : ""}<span>${fmt(audio.duration)}</span></div>
    <div class="controls">
      <button onclick="stepChapter(-1)" aria-label="Capítulo anterior">⏮</button>${isReadingView() ? `<button onclick="seekBy(-10)" aria-label="Voltar 10 segundos">↺10</button>` : `<button onclick="stepVerse(-1)" aria-label="Versículo anterior">◀︎</button>`}
      <button class="play" onclick="toggle()">${playing ? "❚❚" : "▶︎"}</button>
      ${isReadingView() ? `<button onclick="seekBy(10)" aria-label="Avançar 10 segundos">10↻</button>` : `<button onclick="stepVerse(1)" aria-label="Próximo versículo">▶︎</button>`}<button onclick="stepChapter(1)" aria-label="Próximo capítulo">⏭</button>
    </div>
    ${speedBar("speed","Velocidade")}
    <div class="opts" style="grid-template-columns:1fr">
      <select id="oGap">${[0, 1, 2, 3, 5].map(v => `<option value="${v}"${v === S.settings.gap ? " selected" : ""}>⏸ pausa ${v}s</option>`).join("")}</select>
    </div>`;
  if ($("#prog")) $("#prog").oninput = e => seekTo(+e.target.value);
  $("#oGap").onchange = e => { S.settings.gap = +e.target.value; saveSettings(); };
  renderMini(); renderCar();
}
function updateProgress() {
  const p = $("#prog"); if (p) { p.max = audio.duration || 0; p.value = audio.currentTime || 0; }
  const tc = $("#tcur"); if (tc) tc.textContent = fmt(audio.currentTime);
}
function renderMini() {
  updateStatus();
  const m = $("#mini");
  if (!P.passage || !P.kind || (S.tab === "study" && $("#ctl"))) { m.hidden = true; return; }
  m.hidden = false;
  m.innerHTML = `<span class="ref" onclick="setTab('study')">${esc(curRef())} <span class="muted">${esc(LANG[P.passage.lang].pt)}</span></span>
    <button onclick="stepVerse(-1)">◀︎</button><button onclick="toggle()">${!audio.paused || P.gapTimer ? "❚❚" : "▶︎"}</button><button onclick="stepVerse(1)">▶︎</button>`;
}

// Seletor de versículos (capítulo inteiro, um versículo ou intervalo)
function openPicker(lang, book, chapter) {
  const key = book + "." + chapter;
  const a = chapterAudio(lang, key), ed = editionFor(lang, book);
  const withAudio = a && a.kind === "verses" ? new Set(a.verses.map(v => v[0])) : null;
  let n = chapterMax(ed, key); if (withAudio) n = Math.max(n, ...withAudio);
  let range = false, first = null;
  const sh = $("#sheet"); sh.hidden = false;
  const draw = () => {
    sh.innerHTML = `<div class="panel">
      <div class="row"><h2 class="grow">${esc(Ref.label({ book, chapter }))} · ${esc(LANG[lang].pt)}</h2><button id="pkClose">Fechar</button></div>
      <button class="primary" id="pkAll" style="width:100%">▶︎ Capítulo inteiro</button>
      <div class="row" style="margin:10px 0"><label class="grow"><input type="checkbox" id="pkRange"${range ? " checked" : ""}> Selecionar intervalo</label><button id="pkPl">+ Playlist</button></div>
      <div class="muted small">${range ? (first ? `Início: v. ${first}. Toque no final.` : "Toque no primeiro versículo.") : "Toque num versículo para repeti-lo."}</div>
      <div class="grid" style="margin-top:8px">${Array.from({ length: n }, (_, i) => i + 1).map(v => `<button data-v="${v}" class="${withAudio && withAudio.has(v) ? "a" : ""}${first === v ? " pick" : ""}">${v}</button>`).join("")}</div>
      ${a && a.kind === "chapter" ? `<p class="muted small">Áudio por capítulo: o app acha o início de cada versículo pelas pausas. Se errar, use ⏱ Marcar.</p>` : ""}
    </div>`;
    $("#pkClose").onclick = hideProgress;
    $("#pkAll").onclick = () => { hideProgress(); setTab("study"); openPassage(lang, book, chapter, null, null, { autoplay: true }); };
    $("#pkRange").onchange = e => { range = e.target.checked; first = null; draw(); };
    $("#pkPl").onclick = () => addToPlaylist({ lang, book, chapter, start: first, end: first });
    sh.querySelectorAll("[data-v]").forEach(b => b.onclick = () => {
      const v = +b.dataset.v;
      if (!range) { hideProgress(); setTab("study"); openPassage(lang, book, chapter, v, v, { autoplay: true }); return; }
      if (first == null) { first = v; draw(); return; }
      const s = Math.min(first, v), e = Math.max(first, v); hideProgress(); setTab("study"); openPassage(lang, book, chapter, s, e, { autoplay: true });
    });
  };
  draw();
}

function renderChapters(v) {
  $("#title").textContent = "Capítulos";
  const lang = S.settings.lang;
  const all = chapterList(lang);
  const books = [...new Set(all.map(x => x.book))];
  const q = S.filter.trim(), parsed = q ? Ref.parse(q) : null, qb = q ? Books.code(q) || Books.prefix(q) : null;
  let list = all.filter(x => (!S.settings.book || x.book === S.settings.book) && (!q || (parsed ? x.key === parsed.book + "." + parsed.chapter : qb ? x.book === qb : Books.name(x.book).toLowerCase().includes(q.toLowerCase()))));
  const unknown = S.tracks.filter(t => t.lang === lang && !trackRef(t));
  const nAudio = S.tracks.filter(t => t.lang === lang).length;
  v.innerHTML = `
  <div class="card">
    ${langChips(lang)}
    <div class="row"><select id="cOrder" class="grow"><option value="bible">Ordem bíblica</option><option value="difficulty"${S.settings.order === "difficulty" ? " selected" : ""}>Por dificuldade</option></select></div>
    <div class="row" style="margin-top:8px"><select id="cBook" class="grow"><option value="">Todos os livros</option>${books.map(b => `<option value="${b}"${b === S.settings.book ? " selected" : ""}>${esc(Books.name(b))}</option>`).join("")}</select></div>
    <input type="search" id="cSearch" placeholder="Buscar: Jo 3, Gn 1:26, Salmos…" value="${esc(S.filter)}" style="margin-top:8px">
    <div class="row" style="margin-top:8px"><button class="grow" id="impFolder">📁 Importar pasta</button><button class="grow" id="impFiles">🎵 Arquivos ou .zip</button></div>
    <div class="muted small" style="margin-top:6px">${nAudio} áudios em ${LANG[lang].pt}. Os áudios ficam guardados no iPhone.</div>
    ${(() => { const m = S.readCh[lang] || {}, scope = S.settings.book ? all.filter(x => x.book === S.settings.book) : all, n = scope.filter(x => m[x.key]).length;
      return `<div class="readprog"><div class="row small"><span>✅ <b>${n}</b> de ${scope.length} capítulos lidos${S.settings.book ? " em " + esc(Books.name(S.settings.book)) : ""} (${LANG[lang].pt})</span><span class="grow"></span><span>${scope.length ? Math.round(100 * n / scope.length) : 0}%</span></div><div class="bar"><i style="width:${scope.length ? 100 * n / scope.length : 0}%"></i></div></div>`; })()}
  </div>
  ${unknown.length ? `<div class="card"><h2>⚠️ ${unknown.length} arquivos sem referência</h2>
    <p class="muted small">O app não achou livro/capítulo no nome. Se forem áudios sem uso, apague todos; se não, corrija um por um.</p>
    <div class="row" style="gap:6px;margin-bottom:6px"><button class="primary grow" id="readTags">🏷 Ler títulos dos MP3</button><button class="danger grow" id="rmUnknown">Apagar os ${unknown.length}</button></div>
    ${(() => { const folders = {}; for (const t of unknown) { const f = t.path.split("/").slice(0, -1).join("/") || "(sem pasta)"; (folders[f] = folders[f] || []).push(t); }
      return Object.entries(folders).map(([f, ts]) => `<div class="row small" style="margin:8px 0 2px"><b class="grow">📁 ${esc(f)} (${ts.length})</b><button class="ghost" data-batch="${esc(f)}">Corrigir pasta</button></div>
      <ul class="list">${ts.slice(0, 12).map(t => `<li><div class="t">${esc(t.name)}${t.tags && t.tags.title ? `<div class="sub">título no MP3: ${esc(t.tags.title)}</div>` : ""}</div><button data-fix="${t.id}">Corrigir</button></li>`).join("")}${ts.length > 12 ? `<li class="muted small">… mais ${ts.length - 12}</li>` : ""}</ul>`).join(""); })()}</div>` : ""}
  <div class="card"><ul class="list">${list.slice(0, 400).map(x => {
    const a = chapterAudio(lang, x.key), r = difficultyRank(lang, x.key);
    const playingNow = P.passage && P.passage.lang === lang && P.passage.book === x.book && P.passage.chapter === x.chapter;
    const rd = isRead(lang, x.key);
    return `<li data-k="${x.key}"${rd ? ' class="done"' : ""}><div class="t"><b>${esc(Books.name(x.book))} ${x.chapter}</b>${playingNow ? " 🔊" : ""}</div>${r ? `<span class="tag rank">#${r}</span>` : ""}${a ? `<span class="tag audio">${a.kind === "verses" ? "vers." : "cap."}</span>` : ""}<button class="readck" data-rd="${x.key}" aria-label="Marcar como lido">${rd ? "✅" : "◻︎"}</button></li>`;
  }).join("")}${list.length > 400 ? `<li class="muted">… mais ${list.length - 400}. Use a busca ou escolha um livro.</li>` : ""}</ul></div>`;
  bindLangChips(v, l => { S.settings.lang = l; S.settings.book = ""; if (S.view) S.view.lang = l; saveSettings(); render(); });
  $("#cOrder").onchange = e => { S.settings.order = e.target.value; saveSettings(); render(); };
  $("#cBook").onchange = e => { S.settings.book = e.target.value; saveSettings(); render(); };
  const s = $("#cSearch"); s.oninput = e => { S.filter = e.target.value; clearTimeout(s.h); s.h = setTimeout(() => { renderChapters(v); const n = $("#cSearch"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 350); };
  s.onkeydown = e => { if (e.key === "Enter" && parsed) { setTab("study"); openPassage(lang, parsed.book, parsed.chapter, parsed.verse, parsed.end || parsed.verse, { autoplay: true }); } };
  $("#impFolder").onclick = () => { S.importLang = lang; $("#pickFolder").click(); };
  $("#impFiles").onclick = () => { S.importLang = lang; $("#pickFiles").click(); };
  v.querySelectorAll("[data-rd]").forEach(b => b.onclick = e => { e.stopPropagation(); toggleRead(lang, b.dataset.rd); });
  v.querySelectorAll("[data-k]").forEach(li => li.onclick = () => { const [b, c] = li.dataset.k.split("."); S.view = { lang, book: b, chapter: +c }; S.rangeStart = null; setTab("study"); });
  const rmU = $("#rmUnknown");
  if (rmU) rmU.onclick = async () => {
    if (!confirm(`Apagar ${unknown.length} arquivos sem referência de ${LANG[lang].pt} deste app? Os originais no iCloud/Dropbox não são afetados.`)) return;
    const ids = unknown.map(t => t.id);
    for (let i = 0; i < ids.length; i += 200) await DB.deleteTracks(ids.slice(i, i + 200));
    const set = new Set(ids); S.tracks = S.tracks.filter(t => !set.has(t.id)); buildLib(); render(); toast(`${ids.length} arquivos apagados.`);
  };
  const rt = $("#readTags");
  if (rt) rt.onclick = async () => {
    let fixed = 0; showProgress("Lendo os títulos gravados nos MP3…", 0, unknown.length);
    for (let i = 0; i < unknown.length; i++) { const t = unknown[i]; const r = await refFromTags(t); if (r) { t.manual = r; await DB.put("tracks", t); fixed++; } if (i % 5 === 0) showProgress("Lendo os títulos gravados nos MP3…", i + 1, unknown.length); }
    hideProgress(); buildLib(); render(); toast(`${fixed} de ${unknown.length} reconhecidos pelo título do MP3.`, 5000);
  };
  v.querySelectorAll("[data-batch]").forEach(b => b.onclick = async () => {
    const f = b.dataset.batch, ts = unknown.filter(t => (t.path.split("/").slice(0, -1).join("/") || "(sem pasta)") === f);
    const ans = prompt(`Pasta "${f}" (${ts.length} arquivos).\nDigite o livro e o capítulo (ex.: 1Pe 2). O número no nome de cada arquivo vira o versículo.\nSe cada arquivo for um capítulo, digite só o livro (ex.: 1Pe).`);
    if (!ans) return;
    const r = Ref.parse(ans.trim()) || (Books.code(ans.trim()) ? { book: Books.code(ans.trim()), chapter: null } : null);
    if (!r) { toast("Não entendi. Ex.: 1Pe 2"); return; }
    let n = 0;
    for (const t of ts) {
      const m = t.name.replace(/\.[^.]+$/, "").match(/(\d{1,3})\D*$/); if (!m) continue;
      t.manual = r.chapter ? { book: r.book, chapter: r.chapter, verse: +m[1], end: null } : { book: r.book, chapter: +m[1], verse: null, end: null };
      await DB.put("tracks", t); n++;
    }
    buildLib(); render(); toast(`${n} arquivos corrigidos.`, 4000);
  });
  v.querySelectorAll("[data-fix]").forEach(b => b.onclick = async () => {
    const t = S.tracks.find(x => x.id === b.dataset.fix);
    const ans = prompt(`Referência de "${t.name}" (ex.: Jo 3 para capítulo, Jo 3:16 para versículo):`); if (!ans) return;
    const r = Ref.parse(ans); if (!r) { toast("Não entendi a referência."); return; }
    t.manual = r; await DB.put("tracks", t); buildLib(); render();
  });
}

// Playlists: agrupadas (ex.: "Wallace · Genitivo"); itens só aparecem ao abrir a playlist
function playlistItemsHtml(p) {
  return `<ul class="list">${p.items.map((it, i) => `<li><div class="t">${esc(Ref.label({ book: it.book, chapter: it.chapter, verse: it.start, end: it.end }))}
      ${it.flag === "disputed" ? `<span class="tag" style="color:var(--orange)">discutível</span>` : ""}${it.flag === "cf" ? `<span class="tag">veja também</span>` : ""}
      <div class="sub">${esc(LANG[it.lang]?.pt || it.lang)}${it.note ? " · " + esc(it.note) : ""}${it.page ? " · p. " + it.page : ""}</div></div>
      <button class="ghost" data-pi="${p.id}:${i}">▶︎</button>${p.group ? "" : `<button class="ghost" data-up="${p.id}:${i}">↑</button>`}<button class="ghost" data-del="${p.id}:${i}">✕</button></li>`).join("") || '<li class="muted">Vazia. Adicione pelo Estudo ou pelos Capítulos.</li>'}</ul>`;
}
function playlistCard(p) {
  return `<details class="card pl" data-pl="${p.id}"${S.openPl === p.id ? " open" : ""}><summary class="row"><div class="grow"><b>${esc(p.name)}</b><div class="muted small">${p.items.length} itens${p.page ? " · p. " + p.page : ""}</div></div>
      ${p.link ? `<a class="ghost" href="${esc(p.link)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">📖 Logos</a>` : ""}
      <button data-play="${p.id}" class="primary">▶︎</button></summary>
    <div class="plbody">${S.openPl === p.id ? playlistItemsHtml(p) : ""}</div>
    <div class="row" style="margin-top:6px"><label class="grow small"><input type="checkbox" data-loop="${p.id}"${p.loop ? " checked" : ""}> Repetir playlist</label><button class="ghost" data-ren="${p.id}">Renomear</button><button class="ghost" data-rm="${p.id}" style="color:var(--red)">Apagar</button></div></details>`;
}
function renderPlaylists(v) {
  $("#title").textContent = "Playlists";
  const groups = new Map();
  for (const p of S.playlists.filter(p=>p.kind!=="vocabulary")) { const g = p.group || "Minhas playlists"; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); }
  const sources = [...new Set(S.playlists.filter(p => p.source).map(p => p.source))];
  v.innerHTML = `<div class="row" style="margin:8px 0;flex-wrap:wrap"><button class="primary grow" id="plAdd">+ Nova</button><button class="grow" id="vocabNew">+ Vocabulário</button><button class="grow${S.settings.shuffle ? " primary" : ""}" onclick="toggleShuffle()">🔀 Aleatório: ${S.settings.shuffle ? "ligado" : "desligado"}</button><button class="grow" id="plImport">📥 Importar</button><button class="grow" id="plRecover">♻️ Recuperar</button></div>
  ${speedBar("speed","Bíblia")}
  ${speedBar("vocabSpeed","Vocabulário")}
  ${vocabLists().map(vocabCard).join("")}
  ${sources.map(src => `<div class="row small muted" style="margin:2px 4px">${esc(src)}: ${S.playlists.filter(p => p.source === src).length} playlists <span class="grow"></span><button class="ghost" data-rmsrc="${esc(src)}" style="color:var(--red)">Apagar todas</button></div>`).join("")}
  ${(() => {
    // grupos com "A › B" viram pastas dentro de pastas: toque para abrir e ir descendo
    S.openGroups ||= new Set();
    const tree = new Map();
    for (const [g, ps] of groups) { const [top, sub] = g.split(" › "); if (!tree.has(top)) tree.set(top, { direct: [], subs: new Map() }); const t = tree.get(top); if (sub) t.subs.set(sub, ps); else t.direct.push(...ps); }
    const det = (key, label, n, inner, cls) => `<details class="${cls}"${S.openGroups.has(key) || tree.size === 1 && cls === "group" ? " open" : ""} data-group="${esc(key)}"><summary><b>${esc(label)}</b> <span class="muted small">(${n})</span></summary>${inner}</details>`;
    return [...tree].map(([top, t]) => {
      const n = t.direct.length + [...t.subs.values()].reduce((s, x) => s + x.length, 0);
      const inner = [...t.subs].map(([sub, ps]) => det(top + " › " + sub, sub, ps.length, ps.map(playlistCard).join(""), "group subgroup")).join("") + t.direct.map(playlistCard).join("");
      return det(top, top, n, inner, "group");
    }).join("");
  })()}`;
  $("#plAdd").onclick = () => { const n = prompt("Nome da playlist:"); if (n) { S.playlists.push({ id: uid(), name: n, items: [] }); savePlaylists(); render(); } };
  $("#vocabNew").onclick = async () => { const name=prompt("Nome da playlist de vocabulário:");if(name?.trim()){const p={id:uid(),name:name.trim(),kind:"vocabulary",items:[]};S.playlists.push(p);S.openPl=p.id;try{await savePlaylists();render();}catch(e){toast("Não consegui salvar.");}} };
  bindVocabCards(v);
  $("#plImport").onclick = () => $("#pickPlaylists").click();
  $("#plRecover").onclick = () => recoverPlaylists();
  v.querySelectorAll("details.group").forEach(d => d.addEventListener("toggle", e => { e.stopPropagation(); S.openGroups ||= new Set(); d.open ? S.openGroups.add(d.dataset.group) : S.openGroups.delete(d.dataset.group); }));
  const bindItems = root => {
    const sp = s => { const [id, i] = s.split(":"); return [S.playlists.find(p => p.id === id), +i]; };
    root.querySelectorAll("[data-pi]").forEach(b => b.onclick = () => { const [p, i] = sp(b.dataset.pi); setTab("study"); playPlaylistItem(p.id, i); });
    root.querySelectorAll("[data-up]").forEach(b => b.onclick = () => { const [p, i] = sp(b.dataset.up); if (i > 0) { [p.items[i - 1], p.items[i]] = [p.items[i], p.items[i - 1]]; savePlaylists(); render(); } });
    root.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { const [p, i] = sp(b.dataset.del); p.items.splice(i, 1); savePlaylists(); render(); });
  };
  v.querySelectorAll("details.pl").forEach(d => d.addEventListener("toggle", () => {
    if (!d.open) return;
    S.openPl = d.dataset.pl; const p = S.playlists.find(x => x.id === d.dataset.pl);
    const body = d.querySelector(".plbody"); if (!body.innerHTML) { body.innerHTML = playlistItemsHtml(p); bindItems(body); }
  }));
  bindItems(v);
  v.querySelectorAll("[data-play]").forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); setTab("study"); plStart(b.dataset.play); });
  v.querySelectorAll("[data-loop]").forEach(c => c.onchange = () => { S.playlists.find(p => p.id === c.dataset.loop).loop = c.checked; savePlaylists(); });
  v.querySelectorAll("[data-ren]").forEach(b => b.onclick = () => { const p = S.playlists.find(x => x.id === b.dataset.ren); const n = prompt("Novo nome:", p.name); if (n) { p.name = n; savePlaylists(); render(); } });
  v.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { const p = S.playlists.find(x => x.id === b.dataset.rm); if (confirm(`Apagar a playlist "${p.name}"?`)) { if (p.builtin) { S.settings.hiddenBuiltin = [...(S.settings.hiddenBuiltin || []), p.id]; saveSettings(); } (S.deletedPl ||= new Set()).add(p.id); S.playlists = S.playlists.filter(x => x !== p); savePlaylists(); render(); } });
  v.querySelectorAll("[data-rmsrc]").forEach(b => b.onclick = () => { const src = b.dataset.rmsrc; const n = S.playlists.filter(p => p.source === src).length; if (confirm(`Apagar as ${n} playlists de "${src}"?`)) { S.settings.hiddenBuiltin = [...(S.settings.hiddenBuiltin || []), ...S.playlists.filter(p => p.source === src && p.builtin).map(p => p.id)]; saveSettings(); S.playlists.filter(p => p.source === src).forEach(p => (S.deletedPl ||= new Set()).add(p.id)); S.playlists = S.playlists.filter(p => p.source !== src); savePlaylists(); render(); } });
}
// Deriva as listas da tabela original, mantendo a ordem dos casos e números.
function participlesByGender(playlists) {
  const result = [];
  for (const p of playlists) {
    const title = p.name.split(/ \(| — /)[0].replace("Particípio Particípio", "Particípio");
    for (const [tag, label] of [["masc.", "Masculino"], ["fem.", "Feminino"], ["neutro", "Neutro"]]) {
      const items = p.items.filter(item => item.note?.split(" — ")[0].endsWith(" " + tag));
      if (items.length) result.push({
        ...p, id: p.id + "-" + tag.slice(0, 1),
        group: "Gramática grega · Particípios por gênero",
        name: title + " · " + label, items
      });
    }
  }
  return result;
}

// Playlists que vêm com o site (gramática): entram sozinhas e se atualizam; apagadas pelo usuário não voltam
async function loadBuiltinPlaylists() {
  try {
    const idx = await (await fetch("playlists/index.json", { cache: "no-cache" })).json();
    const hidden = new Set(S.settings.hiddenBuiltin || []);
    let changed = 0;
    for (const f of idx.files) {
      const d = await (await fetch("playlists/" + f, { cache: "no-cache" })).json();
      if (f === "participios.json") d.playlists.push(...participlesByGender(d.playlists));
      for (const p of d.playlists) {
        if (hidden.has(p.id)) continue;
        const i = S.playlists.findIndex(x => x.id === p.id);
        if (i < 0) { S.playlists.push(p); changed++; }
        else if (JSON.stringify(S.playlists[i].items) !== JSON.stringify(p.items) || S.playlists[i].name !== p.name) { S.playlists[i] = { ...p, loop: S.playlists[i].loop }; changed++; }
      }
    }
    if (changed) { await savePlaylists(); if (S.tab === "playlists") render(); }
  } catch (e) { /* sem internet: fica com o que já está salvo */ }
}
// Importa um arquivo de playlists ({source, playlists:[…]}). Playlists com o mesmo id são substituídas.
async function importPlaylists(file) {
  try {
    let txt;
    if (/\.zip$/i.test(file.name)) {
      const en = (await Zip.list(file)).find(e => /\.json$/i.test(e.name));
      if (!en) throw new Error("o .zip não tem arquivo .json");
      txt = await (await Zip.read(file, en)).text();
    } else txt = await file.text();
    const d = JSON.parse(txt.replace(/^\uFEFF/, ""));
    const list = Array.isArray(d) ? d : d.playlists;
    if (!Array.isArray(list)) throw new Error("não é um arquivo de playlists");
    let added = 0, replaced = 0;
    for (const p of list) {
      if (!p || !Array.isArray(p.items)) continue;
      p.id = p.id || uid(); if (d.source && !p.source) p.source = d.source;
      const i = S.playlists.findIndex(x => x.id === p.id);
      if (i >= 0) { S.playlists[i] = p; replaced++; } else if (p.pin) { S.playlists.unshift(p); added++; } else { S.playlists.push(p); added++; }
    }
    render();
    toast(`Playlists: ${added} novas` + (replaced ? `, ${replaced} atualizadas` : "") + ". Salvando…", 4000);
    try { await savePlaylists(); toast(`✅ ${added + replaced} playlists salvas.`, 4000); }
    catch (e) { toast("⚠️ As playlists abriram, mas não consegui salvar no iPhone (" + e.message + "). Feche o app pelo seletor de apps e abra de novo.", 10000); }
  } catch (e) { toast("Não consegui importar \"" + file.name + "\": " + e.message, 9000); }
}

async function storageInfo() {
  const el = $("#storInfo"); if (!el) return;
  const to = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(undefined), ms))]);
  let standalone = false; try { standalone = !!navigator.standalone || matchMedia("(display-mode: standalone)").matches; } catch (e) {}
  const by = {}; for (const t of S.tracks) by[t.lang] = (by[t.lang] || 0) + 1;
  const show = (used, quota, pers) => {
    el.innerHTML = `Aberto pelo: <b>${standalone ? "ícone da Tela de Início ✅" : "Safari ⚠️ (dados separados dos do ícone)"}</b><br>
    Endereço: ${esc(location.host + location.pathname)}<br>
    Tipo: <b>${DB.kind === "opfs" ? "arquivos do app ✅" : "banco do Safari (antigo)"}</b><br>
    Usado: <b>${used}</b>${quota ? " de " + quota : ""} · Protegido contra limpeza: <b>${pers}</b><br>
    Áudios: ${Object.entries(by).map(([l, n]) => `${esc(LANG[l] ? LANG[l].pt : l)} ${n}`).join(" · ") || "nenhum"} · Playlists: ${S.playlists.length}`;
  };
  show("?", "", "?");
  let used = "?", quota = "", pers = "?";
  try { const e = await to(navigator.storage.estimate(), 3000); if (e) { used = (e.usage / 1e9).toFixed(2) + " GB"; quota = (e.quota / 1e9).toFixed(1) + " GB"; } } catch (e) {}
  try { const p = await to(navigator.storage.persisted(), 3000); pers = p === undefined ? "?" : p ? "sim ✅" : "não ⚠️"; } catch (e) {}
  show(used, quota, pers);
}
async function renderSettings(v) {
  $("#title").textContent = "Ajustes";
  const st = S.settings;
  const counts = Object.fromEntries(LANGS.map(l => [l.id, S.tracks.filter(t => t.lang === l.id).length]));
  const edSel = (lang, t) => {
    const eds = editionsFor(lang).filter(e => !e.t || e.t === t); if (eds.length < 2) return "";
    const key = lang + "." + t;
    return `<div class="label">${LANG[lang].pt} · ${t === "nt" ? "NT" : "AT"}</div><select data-ed="${key}">${eds.map(e => `<option value="${e.id}"${st.editions[key] === e.id ? " selected" : ""}>${esc(e.name)}</option>`).join("")}</select>`;
  };
  v.innerHTML = `
  <div class="card"><h2>Leitura</h2>
    <div class="label">Tamanho do texto: ${st.textSize}px</div><input type="range" id="sSize" min="16" max="40" value="${st.textSize}" style="width:100%">
    <label class="row" style="margin-top:8px"><input type="checkbox" id="sTr"${st.showTr ? " checked" : ""}> <span>Mostrar tradução em inglês (NIV, se importada)</span></label>
    <label class="row" style="margin-top:8px"><input type="checkbox" id="sAdv"${st.autoAdvance ? " checked" : ""}> <span>Avançar sozinho (próximo capítulo / versículo)</span></label>
    <label class="row" style="margin-top:8px"><input type="checkbox" id="sCarText"${st.carText ? " checked" : ""}> <span>Mostrar o texto no modo carro</span></label>
    <div class="row" style="margin-top:8px"><span>Cores palavra ↔ tradução</span><span class="grow"></span><select id="sColorMode">${[["rare", "só as 3 mais raras do verso"], ["all", "todas as palavras"], ["none", "nenhuma"]].map(([v, l]) => `<option value="${v}"${colorMode() === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>
    <label class="row" style="margin-top:8px"><input type="checkbox" id="sAllLangs"${st.allLangs ? " checked" : ""}> <span>Mostrar as outras línguas (latim, alemão, francês, espanhol, inglês: áudio só por capítulo, versos podem sair fora do tempo)</span></label>
  </div>
  <div class="card"><h2>Textos</h2>
    ${activeLangs().map(l => edSel(l.id, "ot") + edSel(l.id, "nt")).join("")}
    <p class="muted small">NIV e LXX não ficam no site (direitos autorais). Importe os arquivos <b>eng_niv.json</b> <span class="i18n-and">e</span> <b>grc_lxx.json</b> uma vez; eles ficam só neste iPhone.</p>
    <button id="sImpText">📄 Importar texto (JSON ou TXT)</button>
    <ul class="list">${S.userEditions.map(e => `<li><div class="t">${esc(e.name)}<div class="sub">${esc(LANG[e.lang]?.pt)} · importado</div></div><button class="ghost" data-rmed="${e.id}" style="color:var(--red)">Apagar</button></li>`).join("")}</ul>
  </div>
  <div class="card"><h2>Uso sem internet</h2><p class="muted small">Baixe todos os textos disponíveis, alinhamentos e playlists de estudo. Os áudios que você importou ou baixou ficam no aparelho.</p><div id="pgOfflineStatus" role="status" aria-live="polite">Verificando…</div><div class="row" style="margin-top:8px"><button id="pgOfflineDownload" class="primary grow">Baixar conteúdo offline</button><button id="pgOfflineStop" hidden>Parar</button></div><p class="muted small">Use Wi-Fi e mantenha o app aberto. Para o vocabulário, instale as vozes dos idiomas no sistema.</p></div>
  <div class="card"><h2>Áudios no iPhone</h2>
    <ul class="list">${activeLangs().map(l => {
      const cols = collectionsFor(l.id);
      return `<li><div class="t">${l.pt}<div class="sub">${counts[l.id]} arquivos</div>${cols.length > 1 ? `<select data-col="${l.id}" style="margin-top:6px">${cols.map(c => `<option${st.collections[l.id] === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select>` : ""}</div>
      ${counts[l.id] ? `<button data-sync="${l.id}">Sincronizar</button><button class="ghost" data-rmaudio="${l.id}" style="color:var(--red)">Apagar</button>` : ""}</li>`;
    }).join("")}</ul>
    <p class="muted small">“Sincronizar” calcula de uma vez onde começa cada versículo nos áudios por capítulo (LXX, alemão, francês…). Pode demorar; dá para parar e continuar depois.</p>
    <div class="muted small" id="sStore"></div>
  </div>
  <div class="card"><h2>Idioma da interface</h2><div class="seg"><button class="${window.UI_EN ? "" : "on"}" onclick="setUiLang('pt')">Português</button><button class="${window.UI_EN ? "on" : ""}" onclick="setUiLang('en')">English</button></div></div>
  <div class="card"><h2>Armazenamento</h2><div class="muted small" id="storInfo">Verificando…</div><button id="storTest" style="margin-top:8px">🩺 Testar armazenamento</button><div class="small" id="storTestOut"></div></div>
  <div class="card"><h2>Bible Brain (áudio com tempo de cada versículo)</h2><p class="muted small">Grátis, da Faith Comes By Hearing. Peça a chave em 4.dbt.io/api_key/request e cole aqui (ela fica só no seu iPhone).</p>
    <input id="bbKey" type="password" placeholder="Chave (API key)" value="${esc(st.bbKey || "")}" style="width:100%;margin:6px 0">
    <button id="bbFind">🔎 Ver o que existe nas minhas línguas</button><div id="bbOut" style="margin-top:8px"></div></div>
  <div class="card"><h2>Fotos dos capítulos</h2><p class="muted small">Uma foto por capítulo (memorização). Nomes como "Gênesis 1.jpg", "Gn 01.jpg", "1 Samuel/3.jpg" ou número corrido "0001.jpg"–"1189.jpg". Pode escolher várias fotos ou um .zip. ${S.photos.size} fotos no app.</p>
    <div class="row"><button class="grow" id="sPhotos">🖼 Fotos ou .zip</button><button class="grow" id="sPhotosDir">📁 Pasta inteira</button></div></div>
  <div class="card"><h2>Backup</h2><p class="muted small">Playlists, marcações e ajustes (sem os áudios).</p>
    <div class="row"><button class="grow" id="sExport">Exportar</button><button class="grow" id="sImport">Restaurar</button></div></div>
  <div style="text-align:right"><button class="ghost" id="paoSettings" title="Memorização pessoal" aria-label="Memorização pessoal">◈</button></div><div id="paoOptions" class="card" hidden><h2>Memorização pessoal</h2><label class="row"><input type="checkbox" id="paoEnabled"${st.paoEnabled ? " checked" : ""}> Mostrar fotos ao lado dos versículos</label><p class="muted small">Fotos locais, fora do backup do app. ${S.paoNumbers.size} números importados. Use fotos numeradas (1.jpg, 2.jpg…) ou um ZIP; para uma folha em grade, ajuste as linhas e colunas.</p><div class="row"><button id="paoAtlas" class="primary grow">Folha PAO 1–100</button><input type="file" id="paoAtlasFile" accept="image/*" hidden></div><div class="row" style="margin-top:8px"><button class="grow" id="paoImport">Fotos ou ZIP</button><button class="grow" id="paoGrid">Folha de imagens</button></div><input id="paoFiles" type="file" multiple accept="image/*,.zip" hidden><input id="paoSheetFile" type="file" accept="image/*" hidden></div>
  <p class="muted small" style="text-align:center">Polyglot Bible Studio · ${VERSION}</p>`;
  storageInfo();
  PGOffline.bind();
  $("#storTest").onclick = async () => {
    const o = $("#storTestOut"), t0 = performance.now(), ms = () => Math.round(performance.now() - t0) + " ms";
    o.textContent = "Testando…";
    try { await DB.test(); o.textContent = "Gravar/ler pequeno: OK (" + ms() + ")";
      const b = new Blob([new Uint8Array(2e6)]); const t1 = performance.now();
      await DB.put("kv", b, "_testblob"); await DB.del("kv", "_testblob");
      o.textContent += " · gravar 2 MB: OK (" + Math.round(performance.now() - t1) + " ms)";
    } catch (e) {
      o.innerHTML = "❌ Falhou depois de " + ms() + ": " + esc(e.message) + "<br>Testando um armazenamento novo…";
      try { await DB.probe(); o.innerHTML += `<br>✅ Um armazenamento novo funciona: o problema é só o atual (${esc(DB.name())}).<br><button id="storNew" class="primary" style="margin-top:6px">Começar com armazenamento novo</button><br><span class="muted">Os áudios e playlists do banco antigo não aparecem mais (hoje já não aparecem). Depois reimporte os zips e as playlists.</span>`;
        $("#storNew").onclick = () => { DB.switchToNew(); toast("Pronto. Reabrindo…", 2000); setTimeout(() => location.reload(), 800); };
      } catch (e2) { o.innerHTML += "<br>❌ Nem um armazenamento novo responde: o armazenamento do iPhone está travado. Reinicie o iPhone. Se continuar, apague o ícone do app da Tela de Início e adicione de novo pelo Safari."; }
    }
  };
  $("#sSize").oninput = e => { st.textSize = +e.target.value; saveSettings(); e.target.previousElementSibling.textContent = `Tamanho do texto: ${st.textSize}px`; };
  $("#sTr").onchange = e => { st.showTr = e.target.checked; saveSettings(); };
  $("#sAdv").onchange = e => { st.autoAdvance = e.target.checked; saveSettings(); };
  $("#sCarText").onchange = e => { st.carText = e.target.checked; saveSettings(); };
  $("#sColorMode").onchange = e => { const m = e.target.value; st.colors = m !== "none"; st.colorMode = m === "none" ? st.colorMode : m; saveSettings(); };
  $("#sAllLangs").onchange = e => { st.allLangs = e.target.checked; if (!st.allLangs && !["Greek", "Hebrew"].includes(st.lang)) st.lang = "Greek"; saveSettings(); render(); };
  v.querySelectorAll("[data-ed]").forEach(s => s.onchange = () => { st.editions[s.dataset.ed] = s.value; saveSettings(); });
  v.querySelectorAll("[data-col]").forEach(s => s.onchange = () => { st.collections[s.dataset.col] = s.value; saveSettings(); buildLib(); });
  v.querySelectorAll("[data-sync]").forEach(b => b.onclick = () => syncAll(b.dataset.sync));
  v.querySelectorAll("[data-rmaudio]").forEach(b => b.onclick = async () => {
    const lang = b.dataset.rmaudio, ids = S.tracks.filter(t => t.lang === lang).map(t => t.id);
    if (!confirm(`Apagar ${ids.length} áudios de ${LANG[lang].pt} deste iPhone? Os arquivos do iCloud não são afetados.`)) return;
    for (let i = 0; i < ids.length; i += 200) await DB.deleteTracks(ids.slice(i, i + 200));
    S.tracks = S.tracks.filter(t => t.lang !== lang); buildLib(); render();
  });
  v.querySelectorAll("[data-rmed]").forEach(b => b.onclick = async () => { if (!confirm("Apagar este texto do iPhone?")) return; await DB.del("editions", b.dataset.rmed); await loadUserEditions(); render(); });
  $("#sImpText").onclick = () => $("#pickText").click();
  $("#sExport").onclick = exportBackup;
  $("#sImport").onclick = () => $("#pickBackup").click();
  $("#paoSettings").onclick=()=>{$("#paoOptions").hidden=!$("#paoOptions").hidden;};
  $("#paoEnabled").onchange=e=>{st.paoEnabled=e.target.checked;saveSettings().catch(()=>toast("Não consegui salvar."));};
  $("#paoAtlas").onclick=()=>$("#paoAtlasFile").click();
  $("#paoAtlasFile").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)previewAtlas(f);};
  $("#paoImport").onclick=()=>$("#paoFiles").click();
  $("#paoGrid").onclick=()=>$("#paoSheetFile").click();
  $("#paoFiles").onchange=e=>{const fs=[...e.target.files];e.target.value="";if(fs.length)importPao(fs);};
  $("#paoSheetFile").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)paoGrid(f);};
  $("#sPhotos").onclick = () => $("#pickPhotos").click();
  $("#bbKey").onchange = e => { st.bbKey = e.target.value.trim(); saveSettings(); };
  $("#bbFind").onclick = () => { st.bbKey = $("#bbKey").value.trim(); saveSettings(); bbSearch(); };
  $("#sPhotosDir").onclick = () => $("#pickPhotosFolder").click();
  try { const e = await navigator.storage.estimate(); const el = $("#sStore"); if (el) el.textContent = `Espaço usado: ${(e.usage / 1e9).toFixed(2)} GB de ${(e.quota / 1e9).toFixed(0)} GB disponíveis para o app.`; } catch (e) {}
}

// ---------- Importar textos (NIV, LXX…) ----------
async function importText(file) {
  const raw = await file.text();
  let meta = {}, chapters = {};
  try { const j = JSON.parse(raw); chapters = j.chapters || {}; meta = j.meta || {}; } catch (e) {
    for (const line of raw.split(/\r?\n/)) {
      const l = line.trim(); if (!l) continue;
      let m = l.match(/^([1-4]?\s?\p{L}+\.?)\s*(\d+)[:.](\d+)[\t ]+(.+)$/u);
      if (m) { const c = Books.code(m[1]); if (c) { (chapters[c + "." + m[2]] = chapters[c + "." + m[2]] || {})[m[3]] = m[4]; continue; } }
      m = l.match(/^([1-4]?[A-Z]{2,3})\.(\d+)\.(\d+)[\t ]+(.+)$/);
      if (m) (chapters[m[1] + "." + m[2]] = chapters[m[1] + "." + m[2]] || {})[m[3]] = m[4];
    }
  }
  if (!Object.keys(chapters).length) { toast("Nenhum versículo reconhecido no arquivo."); return; }
  let lang = meta.language;
  if (lang === "Portuguese") { /* NVI: só usada como tradução do inglês */ }
  else if (!LANG[lang]) { const ans = prompt("Idioma do texto? (" + LANGS.map(l => l.pt).join(", ") + ")", "Inglês"); lang = (LANGS.find(l => l.pt.toLowerCase() === (ans || "").trim().toLowerCase()) || {}).id; if (!lang) { toast("Idioma não reconhecido."); return; } }
  const base = file.name.replace(/\.[^.]+$/, "");
  const id = /^[a-z]{3}_[a-z0-9]+$/.test(base) ? base : "user_" + lang.toLowerCase() + "_" + uid().slice(0, 5);
  const keys = Object.keys(chapters), hasNT = keys.some(k => Books.isNT(k.split(".")[0])), hasOT = keys.some(k => !Books.isNT(k.split(".")[0]));
  const index = {}; for (const [k, vs] of Object.entries(chapters)) index[k] = Math.max(...Object.keys(vs).filter(x => /^\d+$/.test(x)).map(Number));
  const name = meta.name || (id === "eng_niv" ? "NIV" : id === "grc_lxx" ? "Septuaginta (Rahlfs)" : base);
  await DB.put("editions", { id, lang, name, t: hasOT !== hasNT ? (hasNT ? "nt" : "ot") : null, index, chapters });
  delete S.texts[id];
  await loadUserEditions();
  toast(`Texto importado: ${name} (${keys.length} capítulos)`); render();
}
async function loadUserEditions() {
  const all = await DB.all("editions");
  S.userEditions = all.map(e => ({ id: e.id, lang: e.lang, name: e.name, t: e.t || undefined, index: e.index, user: true }));
}

// ---------- Capítulos lidos ✅ (por língua) ----------
S.readCh = {};
const isRead = (lang, key) => !!(S.readCh[lang] && S.readCh[lang][key]);
async function toggleRead(lang, key) {
  const m = S.readCh[lang] = S.readCh[lang] || {};
  if (m[key]) delete m[key]; else m[key] = Date.now();
  try { await DB.kvSet("readCh", S.readCh); } catch (e) { toast("Não consegui salvar a marca de lido."); }
  render();
}
function readBtn(lang, book, chapter) {
  const k = book + "." + chapter, on = isRead(lang, k);
  return `<button class="ghost readbtn${on ? " on" : ""}" onclick="toggleRead('${lang}','${k}')">${on ? "✅ Lido" : "◻︎ Marcar lido"}</button>`;
}
async function exportBackup() {
  const data = { version: 1, created: new Date().toISOString(), settings: { ...S.settings, paoEnabled:false }, playlists: S.playlists, marks: S.marks, readCh: S.readCh,
    manual: S.tracks.filter(t => t.manual).map(t => ({ name: t.name, size: t.size, lang: t.lang, manual: t.manual })) };
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
  const file = new File([blob], "polyglot-backup.json", { type: "application/json" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: "Backup Polyglot" }); return; } catch (e) {} }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "polyglot-backup.json"; a.click();
}
async function importBackup(file) {
  try {
    const d = JSON.parse(await file.text());
    if (d.settings) S.settings = { ...S.settings, ...d.settings, paoEnabled:S.settings.paoEnabled === true };
    if (d.playlists) S.playlists = d.playlists;
    if (d.marks) S.marks = d.marks;
    if (d.readCh) { for (const [l, m] of Object.entries(d.readCh)) S.readCh[l] = { ...(S.readCh[l] || {}), ...m }; await DB.kvSet("readCh", S.readCh); }
    for (const m of d.manual || []) { const t = S.tracks.find(x => x.name === m.name && x.size === m.size && x.lang === m.lang); if (t) { t.manual = m.manual; await DB.put("tracks", t); } }
    await saveSettings(); await savePlaylists(); await saveMarks(); buildLib(); toast("Backup restaurado."); render();
  } catch (e) { toast("Arquivo de backup inválido."); }
}

// ---------- Modo carro ----------
let wakeLock = null;
async function openCar() {
  $("#car").hidden = false; renderCar();
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch (e) {}
}
function closeCar() { $("#car").hidden = true; try { wakeLock && wakeLock.release(); } catch (e) {} wakeLock = null; }
function renderCar() {
  const c = $("#car"); if (c.hidden) return;
  const p = P.passage;
  let vt = "";
  if (p && S.settings.carText) {
    const ed = editionFor(p.lang, p.book), vv = versesOf(ed, p.book + "." + p.chapter);
    const t = vv && vv.find(x => x[0] === P.verse); vt = t ? t[1] : "";
  }
  const reps = S.settings.repeats;
  c.innerHTML = `
    <div class="carTop"><span>${p ? esc(LANG[p.lang].pt) : ""}${reps !== 1 ? ` · <span style="color:var(--orange)">${P.repeatCount + 1}/${reps || "∞"}</span>` : ""}</span><button onclick="closeCar()">✕</button></div>
    <div class="carRef"><div class="r">${esc(curRef())}</div>${vt ? `<div class="vt${p && LANG[p.lang].rtl ? " rtl" : ""}">${esc(vt)}</div>` : ""}</div>
    <div class="carBtns"><button onclick="stepVerse(-1)">⏮</button><button class="play" onclick="toggle()">${!audio.paused || P.gapTimer ? "❚❚" : "▶︎"}</button><button onclick="stepVerse(1)">⏭</button></div>
    ${speedBar("speed","Velocidade")}
    <div class="carSmall"><button onclick="stepChapter(-1)">Cap. ←</button><button onclick="cycleRepeat()">🔁 ${reps === 0 ? "∞" : reps + "×"}</button><button onclick="toggleMode()">${S.settings.mode === "chapter" ? "Capítulo" : S.settings.mode === "verse" ? "Versículo" : "Trecho"}</button><button onclick="stepChapter(1)">Cap. →</button></div>`;
}
function cycleRepeat() { const o = [1, 3, 5, 10, 0]; S.settings.repeats = o[(o.indexOf(S.settings.repeats) + 1) % o.length]; P.repeatCount = 0; saveSettings(); renderCar(); renderControls(); }
function toggleMode() { setMode(S.settings.mode === "chapter" ? "verse" : "chapter"); setTimeout(renderCar, 300); }


// ---------- Vocabulário pessoal e imagens PAO (somente neste aparelho) ----------
const vocabLocale = { Greek: "el-GR", Hebrew: "he-IL", Latin: "la", German: "de-DE", French: "fr-FR", Spanish: "es-ES", English: "en-US" };
const vocabText = tok => tok.replace(/^[^\p{L}\p{M}]+|[^\p{L}\p{M}]+$/gu, "");
function vocabTokens(text, heb) { return (String(text).match(heb ? /[^\s־]+־?/g : /\S+/g) || []); }
function vocabSpan(tok, index, attrs = "", cls = "") {
  return vocabText(tok) ? '<span class="w vocab-word'+cls+'" role="button" tabindex="0" data-windex="'+index+'"'+attrs+'>'+esc(tok)+'</span>' : esc(tok);
}
function vocabWords(text, heb, form) {
  let i = 0;
  return String(text).replace(heb ? /[^\s־]+־?|\s+/g : /\S+|\s+/g, tok => /^\s+$/.test(tok) ? tok :
    vocabSpan(tok, i++, "", form && vocabText(tok) === vocabText(form) ? " study" : ""));
}
const officialId = lang => "vocab-official-" + lang;
function vocabLists() {
  const lists = S.playlists.filter(p => p.kind === "vocabulary");
  const official = LANGS.map(({id, pt}) => {
    const key = officialId(id);
    let list = lists.find(l => l.id === key);
    if (!list) {
      list = {id:key, kind:"vocabulary", items:[]};
      S.playlists.push(list);
    }
    list.officialLang = id;
    list.name = "Palavras de " + pt;
    return list;
  });
  return [...official, ...lists.filter(l => !official.includes(l))];
}
function vocabDay(now = new Date()) {
  return [now.getFullYear(), now.getMonth()+1, now.getDate()].join("-");
}
function dailyWords(lang, day = vocabDay()) {
  const record = S.playlists.find(p => p.id === officialId(lang))?.dailyWords;
  return record?.day === day ? record.count : 0;
}
function dailyLabel(lang) {
  const n = dailyWords(lang);
  return LANG[lang].pt + " · Hoje: " + n + (n === 1 ? " palavra" : " palavras");
}
function dailyBadge(lang) {
  return '<div class="small" style="margin-top:5px;font-weight:600" aria-live="polite" data-daily-lang="'+esc(lang)+'">'+esc(dailyLabel(lang))+'</div>';
}
function refreshDailyWords() {
  document.querySelectorAll("[data-daily-lang]").forEach(el => {
    const label = dailyLabel(el.dataset.dailyLang);
    if (el.textContent !== label) el.textContent = label;
  });
}
let dailyTimer;
function scheduleDailyWords() {
  clearTimeout(dailyTimer);
  refreshDailyWords();
  const now = new Date(), tomorrow = new Date(now);
  tomorrow.setHours(24,0,0,0);
  dailyTimer = setTimeout(scheduleDailyWords, tomorrow - now + 50);
}
document.addEventListener("visibilitychange", scheduleDailyWords);
window.addEventListener("pageshow", scheduleDailyWords);
scheduleDailyWords();
function vocabTargets(lang) {
  return vocabLists().filter(l => !l.officialLang || l.officialLang === lang);
}
function moveButtons(p) {
  if (p.officialLang) return "";
  return LANGS.map(({id,pt}) => {
    const count = p.items.filter(it => it.lang === id).length;
    return count ? '<button class="small" data-move-lang="'+id+'">Mover para Palavras de '+esc(pt)+' ('+count+')</button>' : "";
  }).join("");
}
async function moveVocabulary(p, lang) {
  const dest = vocabLists().find(l => l.officialLang === lang);
  if (!dest || p.officialLang) return;
  const items = p.items.filter(it => it.lang === lang);
  if (!items.length || !confirm('Mover '+items.length+' de “'+p.name+'” para “'+dest.name+'”? As demais palavras ficam onde estão.')) return;
  const original = p.items, previous = dest.items;
  stopVocab();
  p.items = original.filter(it => it.lang !== lang);
  dest.items = previous.concat(items);
  try { await savePlaylists(); }
  catch (err) {
    p.items = original; dest.items = previous;
    toast("Não consegui salvar a mudança."); return;
  }
  S.openPl = dest.id;
  render();
  toast(items.length+" em "+dest.name);
}
let vocabSpeaking = 0;
function stopVocab() { vocabSpeaking++; if (window.speechSynthesis) window.speechSynthesis.cancel(); }
function vocabSpeak(items, loop = false) {
  stopVocab(); pause();
  if (!items.length) return;
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { toast("Pronúncia indisponível neste navegador."); return; }
  const token = vocabSpeaking, syn = window.speechSynthesis;
  function speakItem(i, phase) {
    if (token !== vocabSpeaking) return;
    if (i >= items.length) { if (loop) i = 0; else { toast("Fim do vocabulário."); return; } }
    const it = items[i], text = phase === 2 ? (BOOK_INFO[it.book]?.en || it.book) + " chapter " + it.chapter + ", verse " + it.start : phase === 1 ? (it.translation || "") : it.word, locale = phase ? "en-US" : vocabLocale[it.lang];
    if (!text) { speakItem(phase === 2 ? i + 1 : i, phase === 2 ? 0 : phase + 1); return; }
    const available = syn.getVoices(), voices = navigator.onLine ? available : available.filter(v => v.localService), voice = voices.find(v => v.lang.toLowerCase().replace("_","-") === locale.toLowerCase()) || voices.find(v => v.lang.toLowerCase().split(/[-_]/)[0] === locale.toLowerCase().split("-")[0]);
    if (!voice && (available.length || !navigator.onLine)) { stopVocab(); toast("Voz não instalada para " + locale + ". Confira os ajustes de voz do aparelho.", 5000); return; }
    const u = new SpeechSynthesisUtterance(text); u.lang = locale; u.rate = (phase ? 0.9 : 0.75) * selectedSpeed("vocabSpeed");
    if (voice) u.voice = voice;
    u.onend = () => { if (token === vocabSpeaking) speakItem(phase === 2 ? i + 1 : i, phase === 2 ? 0 : phase + 1); };
    u.onerror = () => { if (token === vocabSpeaking) toast("Não consegui gerar a voz de " + locale + ".", 5000); };
    syn.speak(u);
  }
  speakItem(0, 0);
}
async function vocabSuggestion(it, indexes) {
  if (it.lang === "English") return it.word;
  const id = it.edition;
  let target, al;
  if (id === "grc_sblgnt" || id === "heb_wlc") { target = "eng_bsb"; al = alignFor(it.book); if (!al && S.align[it.book] instanceof Promise) { await S.align[it.book]; al = S.align[it.book]; } }
  else if (PAIRS[id] && PAIRS[id].startsWith("eng_")) { target = PAIRS[id]; al = align2For(id, it.book); const k = id+"/"+it.book; if (!al && S.align2[k] instanceof Promise) { await S.align2[k]; al = S.align2[k]; } }
  const row = al && al[it.chapter] && al[it.chapter][it.start];
  if (!target || !row) return "";
  await loadEdition(target);
  const [sg, eg, ref] = row, groups = new Set(indexes.map(i => sg[i]).filter(Boolean));
  const t = S.texts[target]?.[it.book+"."+(ref ? ref[0] : it.chapter)]?.[ref ? ref[1] : it.start];
  if (!t || !groups.size) return "";
  const words = t.match(/[\p{L}\p{N}’'][\p{L}\p{N}’'-]*/gu) || [];
  if (words.length !== eg.length) return "";
  return words.filter((w,i) => groups.has(eg[i])).join(" ");
}
function openVocabWord(n, index, p) {
  const ed = editionFor(p.lang,p.book), t = S.texts[ed?.id]?.[p.book+"."+p.chapter]?.[n]; if (!t) return;
  const toks = vocabTokens(t, ed.id === "heb_wlc"), word = vocabText(toks[index] || ""); if (!word) return;
  pause(); stopVocab();
  const sh = $("#sheet"); sh.hidden = false;
  let destination = officialId(p.lang);
  let selected = [index], request = 0, changed = false, edited = "";
  const item = () => ({ lang:p.lang, book:p.book, chapter:p.chapter, start:n, end:n, edition:ed.id, word:selected.map(i=>vocabText(toks[i])).join(" "), translation:"", indexes:[...selected] });
  const label = () => Ref.label({book:p.book,chapter:p.chapter,verse:n});
  function draw() {
    const it = item(), lists = vocabTargets(p.lang), preferred = destination;
    sh.innerHTML = '<div class="panel"><h2>Vocabulário · '+esc(label())+'</h2><div class="vocab-original" dir="auto">'+esc(it.word)+'</div>'+
      '<div class="row" style="flex-wrap:wrap;margin:8px 0"><button id="vPrev">+ Palavra anterior</button><button id="vNext">+ Próxima palavra</button><button id="vReset">Só esta palavra</button></div>'+
      '<label class="label" for="vTranslation">Tradução em inglês (editável)</label><input id="vTranslation" type="text" autocomplete="off" placeholder="Digite ou corrija a tradução"><div class="muted small" id="vSuggest"></div>'+
      '<div class="row" style="margin-top:10px"><button id="vListen">🔊 Ouvir</button><button id="vNew">+ Criar playlist</button></div>'+
      speedBar("vocabSpeed","Velocidade")+
      (lists.length ? '<label class="label" for="vList">Minha playlist</label><select id="vList">'+lists.map(l=>'<option value="'+esc(l.id)+'"'+(l.id===preferred?' selected':'')+'>'+esc(l.name)+(l.officialLang?' · Oficial':' · Pessoal')+'</option>').join("")+'</select>' : '<p class="muted small">Crie sua primeira playlist de palavras.</p>')+
      '<div class="row" style="margin-top:12px"><button class="primary grow" id="vAdd" '+(lists.length?'':'disabled')+'>+ Adicionar à playlist</button><button id="vClose">Fechar</button></div></div>';
    $("#vList").onchange = e => { destination = e.target.value; };
    const input = $("#vTranslation"); input.value=edited;
    input.oninput=()=>{ changed=true; edited=input.value; };
    const ticket=++request;
    $("#vSuggest").textContent=changed?"":"Buscando tradução no texto alinhado…";
    if (!changed) vocabSuggestion(it,selected).then(s=>{ if(ticket!==request || !input.isConnected || changed)return; input.value=edited=s; $("#vSuggest").textContent=s?"Sugestão do texto bíblico alinhado; confira e edite.":"Sem tradução alinhada para esta palavra. Digite em inglês."; }).catch(()=>{if(input.isConnected && ticket===request)$("#vSuggest").textContent="Sem tradução disponível; digite em inglês.";});
    $("#vPrev").disabled=selected.length>=3||selected[0]===0;
    $("#vNext").disabled=selected.length>=3||selected.at(-1)>=toks.length-1;
    const reset=()=>{changed=false; edited=""; draw();};
    $("#vPrev").onclick=()=>{selected.unshift(selected[0]-1);reset();};
    $("#vNext").onclick=()=>{selected.push(selected.at(-1)+1);reset();};
    $("#vReset").onclick=()=>{selected=[index];reset();};
    $("#vListen").onclick=()=>vocabSpeak([{...it,translation:input.value.trim()}]);
    $("#vClose").onclick=()=>{request++;stopVocab();hideProgress();};
    $("#vNew").onclick=async()=>{const name=prompt("Nome da playlist de vocabulário:");if(!name?.trim())return; const pl={id:uid(),name:name.trim(),kind:"vocabulary",items:[]};S.playlists.push(pl);try{await savePlaylists();destination=pl.id;draw();}catch(e){toast("Não consegui salvar a playlist.");}};
    $("#vAdd").onclick=async()=>{const pl=vocabTargets(p.lang).find(l=>l.id===$("#vList").value); if(!pl)return;
      const entry={...item(),translation:input.value.trim()}; if(pl.items.some(x=>x.edition===entry.edition&&x.book===entry.book&&x.chapter===entry.chapter&&x.start===entry.start&&JSON.stringify(x.indexes)===JSON.stringify(entry.indexes))){toast("Esta palavra já está na playlist.");return;}
      const button = $("#vAdd");
      if (button.disabled) return;
      button.disabled = true;
      const official = vocabLists().find(l => l.officialLang === entry.lang);
      const previous = official.dailyWords, day = vocabDay();
      const count = entry.word.trim().split(/\s+/).filter(Boolean).length;
      official.dailyWords = { day, count: dailyWords(entry.lang, day) + count };
      pl.items.push(entry);
      try { await savePlaylists(); }
      catch(e) {
        pl.items = pl.items.filter(it => it !== entry);
        official.dailyWords = previous;
        button.disabled = false;
        refreshDailyWords();
        toast("Não consegui salvar a palavra."); return;
      }
      request++;stopVocab();hideProgress();refreshDailyWords();toast("Adicionado a "+pl.name);
    };
  }
  draw();
}
function vocabClick(e) {
  const w=e.target.closest?.("[data-windex]"); if(!w||S.tab!=="study"||!S.view)return;
  const holder=w.closest("[data-v]"); if(!holder)return;
  e.preventDefault(); e.stopPropagation(); openVocabWord(+holder.dataset.v,+w.dataset.windex,{...S.view});
}
function vocabCard(p) {
  const open=S.openPl===p.id;
  return '<details class="card pl vocab-pl" data-vpl="'+esc(p.id)+'" '+(open?'open':'')+'><summary class="row"><div class="grow"><b>'+esc(p.name)+'</b><div class="muted small">'+p.items.length+' itens · '+(p.officialLang?'Oficial':'Pessoal')+'</div>'+(p.officialLang?dailyBadge(p.officialLang):'')+'</div><button class="primary" data-vplay="'+esc(p.id)+'">▶︎</button><button data-vstop>■</button></summary>'+speedBar("vocabSpeed","Velocidade")+'<div class="vocab-list">'+p.items.map((it,i)=>'<div class="vocab-entry"><div class="row"><div class="grow"><div class="muted small">'+esc(Ref.label({book:it.book,chapter:it.chapter,verse:it.start}))+paoHtml(it.start)+' · '+esc(LANG[it.lang]?.pt||it.lang)+'</div><div class="vocab-original" dir="auto">'+esc(it.word)+'</div><div class="vocab-translation">'+esc(it.translation||"Sem tradução")+'</div></div><button data-vlisten="'+i+'">🔊</button><button data-vedit="'+i+'">✏️</button><button data-vdelete="'+i+'">✕</button></div></div>').join("")+(p.items.length?"":'<p class="muted">Toque nas palavras na Bíblia para adicioná-las.</p>')+'</div><div class="row"><label class="grow small"><input type="checkbox" data-vloop '+(p.loop?'checked':'')+'> Repetir playlist</label>'+(p.officialLang?'':'<button data-vrename>Renomear</button><button data-vremove>Apagar</button>')+'</div>'+moveButtons(p)+'</details>';
}
function bindVocabCards(v) {
  v.querySelectorAll("[data-vpl]").forEach(d=>{
    const p=vocabLists().find(x=>x.id===d.dataset.vpl);if(!p)return;
    d.addEventListener("toggle",()=>{if(d.open){S.openPl=p.id;hydratePao(d);}});
    d.querySelector("[data-vplay]").onclick=e=>{e.preventDefault();e.stopPropagation();vocabSpeak([...p.items],p.loop);};
    d.querySelector("[data-vstop]").onclick=e=>{e.preventDefault();e.stopPropagation();stopVocab();};
    d.querySelectorAll("[data-vlisten]").forEach(b=>b.onclick=()=>vocabSpeak([p.items[+b.dataset.vlisten]]));
    d.querySelectorAll("[data-vedit]").forEach(b=>b.onclick=async()=>{const it=p.items[+b.dataset.vedit], t=prompt("Tradução em inglês:",it.translation);if(t===null)return;const old=it.translation;it.translation=t.trim();try{await savePlaylists();S.openPl=p.id;render();}catch(e){it.translation=old;toast("Não consegui salvar.");}});
    d.querySelectorAll("[data-vdelete]").forEach(b=>b.onclick=async()=>{const i=+b.dataset.vdelete,removed=p.items.splice(i,1);try{await savePlaylists();S.openPl=p.id;render();}catch(e){p.items.splice(i,0,...removed);toast("Não consegui salvar.");}});
    d.querySelector("[data-vloop]").onchange=e=>{p.loop=e.target.checked;savePlaylists().catch(()=>toast("Não consegui salvar."));};
    if (p.officialLang) return;
    d.querySelectorAll("[data-move-lang]").forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { await moveVocabulary(p, b.dataset.moveLang); } finally { b.disabled = false; }
    });
    d.querySelector("[data-vrename]").onclick=()=>{const n=prompt("Novo nome:",p.name);if(n?.trim()){p.name=n.trim();savePlaylists().then(render).catch(()=>toast("Não consegui salvar."));}};
    d.querySelector("[data-vremove]").onclick=()=>{if(!confirm("Apagar a playlist "+p.name+"?"))return;stopVocab();(S.deletedPl ||= new Set()).add(p.id);S.playlists=S.playlists.filter(x=>x!==p);savePlaylists().then(render).catch(()=>toast("Não consegui salvar."));};
  });
}
S.paoNumbers=new Set(); S.paoUrls={};
function verseNumber(n) {
  const photo = paoHtml(n), number = '<span class="n">'+esc(n)+'</span>';
  return photo ? '<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:2px;margin-inline-end:4px">'+number+photo+'</span>' : number;
}
function paoHtml(n) { return S.settings.paoEnabled === true && S.paoNumbers.has(+n) ? '<span style="display:inline-block;vertical-align:middle;line-height:0;margin-inline:2px" data-pao="'+(+n)+'" aria-label="Imagem pessoal do versículo '+(+n)+'"></span>' : ""; }
async function hydratePao(root=document) {
  for(const box of root.querySelectorAll("[data-pao]")) {
    const n=+box.dataset.pao;if(box.querySelector("img"))continue;
    try {let u=S.paoUrls[n];if(!u){const b=await DB.get("blobs","pao:"+n);if(!b)continue;u=S.paoUrls[n] ||= URL.createObjectURL(b);}
      if(!box.isConnected||!S.settings.paoEnabled)continue;const img=document.createElement("img");img.src=u;img.style.cssText="display:block;width:33px;height:35px;object-fit:contain;border-radius:5px";img.alt="Imagem "+n;img.loading="lazy";box.replaceChildren(img);
    }catch(e){}
  }
}
async function storePao(n,b) {
  await DB.put("blobs",b,"pao:"+n);if(S.paoUrls[n]){URL.revokeObjectURL(S.paoUrls[n]);delete S.paoUrls[n];}S.paoNumbers.add(n);
}
async function importPao(files) {
  let count=0,bad=0; const items=[];
  for(const f of files) {
    try{if(/\.zip$/i.test(f.name)){for(const en of await Zip.list(f))if(IMG_RE.test(en.name))items.push({name:en.name.split("/").pop(),get:async()=>new File([await Zip.read(f,en)],en.name)});}
    else items.push({name:f.name,get:async()=>f});}catch(e){bad++;}
  }
  for(const it of items){const match=it.name.match(/^0*(\d{1,3})\.(?:jpe?g|png|webp|gif|heic|heif)$/i);if(!match||+match[1]>999){bad++;continue;}try{await storePao(+match[1],await shrinkImage(await it.get()));count++;}catch(e){bad++;}}
  try{await DB.kvSet("paoNumbers",[...S.paoNumbers]);if(count){S.settings.paoEnabled=true;await saveSettings();}}catch(e){toast("Não consegui salvar o índice das fotos.");return;}
  render();toast(count+" fotos PAO importadas"+(bad?" · "+bad+" não reconhecidas (use nomes como 1.jpg)":"")+".",5000);
}
// Modelo em quatro blocos de 25, com a primeira linha de cada coluna embaixo.
function atlasRect(n,w,h) {
  const block=Math.floor((n-1)/25), i=(n-1)%25;
  const col=(block>=2?5:0)+Math.floor(i/5);
  const row=4-i%5, upper=block===1||block===2;
  const x=[140,237,332,431,534,675,774,872,965,1060][col];
  const y=(upper?[61,108,154,201,247]:[312,360,406,452,498])[row];
  const height=(upper?[46,45,46,45,46]:[47,45,45,45,47])[row];
  const width=[46,46,45,43,46,48,45,44,47,48][col];
  return [x*w/1170,y*h/684,width*w/1170,height*h/684];
}
async function previewAtlas(file) {
  const url=URL.createObjectURL(file), img=new Image();
  try { img.src=url; await img.decode(); }
  catch(e){toast("Não consegui abrir a folha. Use PNG ou JPEG.");return;}
  finally {URL.revokeObjectURL(url);}
  const w=img.naturalWidth,h=img.naturalHeight;
  if(Math.abs(w/h-1170/684)>0.035){toast("Selecione a folha completa de 1 a 100, com margens e a linha das centenas.",6000);return;}
  const sh=$("#sheet");sh.hidden=false;
  sh.innerHTML=`<div class="panel"><h2>Conferir fotos de 1 a 100</h2>
    <p class="small">Confira os recortes antes de salvar. As fotos com esses números serão substituídas neste aparelho. A linha de centenas fica de fora.</p>
    <div id="atlasPreview" style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;max-height:48vh;overflow:auto"></div>
    <div class="row" style="margin-top:12px"><button class="primary grow" id="atlasSave">Salvar e ativar</button><button id="atlasClose">Cancelar</button></div></div>`;
  const grid=$("#atlasPreview"), save=$("#atlasSave"), cancel=$("#atlasClose"), cells=[];
  cancel.onclick=()=>hideProgress();
  for(let n=1;n<=100;n++){
    const box=document.createElement("div"), canvas=document.createElement("canvas");
    const rect=atlasRect(n,w,h), scale=Math.min(1,180/Math.max(rect[2],rect[3]));
    canvas.width=Math.max(1,Math.round(rect[2]*scale));canvas.height=Math.max(1,Math.round(rect[3]*scale));
    canvas.getContext("2d").drawImage(img,...rect,0,0,canvas.width,canvas.height);
    canvas.style.cssText="display:block;width:100%;height:48px;object-fit:contain;background:white;border-radius:5px";
    box.style.textAlign="center";box.append(canvas,String(n));grid.append(box);cells.push(canvas);
  }
  save.onclick=async()=>{
    save.disabled=cancel.disabled=true;
    let count=0;
    try {
      for(const canvas of cells){
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
        if(!blob)throw Error("recorte");
        await storePao(count+1,blob);count++;save.textContent=count+" / 100";
      }
      await DB.kvSet("paoNumbers",[...S.paoNumbers]);
      const before=S.settings.paoEnabled;
      S.settings.paoEnabled=true;
      try{await saveSettings();}catch(e){S.settings.paoEnabled=before;throw e;}
      toast("100 fotos salvas. Exibição ativada neste aparelho.");
    }catch(e){
      await DB.kvSet("paoNumbers",[...S.paoNumbers]).catch(()=>{});
      toast("Falha ao salvar. Fotos gravadas: "+count+" de 100. Confira os ajustes e tente novamente.",6000);
    }finally{hideProgress();render();}
  };
}
function paoGrid(file) {
  const url=URL.createObjectURL(file), sh=$("#sheet");sh.hidden=false;
  sh.innerHTML='<div class="panel"><h2>Importar folha de imagens PAO</h2><p class="muted small">Ajuste as linhas e colunas até a grade corresponder à folha. A numeração segue da esquerda para a direita, de cima para baixo.</p><div class="pao-grid-preview"><img id="paoSheet" src="'+url+'"><div id="paoOverlay"></div></div><div class="row"><label class="grow">Primeiro número<input id="paoFirst" type="number" min="0" max="999" value="0"></label><label class="grow">Colunas<input id="paoCols" type="number" min="1" max="30" value="10"></label><label class="grow">Linhas<input id="paoRows" type="number" min="1" max="30" value="10"></label></div><div class="row" style="margin-top:10px"><button class="primary grow" id="paoCrop">Importar recortes</button><button id="paoCancel">Cancelar</button></div></div>';
  const img=$("#paoSheet"), overlay=$("#paoOverlay"); const val=(id,min,max)=>Math.max(min,Math.min(max,Math.trunc(+$(id).value||min)));
  const preview=()=>{const c=val("#paoCols",1,30),r=val("#paoRows",1,30),start=val("#paoFirst",0,999);overlay.style.gridTemplateColumns='repeat('+c+', 1fr)';overlay.style.gridTemplateRows='repeat('+r+', 1fr)';overlay.innerHTML=Array.from({length:c*r},(_,i)=>'<span>'+(start+i)+'</span>').join("");};
  ["#paoCols","#paoRows","#paoFirst"].forEach(id=>$(id).oninput=preview);preview();
  $("#paoCancel").onclick=()=>{URL.revokeObjectURL(url);hideProgress();};
  $("#paoCrop").onclick=async()=>{if(!img.complete||!img.naturalWidth){toast("Aguarde a imagem carregar.");return;}const c=val("#paoCols",1,30),r=val("#paoRows",1,30),start=val("#paoFirst",0,999);if(start+c*r>1000){toast("A numeração passa de 999.");return;}
    if(!confirm("Importar "+c*r+" imagens numeradas de "+start+" a "+(start+c*r-1)+"? As imagens com os mesmos números serão substituídas."))return;
    $("#paoCrop").disabled=true;let count=0;
    const canvas=document.createElement("canvas"), w=img.naturalWidth/c,h=img.naturalHeight/r,scale=Math.min(1,500/Math.max(w,h)); canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));const ctx=canvas.getContext("2d");
    try{for(let i=0;i<c*r;i++){ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,(i%c)*w,Math.floor(i/c)*h,w,h,0,0,canvas.width,canvas.height);const b=await new Promise(res=>canvas.toBlob(res,"image/jpeg",.9));if(!b)throw Error("recorte inválido");await storePao(start+i,b);count++;}await DB.kvSet("paoNumbers",[...S.paoNumbers]);S.settings.paoEnabled=true;await saveSettings();toast(count+" imagens PAO importadas.");}catch(e){await DB.kvSet("paoNumbers",[...S.paoNumbers]).catch(()=>{});toast("Importação parcial: "+count+" imagens.");}finally{URL.revokeObjectURL(url);hideProgress();render();}
  };
}

// ---------- Início ----------
async function boot() {
  document.querySelectorAll("#tabs button").forEach(b => b.onclick = () => setTab(b.dataset.tab));
  $("#view").addEventListener("click",vocabClick,true);
  $("#view").addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-windex]"))vocabClick(e);});
  $("#pickFiles").onchange = e => { importFiles(e.target.files, S.importLang || S.settings.lang); e.target.value = ""; };
  $("#pickFolder").onchange = e => { importFiles(e.target.files, S.importLang || S.settings.lang); e.target.value = ""; };
  $("#pickText").onchange = e => { if (e.target.files[0]) importText(e.target.files[0]); e.target.value = ""; };
  $("#pickPlaylists").onchange = e => { const f = e.target.files[0]; if (f) { toast("Lendo " + f.name + "…", 3000); importPlaylists(f); } e.target.value = ""; };
  $("#pickPhotos").onchange = e => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) importPhotos(fs); };
  $("#pickPhotosFolder").onchange = e => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) { toast(fs.length + " arquivos na pasta…", 3000); importPhotos(fs); } };
  $("#pickBackup").onchange = e => { if (e.target.files[0]) importBackup(e.target.files[0]); e.target.value = ""; };
  $("#sheet").addEventListener("click", e => { if (e.target.id === "sheet" && !$("#sheet .bar")) hideProgress(); });
  // os textos não dependem do armazenamento: carregam em paralelo, mesmo se o IndexedDB travar
  const idxP = Promise.all(["texts/index.json", "texts/difficulty.json", "texts/verse_times_auto.json"].map(u => fetch(u).then(r => r.json()).catch(() => ({}))))
    .then(([idx, diff, auto]) => { S.index = idx; S.difficulty = diff; S.autoTimes = auto; render(); });
  try {
    const [settings, playlists, marks, tracks] = await Promise.all([DB.kvGet("settings"), DB.kvGet("playlists"), DB.kvGet("marks"), DB.all("tracks")]);
    if (settings) S.settings = { ...S.settings, ...settings };
    if (!S.settings.langsV2) { S.settings.allLangs = true; S.settings.langsV2 = true; saveSettings(); }
    if (!S.settings.allLangs && !["Greek", "Hebrew"].includes(S.settings.lang)) S.settings.lang = "Greek";
    S.playlists = playlists || []; S.marks = marks || []; if (Array.isArray(S.marks)) S.marks = {};
    S.tracks = tracks || [];
    try { S.photos = new Set((await DB.kvGet("photos")) || []); } catch (e) {}
    try { S.paoNumbers = new Set((await DB.kvGet("paoNumbers")) || []); } catch (e) {}
    try { S.readCh = (await DB.kvGet("readCh")) || {}; } catch (e) {}
    // os nomes são relidos a cada abertura: melhorias do leitor valem para áudios já importados
    for (const t of S.tracks) t.ref = Ref.fromPath(t.path || t.name);
    await loadUserEditions();
    try { await DB.test(); } catch (e) { S.storageFailed = true; toast("⚠️ O armazenamento do iPhone não está gravando (" + e.message + "). Feche o app pelo seletor de apps e abra de novo.", 12000); }
  } catch (e) { S.storageFailed = true; toast("Erro ao abrir o armazenamento: " + e.message + ". Feche e abra o app.", 8000); }
  try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) navigator.storage.persist(); } catch (e) {}
  buildLib();
  setTab("study");
  await idxP; render();
  loadBuiltinPlaylists();
  // web 5.0: traz playlists, estrelas, ajustes, textos e fotos do armazenamento antigo (uma vez)
  if (DB.migrateFromIDB) DB.migrateFromIDB().then(n => {
    if (!n || n.pending) return;
    const tot = n.kv + n.playlists + n.editions + n.photos; if (!tot) return;
    toast(`Armazenamento novo: trouxe ${n.playlists} playlists, ${n.editions} textos e ${n.photos} fotos do antigo. Reabrindo…`, 4000);
    setTimeout(() => { if (audio.paused) location.reload(); }, 3500);
  }).catch(() => {});
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => r.update()).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloaded || !audio.paused) return; reloaded = true; location.reload(); });
  }
}
boot();
