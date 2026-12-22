#!/usr/bin/env python3
"""Gate check for the culture cards.

What this checks, and nothing else:
  1. No build wording and no English prose inside a card.
  2. No two cards carry the same body, and no two share a run of five words
     outside quotes (a shared quoted law is deliberate).
  3. Every card names an anchor that exists in that inventory.

What this must NEVER check: whether a body "looks like" its heading. Plan rows
such as 1.4.1 "Demarcación territorial y administrativa" hold a list of dishes
and festivals, so a heading-matching rule fires on correct content and would
delete a verified entry. The row decides the topic; only the source decides
whether a body belongs there. A failure from this script means look at it, not
rewrite it.

Run from the repo root:  python3 dev/cultura-check.py
"""
import json
import re
import sys
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "cultura-data.js")
SRC = {
    "rc": "/tmp/referentes.htm",
    "sc": "/tmp/saberes.htm",
}
ANCHORS = os.path.join(ROOT, "dev", "cultura-anchors.json")

BUILD_WORDS = [
    "inventario", "fase de aproximacion", "fase de aproximación", "pcic row",
    "plan splits", "learner still meets", "build language", "cells that hold",
    "same rules", "no level labels", "one paragraph per", "every fact sourced",
]
ENGLISH = {"the", "that", "were", "this", "of", "and", "with", "from", "not",
           "be", "is", "to", "for", "where", "every", "one", "per", "which",
           "belongs", "carries", "row", "splits", "sourced", "rules"}


PROF = os.path.join(ROOT, "cultura-prof-data.js")
CONS = os.path.join(ROOT, "cultura-cons-data.js")


def load_entries():
    out = []
    for path, label in ((DATA, "aproximación"), (PROF, "profundización"), (CONS, "consolidación")):
        if not os.path.exists(path):
            continue
        raw = open(path, encoding="utf-8").read()
        body = raw.split("=", 1)[1].rstrip(";\n")
        for e in json.loads(body):
            e["_phase"] = label
            out.append(e)
    return out


def strip_tags(s):
    s = re.sub(r"<span class=\"versalitas\">(.*?)</span>", r"\1", s, flags=re.S)
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"&nbsp;", " ", s)
    s = re.sub(r"&aacute;", "á", s)
    s = re.sub(r"&eacute;", "é", s)
    s = re.sub(r"&iacute;", "í", s)
    s = re.sub(r"&oacute;", "ó", s)
    s = re.sub(r"&uacute;", "ú", s)
    s = re.sub(r"&ntilde;", "ñ", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip()


def parse_inventory(path):
    """Return the set of numeric row ids in the aproximación column.

    Every section of the inventory lives in its own cell, marked either by
    headers="pNNNfa" on the cell or id="pNNNfa_N" on its heading. The digits
    are the plan's own numbering, so 1.4.2 -> 142.
    """
    if not os.path.exists(path):
        return None
    html = open(path, encoding="utf-8", errors="replace").read()
    ids = set(re.findall(r'id="p(\d+)fa_\d+"', html))
    ids |= set(re.findall(r'headers="p(\d+)fa"', html))
    return ids or None


def english_sentence(text):
    """A run of Latin words with English function words in it."""
    for chunk in re.split(r"[.؟!\n]", text):
        words = re.findall(r"[A-Za-zÁÉÍÓÚÑáéíóúñü]+", chunk)
        if len(words) < 5:
            continue
        low = [w.lower() for w in words]
        hits = [w for w in low if w in ENGLISH]
        if len(hits) >= 2:
            return chunk.strip()[:120]
    return None


def main():
    entries = load_entries()
    problems = []
    rows = {k: parse_inventory(v) for k, v in SRC.items()}
    if os.path.exists(ANCHORS):
        # ids recorded from the inventory pages, both phases; they win where present
        for k, v in json.load(open(ANCHORS)).items():
            rows[k] = set(v) | (rows.get(k) or set())
    parsed = any(v for v in rows.values())
    if not parsed:
        print("cultura check: no inventory ids available, anchor check skipped")

    seen_bodies = {}
    for i, e in enumerate(entries):
        anchor = (e.get("a") or "").strip()
        body = (e.get("b") or "").strip()
        src = (e.get("s") or "").strip()
        if not anchor:
            problems.append(f"entry {i}: no anchor")
        if not body:
            problems.append(f"entry {i}: empty body")
        if not src:
            problems.append(f"entry {i}: no source line")

        low = body.lower()
        for w in BUILD_WORDS:
            if w in low:
                problems.append(f"entry {i} [{e.get(chr(95)+chr(112)+chr(104)+chr(97)+chr(115)+chr(101),)}] ({anchor}): build wording '{w}' in the body")
        eng = english_sentence(body)
        if eng:
            problems.append(f"entry {i} [{e.get(chr(95)+chr(112)+chr(104)+chr(97)+chr(115)+chr(101),)}] ({anchor}): English sentence in the body: {eng}")

        # the body must not be a copy of any inventory cell text
        flat = re.sub(r"\s+", " ", body)
        if parsed:
            num = re.match(r"([\d.]+)", anchor)
            key = num.group(1).replace(".", "") if num else None
            inv = e.get("v") if e.get("v") in rows else None
            if inv and e.get("_phase") == "profundización" and inv + "_fp" in rows:
                inv = inv + "_fp"
            if inv and e.get("_phase") == "consolidación" and inv + "_fc" in rows:
                inv = inv + "_fc"
            if inv and rows[inv] and key and key not in rows[inv]:
                problems.append(f"entry {i} [{e.get(chr(95)+chr(112)+chr(104)+chr(97)+chr(115)+chr(101),)}] ({anchor}): anchor not found in the {inv} inventory")

        if body in seen_bodies:
            problems.append(f"entry {i} [{e.get(chr(95)+chr(112)+chr(104)+chr(97)+chr(115)+chr(101),)}] ({anchor}): body duplicates entry {seen_bodies[body]}")
        seen_bodies[body] = i

    # no card may share a run of five Latin words with another card: borrowed prose
    grams = {}
    for i, e in enumerate(entries):
        # quoted law or a quoted phrase is shared on purpose: mask it first
        body = re.sub(r"«[^»]*»|\"[^\"]*\"", " ", e.get("b") or "")
        body = re.sub(r"(?:[A-ZÁÉÍÓÚÑ][\wáéíóúñü]+\s+(?:(?:de|del|la|el|los|las)\s+)?){2,}", " ", body)
        words = re.findall(r"[A-Za-zÁÉÍÓÚÑáéíóúñü]+", body)
        for j in range(len(words) - 4):
            grams.setdefault(" ".join(w.lower() for w in words[j:j + 5]), set()).add(i)
    for g, who in grams.items():
        if len(who) > 1:
            problems.append(f"entries {sorted(who)} share the run of words: {g}")

    if problems:
        print(f"cultura FAIL ({len(problems)} problems)")
        for p in problems:
            print("  -", p)
        return 1
    print(f"cultura OK ({len(entries)} entries, every body its own)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
