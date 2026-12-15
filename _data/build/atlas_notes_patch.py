# -*- coding: utf-8 -*-
"""Correct three Atlas method notes the page's own data contradicts (14 December 2026).

WHY A PATCH AND NOT A REBUILD: atlas/data/viz-data.json has no producer in this repository
(atlas_reprojection_patch.py tells that story), so its notes are corrected here, by a script
that can say what it changed.

WHAT IT CHANGES, and nothing else, in atlas/data/viz-data.json:
  meta.excludes    deletes "Non-degree training is out of scope;": 85 of the 147 records
                   list a certificate or postgraduate certificate, and the lead counts them.
  meta.geography   "their city's centroid" becomes "a city centroid": one of the seven, in
                   Norton, sits at the Akron centroid. It also deletes two promises the page
                   does not keep: that the map caption says which of the seven closed, and
                   that the Puerto Rico record is named beside the map.
  meta.definition  "Dot area scales with lifetime completions." becomes the map caption's own
                   rule: the radius follows the square root of lifetime completions plus a
                   floor (atlas/app.js, r = 2 + sqrt(v) * 0.32).

The file is written in the style it was read in, after proving that style reproduces it
byte for byte, and the script proves the edit moved nothing but those three keys.
IDEMPOTENT: a corrected file is left alone.

Run: python _data/build/atlas_notes_patch.py [--check]
--check exits 1, changing nothing, if the file is not in its corrected state.
"""
import copy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REL = "atlas/data/viz-data.json"
PATH = os.path.join(HERE, "..", "..", REL)
CHECK = "--check" in sys.argv


# (meta key, old text, new text); each old text must appear exactly once in its key.
EDITS = [
    ("excludes", "Non-degree training is out of scope; 2024 is missing.", "2024 is missing."),
    ("geography",
     "are placed at their city’s centroid, stated per-dot in the hover; leaving the directory is "
     "not closing, and the map caption says which of the seven actually closed.",
     "are placed at a city centroid, stated per-dot in the hover; leaving the directory is not closing."),
    ("geography",
     "because AlbersUSA carries no Puerto Rico inset; it is named beside the map rather than dropped.",
     "because AlbersUSA carries no Puerto Rico inset."),
    ("definition", "Dot area scales with lifetime completions.",
     "Dot radius follows the square root of lifetime completions plus a floor."),
]
KEYS = {k for k, _, _ in EDITS}


def corrected(meta):
    return all(old not in meta[k] and meta[k].count(new) == 1 for k, old, new in EDITS)


raw = open(PATH, encoding="utf-8").read()
doc = json.loads(raw)
tail = "\n" if raw.endswith("\n") else ""
if json.dumps(doc, indent=1, ensure_ascii=False) + tail != raw:
    sys.exit(f"{REL}: the known style does not reproduce the file byte for byte; nothing written")

if corrected(doc["meta"]):
    print(f"  {REL}: already corrected")
    sys.exit(0)
if CHECK:
    print(f"  {REL}: NOT corrected")
    sys.exit(1)

new = copy.deepcopy(doc)
for key, old, text in EDITS:
    if new["meta"][key].count(old) != 1:
        sys.exit(f"{REL}: meta.{key} does not hold the old text exactly once; nothing written")
    new["meta"][key] = new["meta"][key].replace(old, text)


def without(d):
    d = copy.deepcopy(d)
    for k in KEYS:
        d["meta"].pop(k)
    return d


if without(new) != without(doc) or not corrected(new["meta"]):
    sys.exit(f"{REL}: the edit moves something besides meta {sorted(KEYS)}; nothing written")
with open(PATH, "w", encoding="utf-8", newline="") as fh:
    fh.write(json.dumps(new, indent=1, ensure_ascii=False) + tail)
print(f"  {REL}: corrected meta {', '.join(sorted(KEYS))}")
