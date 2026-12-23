#!/usr/bin/env python3
"""Gate for the review word list: every word has Spanish, Arabic and an id that
appears once, and any audio path it carries exists on disk."""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
raw = open(os.path.join(ROOT, "review-data.js"), encoding="utf-8").read()
words = json.loads(raw.split("=", 1)[1].rstrip().rstrip(";"))
problems, seen, with_audio = [], {}, 0
for w in words:
    i = w.get("id")
    if not i:
        problems.append("word without id")
        continue
    if i in seen:
        problems.append("duplicate id " + i)
    seen[i] = 1
    if not (w.get("es") or "").strip():
        problems.append(i + ": no Spanish")
    if not (w.get("ar") or "").strip():
        problems.append(i + ": no Arabic")
    a = w.get("a") or ""
    if a:
        with_audio += 1
        if not os.path.exists(os.path.join(ROOT, a.lstrip("./"))):
            problems.append(i + ": audio missing " + a)
if problems:
    print("review FAIL (%d)" % len(problems))
    for p in problems[:20]:
        print("  -", p)
    sys.exit(1)
print("review OK (%d words, %d with audio)" % (len(words), with_audio))
