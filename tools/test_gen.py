#!/usr/bin/env python3
"""Mede a precisão do alinhamento em Gênesis 1–3 (grego, LXX) contra as marcações manuais."""
import json, sys, zipfile, glob, os
sys.path.insert(0, os.path.dirname(__file__))
from align import align, letters

ZIP, AUDIO_ROOT = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(ZIP)
name = [n for n in z.namelist() if n.endswith("Texts/grc_lxx.json")][0]
lxx = json.loads(z.read(name))["chapters"]
auto = json.loads(z.read([n for n in z.namelist() if n.endswith("verse_times_auto.json")][0]))

KNOWN = {
    1: [13,17,27,34,42,54,66,80,93,111,122,140,155,161,181,189,202,208,219,225,237,253,264,270,282,294,311,319,342,358,373],
    2: [4,9,21,32,42,54,59,72,81,93,101,109,116,122,133,142,151,161,170,-1,198,207,215,227,238],
    3: [4,21,27,38,43,54,69,79,92,100,108,119,127,137,154,169,182,200,206,218,225,233,249,256]}

def stats(pred, known):
    errs = [abs(p - k) for p, k in zip(pred, known) if k >= 0]
    return f"erro médio {sum(errs)/len(errs):5.2f}s | ≤1s {sum(e<=1 for e in errs)/len(errs):4.0%} | ≤2s {sum(e<=2 for e in errs)/len(errs):4.0%}"

for ch in (1, 2, 3):
    f = glob.glob(os.path.join(AUDIO_ROOT, "**", f"A01___0{ch}_Genesis*GRKEPTO1DA.mp3"), recursive=True)[0]
    verses = lxx[f"GEN.{ch}"]
    nums = sorted(int(v) for v in verses if v.isdigit())
    L = [letters(verses[str(n)]) for n in nums]
    times, info = align(f, L)
    known = KNOWN[ch][: len(times)]
    old = auto.get(f"Greek|{os.path.basename(f)[:-4]}", {})
    oldl = [old.get(str(n), -99) for n in nums][: len(known)]
    print(f"Gn {ch}: {len(nums)} vv, {info}")
    print("   novo :", stats(times, known))
    if old: print("   antigo:", stats(oldl, known))
    print("   ", " ".join(f"{n}:{t:.0f}/{k}" for n, t, k in zip(nums, times, known)))
