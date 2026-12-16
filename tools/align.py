#!/usr/bin/env python3
"""Acha o início de cada versículo num áudio de capítulo inteiro.

Como funciona:
1. ffmpeg decodifica o MP3 (mono, 8 kHz) e calculamos a energia a cada 10 ms.
2. Pausas (trechos de silêncio) viram candidatos a início de versículo.
3. Programação dinâmica escolhe um candidato para cada versículo, de modo que a duração de
   cada versículo fique proporcional ao tamanho do texto (número de letras) e que os cortes
   caiam nas pausas mais longas. Uma introdução falada ("Capítulo 1") é permitida no começo.

Uso como módulo: align(path, verse_lengths) -> lista de tempos (segundos), um por versículo.
"""
import subprocess, unicodedata
import numpy as np

FRAME = 0.01  # 10 ms


def letters(text):
    return sum(1 for ch in text if unicodedata.category(ch).startswith("L"))


def decode(path, sr=8000):
    out = subprocess.run(["ffmpeg", "-v", "quiet", "-i", path, "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(out, dtype=np.int16).astype(np.float32) / 32768.0, sr


def energy_db(x, sr):
    n = int(sr * FRAME)
    m = len(x) // n
    fr = x[: m * n].reshape(m, n)
    rms = np.sqrt((fr ** 2).mean(axis=1) + 1e-10)
    db = 20 * np.log10(rms)
    k = np.ones(5) / 5  # suaviza 50 ms
    return np.convolve(db, k, mode="same")


def find_pauses(db, min_len=0.12):
    """Retorna lista de (fim_da_pausa_s, duração_s, profundidade) e o início/fim da fala."""
    lo, hi = np.percentile(db, 8), np.percentile(db, 90)
    thr = lo + 0.30 * (hi - lo)
    quiet = db < thr
    speech = np.where(~quiet)[0]
    if len(speech) == 0:
        return [], 0.0, len(db) * FRAME
    onset, offset = speech[0] * FRAME, (speech[-1] + 1) * FRAME
    pauses = []
    i, n = 0, len(db)
    while i < n:
        if quiet[i]:
            j = i
            while j < n and quiet[j]:
                j += 1
            dur = (j - i) * FRAME
            if dur >= min_len and i * FRAME > onset and j * FRAME < offset:
                depth = float((thr - db[i:j].mean()) / max(hi - lo, 1e-6))
                pauses.append((j * FRAME, dur, depth))
            i = j
        else:
            i += 1
    return pauses, onset, offset


def dp(cands, strength, onset, offset, L, rate, p0=0.2, w_len=4.0, w_pause=0.75, intro_max=14.0, intro_cost=0.6):
    """cands: tempos candidatos (s). Retorna índices escolhidos para cada versículo."""
    N = len(L)
    t = np.concatenate([[onset], cands])
    s = np.concatenate([[0.0], strength])
    M = len(t)
    exp = rate * np.asarray(L, dtype=float) + p0
    INF = 1e18
    cost = np.full((N, M), INF)
    back = np.zeros((N, M), dtype=np.int32)
    # versículo 1 começa no início da fala (sem intro) ou numa pausa nos primeiros segundos (com intro)
    reward = -w_pause * np.minimum(s, 1.5)
    first = np.where(t <= onset + intro_max)[0]
    cost[0, first] = np.where(first == 0, 0.0, intro_cost + reward[first])
    for k in range(1, N):
        d = t[None, :] - t[:, None]          # d[i, j] = t_j - t_i
        with np.errstate(divide="ignore", invalid="ignore"):
            seg = w_len * np.log(np.maximum(d, 1e-3) / exp[k - 1]) ** 2
        seg[d <= 0.2] = INF
        tot = cost[k - 1][:, None] + seg + reward[None, :]
        back[k] = np.argmin(tot, axis=0)
        cost[k] = tot[back[k], np.arange(M)]
    # último versículo termina no fim da fala
    with np.errstate(divide="ignore"):
        last = w_len * np.log(np.maximum(offset - t, 1e-3) / exp[N - 1]) ** 2
    final = cost[N - 1] + last
    j = int(np.argmin(final))
    path = [j]
    for k in range(N - 1, 0, -1):
        j = int(back[k, j])
        path.append(j)
    path.reverse()
    return [float(t[p]) for p in path], float(final.min())


def align(path, verse_lengths, audio=None):
    x, sr = audio if audio is not None else decode(path)
    db = energy_db(x, sr)
    pauses, onset, offset = find_pauses(db)
    L = [max(1, l) for l in verse_lengths]
    if not pauses:
        tot = sum(L); acc = 0; out = []
        for l in L:
            out.append(onset + (offset - onset) * acc / tot); acc += l
        return out, {"pauses": 0}
    cands = np.array([p[0] - 0.5 * p[1] for p in pauses])  # meio da pausa
    strength = np.array([p[1] * (0.5 + min(p[2], 1.0)) for p in pauses])
    rate = max(0.02, (offset - onset - 0.2 * len(L)) / sum(L))
    times, c = dp(cands, strength, onset, offset, L, rate)
    # segunda passada com a velocidade de leitura medida a partir da primeira
    spoken = offset - times[0]
    rate2 = max(0.02, (spoken - 0.2 * len(L)) / sum(L))
    times, c = dp(cands, strength, onset, offset, L, rate2)
    return [round(v, 2) for v in times], {"pauses": len(pauses), "cost": round(c, 2), "rate": round(rate2, 4),
                                           "duration": round(len(x) / sr, 1)}
