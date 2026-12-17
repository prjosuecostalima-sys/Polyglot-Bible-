// Sincronização de versículos em áudios de capítulo inteiro (mesmo método de tools/align.py).
// Pausas no áudio = candidatos; programação dinâmica escolhe um por versículo, com a duração
// de cada versículo proporcional ao número de letras do texto.
'use strict';

const Align = (() => {
  const FRAME = 0.01;
  const letters = s => (s.match(/\p{L}/gu) || []).length;

  async function decode(blob) {
    const buf = await blob.arrayBuffer();
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new Ctx(1, 1, 8000);
    const audio = await new Promise((res, rej) => {
      const p = ctx.decodeAudioData(buf, res, rej);
      if (p && p.then) p.then(res, rej);
    });
    return { x: audio.getChannelData(0), sr: audio.sampleRate, duration: audio.duration };
  }

  function energyDb(x, sr) {
    const n = Math.round(sr * FRAME), m = Math.floor(x.length / n);
    const db = new Float32Array(m);
    for (let i = 0; i < m; i++) {
      let s = 0; for (let j = i * n, e = j + n; j < e; j++) s += x[j] * x[j];
      db[i] = 10 * Math.log10(s / n + 1e-10);
    }
    const out = new Float32Array(m);
    for (let i = 0; i < m; i++) { let s = 0, c = 0; for (let k = i - 2; k <= i + 2; k++) if (k >= 0 && k < m) { s += db[k]; c++; } out[i] = s / c; }
    return out;
  }

  function percentile(arr, p) {
    const a = Float32Array.from(arr).sort(); const i = (a.length - 1) * p / 100;
    const lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo);
  }

  function findPauses(db, minLen = 0.12) {
    const lo = percentile(db, 8), hi = percentile(db, 90), thr = lo + 0.30 * (hi - lo);
    let first = -1, last = -1;
    for (let i = 0; i < db.length; i++) if (db[i] >= thr) { if (first < 0) first = i; last = i; }
    if (first < 0) return { pauses: [], onset: 0, offset: db.length * FRAME };
    const onset = first * FRAME, offset = (last + 1) * FRAME, pauses = [];
    let i = 0;
    while (i < db.length) {
      if (db[i] < thr) {
        let j = i, sum = 0; while (j < db.length && db[j] < thr) { sum += db[j]; j++; }
        const dur = (j - i) * FRAME;
        if (dur >= minLen && i * FRAME > onset && j * FRAME < offset) {
          const depth = (thr - sum / (j - i)) / Math.max(hi - lo, 1e-6);
          pauses.push({ end: j * FRAME, dur, depth });
        }
        i = j;
      } else i++;
    }
    return { pauses, onset, offset };
  }

  function dp(t, strength, offset, L, rate, o = {}, fixed = null) {
    const p0 = o.p0 ?? 0.2, wl = o.wLen ?? 4, wp = o.wPause ?? 0.75, introMax = o.introMax ?? 14, introCost = o.introCost ?? 0.6;
    const N = L.length, M = t.length, INF = 1e18;
    const exp = L.map(l => rate * l + p0);
    const reward = strength.map(s => -wp * Math.min(s, 1.5));
    let prev = new Float64Array(M).fill(INF);
    const back = [];
    const ok = (k, j) => !fixed || fixed[k] < 0 || fixed[k] === j;
    for (let j = 0; j < M; j++) if ((t[j] <= t[0] + introMax || (fixed && fixed[0] === j)) && ok(0, j)) prev[j] = j === 0 ? 0 : introCost + reward[j];
    back.push(null);
    for (let k = 1; k < N; k++) {
      const cur = new Float64Array(M).fill(INF), bk = new Int32Array(M), e = exp[k - 1];
      for (let j = 0; j < M; j++) {
        if (!ok(k, j)) { bk[j] = 0; continue; }
        let best = INF, bi = 0;
        for (let i = 0; i < j; i++) {
          const d = t[j] - t[i];
          if (d <= 0.2 || prev[i] >= INF) continue;
          const lg = Math.log(d / e), c = prev[i] + wl * lg * lg;
          if (c < best) { best = c; bi = i; }
        }
        cur[j] = best + reward[j]; bk[j] = bi;
      }
      back.push(bk); prev = cur;
    }
    let bestJ = 0, best = INF;
    for (let j = 0; j < M; j++) {
      const lg = Math.log(Math.max(offset - t[j], 1e-3) / exp[N - 1]), c = prev[j] + wl * lg * lg;
      if (c < best) { best = c; bestJ = j; }
    }
    const path = [bestJ];
    for (let k = N - 1; k >= 1; k--) path.push(back[k][path[path.length - 1]]);
    path.reverse();
    return path.map(j => t[j]);
  }

  // verseTexts: [[número, texto], ...]; anchors: {versículo: segundos} marcados pelo usuário;
  // o.shift: ajuste aprendido das marcações (segundos somados aos tempos achados)
  async function run(blob, verseTexts, anchors = {}, o = {}) {
    const { x, sr, duration } = await decode(blob);
    const db = energyDb(x, sr);
    const { pauses, onset, offset } = findPauses(db);
    const L = verseTexts.map(v => Math.max(1, letters(v[1])));
    const total = L.reduce((a, b) => a + b, 0);
    let pts = [{ t: onset, s: 0 }, ...pauses.map(p => ({ t: p.end - 0.5 * p.dur, s: p.dur * (0.5 + Math.min(p.depth, 1)) }))];
    const anc = verseTexts.map(v => anchors[v[0]] ?? anchors[String(v[0])]);
    anc.forEach(a => { if (a != null) pts.push({ t: a, s: 1.5, a: true }); });
    pts.sort((p, q) => p.t - q.t);
    const t = pts.map(p => p.t), st = pts.map(p => p.s);
    const fixed = anc.map(a => a == null ? -1 : pts.findIndex(p => p.a && p.t === a));
    let times;
    if (pts.length < 3 || L.length < 2) {
      let acc = 0; times = L.map(l => { const r = onset + (offset - onset) * acc / total; acc += l; return r; });
    } else {
      let rate = Math.max(0.02, (offset - onset - 0.2 * L.length) / total);
      times = dp(t, st, offset, L, rate, {}, fixed);
      rate = Math.max(0.02, (offset - times[0] - 0.2 * L.length) / total);
      times = dp(t, st, offset, L, rate, {}, fixed);
    }
    // versão "livre" (sem âncoras), usada para aprender com as marcações
    let free = times;
    if (fixed.some(f => f >= 0) && pts.length >= 3 && L.length >= 2) {
      const tf = [onset, ...pauses.map(p => p.end - 0.5 * p.dur)], sf = [0, ...pauses.map(p => p.dur * (0.5 + Math.min(p.depth, 1)))];
      let rate = Math.max(0.02, (offset - onset - 0.2 * L.length) / total);
      free = dp(tf, sf, offset, L, rate); rate = Math.max(0.02, (offset - free[0] - 0.2 * L.length) / total); free = dp(tf, sf, offset, L, rate);
    }
    const freeOut = {}; verseTexts.forEach((v, i) => { freeOut[String(v[0])] = Math.round(free[i] * 100) / 100; });
    const shift = o.shift || 0, out = {};
    verseTexts.forEach((v, i) => { const fixedHere = anc[i] != null; out[String(v[0])] = Math.round(Math.max(0, times[i] + (fixedHere ? 0 : shift)) * 100) / 100; });
    return { times: out, free: freeOut, duration };
  }

  return { run, letters, energyDb, findPauses, dp };
})();
