#!/usr/bin/env python3
"""Gera texts/index.json: para cada edição, o maior número de versículo de cada capítulo.

Uso: python3 tools/build_index.py   (rodar na raiz do repositório depois de trocar textos)
"""
import json, os

ROOT = os.path.join(os.path.dirname(__file__), "..", "texts")
SKIP = {"index.json", "difficulty.json", "verse_times_auto.json"}

out = {}
for name in sorted(os.listdir(ROOT)):
    if not name.endswith(".json") or name in SKIP:
        continue
    data = json.load(open(os.path.join(ROOT, name), encoding="utf-8"))
    chapters = {}
    for key, verses in data["chapters"].items():
        nums = [int(v) for v in verses if v.isdigit()]
        if nums:
            chapters[key] = max(nums)
    out[name[:-5]] = {"meta": data.get("meta", {}), "chapters": chapters}

json.dump(out, open(os.path.join(ROOT, "index.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("index.json:", {k: len(v["chapters"]) for k, v in out.items()})
