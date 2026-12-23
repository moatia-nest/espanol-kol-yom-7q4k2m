#!/usr/bin/env python3
"""Build review-data.js: the word list for the four review modes, with audio.

Source is the app bundle: categories (Zr, "words":[...]) and the audio map (eu).
A word keeps its audio path only when the file exists on disk.
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, "app.js"), encoding="utf-8", errors="replace").read()

# decode the map itself: a regex that needs a trailing comma silently drops the
# last entry, and that is how c16 went missing the first time
_off = src.index('var eu=') + len('var eu=')
audio, _ = json.JSONDecoder().raw_decode(src[_off:])

U = re.compile(r"\\u([0-9a-fA-F]{4})")
X = re.compile(r"\\x([0-9a-fA-F]{2})")

def dec(s):
    if not s:
        return ""
    s = U.sub(lambda mm: chr(int(mm.group(1), 16)), s)
    s = X.sub(lambda mm: chr(int(mm.group(1), 16)), s)
    try:
        s = s.encode("latin-1").decode("utf-8")
    except Exception:
        pass
    return s.replace('\\"', '"').replace("\\\\", "\\")

def exists(p):
    return os.path.exists(os.path.join(ROOT, p.lstrip("./")))

WORD = re.compile(r'\{"id":"([a-z0-9-]+)","es":"((?:[^"\\]|\\.)*)","ar":"((?:[^"\\]|\\.)*)",'
                  r'"ex":"((?:[^"\\]|\\.)*)","exAr":"((?:[^"\\]|\\.)*)"')

words = []
for mm in WORD.finditer(src):
    wid, es, ar, ex, exAr = mm.group(1), dec(mm.group(2)), dec(mm.group(3)), dec(mm.group(4) or ""), dec(mm.group(5) or "")
    path = audio.get(wid)
    a = path if (path and exists(path)) else ""
    words.append({"id": wid, "es": es, "ar": ar, "ex": ex, "exAr": exAr, "a": a})

# de-duplicate by id, first wins
seen, out = set(), []
for w in words:
    if w["id"] in seen:
        continue
    seen.add(w["id"])
    out.append(w)

with_audio = sum(1 for w in out if w["a"])
js = "window.RVW=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
open(os.path.join(ROOT, "review-data.js"), "w", encoding="utf-8").write(js)
print("words", len(out), "with audio", with_audio, "bytes", len(js))
