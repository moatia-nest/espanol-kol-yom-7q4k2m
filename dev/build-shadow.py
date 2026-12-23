#!/usr/bin/env python3
"""Build shadow-data.js: voiced sentences for the shadowing screen.

Source is the app bundle: phrase groups (su.groups[].phrases) and conversation
steps (Ct[].steps), plus the inline audio map. An item is kept only if its audio
file exists on disk, so the screen can never offer a sentence with no recording.
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, "app.js"), encoding="utf-8", errors="replace").read()

m = re.search(r'\{("(?:[a-z0-9_-]+)":"\./(?:audio|clips)/[^"]+",){5,}', src)
audio = dict(re.findall(r'"([^"]+)":"(\./(?:audio|clips)/[^"]+)"', m.group(0)))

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


items = []

# ---- phrase groups
gi = src.find('"groups":[')
end = src.find('};var ', gi)
block = src[gi:end if end > 0 else gi + 300000]
for gm in re.finditer(r'\{"id":"([a-z0-9]+)","level":"(A[12])","ar":"((?:[^"\\]|\\.)*)","es":"((?:[^"\\]|\\.)*)","phrases":\[(.*?)\]\}', block, re.S):
    gid, level, gar, ges, body = gm.group(1), gm.group(2), dec(gm.group(3)), dec(gm.group(4)), gm.group(5)
    for pm in re.finditer(r'\{"id":"(p\d+)","es":"((?:[^"\\]|\\.)*)","ar":"((?:[^"\\]|\\.)*)"\}', body):
        pid, es, ar = pm.group(1), dec(pm.group(2)), dec(pm.group(3))
        path = audio.get(pid)
        if path and exists(path):
            items.append({"id": pid, "es": es, "ar": ar, "a": path, "src": gar,
                          "srcEs": ges, "level": level, "kind": "phrase"})

# ---- conversations
starts = [(mm.start(), mm.group(1) or mm.group(2)) for mm in
          re.finditer(r'\{id:"c(\d+)"|\{"id":"c(\d+)"', src)]
seen = set()
FIELD = r'(?:"%s"|%s):"((?:[^"\\]|\\.)*)"'
for k, (pos, num) in enumerate(starts):
    nxt = starts[k + 1][0] if k + 1 < len(starts) else pos + 30000
    seg = src[pos:nxt]
    if num in seen:
        continue
    seen.add(num)
    cid = "c" + num

    def field(name, default=""):
        mm = re.search(FIELD % (name, name), seg)
        return dec(mm.group(1)) if mm else default

    title, place, level = field("title"), field("place"), field("level", "A1")
    # each step: a partner line, its Arabic, then the options block
    for i, sm in enumerate(re.finditer(
            r'(?:"line"|line):"((?:[^"\\]|\\.)*)"(?:,(?:"lineAr"|lineAr):"((?:[^"\\]|\\.)*)")?', seg), start=1):
        line, lineAr = sm.group(1), sm.group(2)
        opts = seg[sm.end(): sm.end() + 3000]
        key = "%s-%d" % (cid, i)
        path = audio.get(key)
        if path and exists(path):
            items.append({"id": key, "es": dec(line), "ar": dec(lineAr or ""), "a": path,
                          "src": title, "srcEs": place, "level": level, "kind": "conv"})
        ok = re.search(r'(?:"es"|es):"((?:[^"\\]|\\.)*)"(?:,(?:"ar"|ar):"((?:[^"\\]|\\.)*)")?(?:(?!\{).)*?(?:"ok"|ok):true', opts, re.S)
        rkey = "%s-reply-%d" % (cid, i)
        rpath = audio.get(rkey)
        if ok and rpath and exists(rpath):
            items.append({"id": rkey, "es": dec(ok.group(1)), "ar": dec(ok.group(2) or ""), "a": rpath,
                          "src": title, "srcEs": place, "level": level, "kind": "reply"})

# ---- stories: one group per story, lines in reading order
ji = src.find("ja=[")
jend = src.find("];", ji)
jblk = src[ji:jend + 2] if ji > 0 else ""
for sm in re.finditer(r'\{"id":"(st\d+)","title":"((?:[^"\\]|\\.)*)","titleAr":"((?:[^"\\]|\\.)*)"', jblk):
    sid, title, titleAr = sm.group(1), dec(sm.group(2)), dec(sm.group(3))
    nxt = jblk.find('{"id":"st', sm.start() + 5)
    seg = jblk[sm.start(): nxt if nxt > 0 else len(jblk)]
    num = int(sid[2:])
    for k, lm in enumerate(re.finditer(r'\{"es":"((?:[^"\\]|\\.)*)","ar":"((?:[^"\\]|\\.)*)"\}', seg), start=1):
        path = "./audio/%s-l%d.mp3" % (sid, k)
        if not exists(path):
            continue
        items.append({"id": "%s-l%d" % (sid, k), "es": dec(lm.group(1)), "ar": dec(lm.group(2)),
                      "a": path, "src": title, "srcEs": titleAr, "level": "A1",
                      "kind": "story", "story": sid, "storyOrder": num, "line": k})

with open(os.path.join(ROOT, "shadow-data.js"), "w", encoding="utf-8") as f:
    f.write("window.SHDW=" + json.dumps(items, ensure_ascii=False) + ";\n")

kinds = {}
for it in items:
    kinds[it["kind"]] = kinds.get(it["kind"], 0) + 1
print("shadow items:", len(items), kinds)
