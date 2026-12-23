#!/usr/bin/env python3
"""Gate for the shadowing index: every sentence has text, Arabic and a recording
that exists on disk, and no id appears twice."""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
raw = open(os.path.join(ROOT, "shadow-data.js"), encoding="utf-8").read()
items = json.loads(raw.split("=", 1)[1].rstrip().rstrip(";"))
problems, seen, kinds = [], {}, {}
for it in items:
    i = it.get("id")
    if not i:
        problems.append("item without id")
        continue
    if i in seen:
        problems.append("duplicate id " + i)
    seen[i] = 1
    if not (it.get("es") or "").strip():
        problems.append(i + ": no Spanish text")
    if not (it.get("ar") or "").strip():
        problems.append(i + ": no Arabic")
    p = (it.get("a") or "").lstrip("./")
    if not p or not os.path.exists(os.path.join(ROOT, p)):
        problems.append(i + ": audio missing " + str(it.get("a")))
    kinds[it.get("kind", "?")] = kinds.get(it.get("kind", "?"), 0) + 1
if problems:
    print("shadow FAIL (%d)" % len(problems))
    for p in problems[:20]:
        print("  -", p)
    sys.exit(1)
print("shadow OK (%d sentences %s)" % (len(items), kinds))
