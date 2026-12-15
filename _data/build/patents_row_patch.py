# -*- coding: utf-8 -*-
"""Drop the word "metro" from the Patents row definition in the shipped data (14 December 2026).

WHY A PATCH AND NOT A REBUILD, the argument wages_churn_notes_patch.py makes. Both files are
written by fetch_patents.py, which needs a USPTO key and the live API; a run would re-date
the August counts. The dated correction of 2 December 2026 withdrew "metros" for the four
cities: a city name is not a metro area. The row definition still said "four metro anchor
cities".

WHAT IT CHANGES, and nothing else: `meta.row` in
  patents/data/patents.json   the file the page reads
  _data/patents.json          the copy fetch_patents.py writes beside it; nothing reads it
"the four metro anchor cities" becomes "the four anchor cities", the page's own words.
fetch_patents.py still carries the old string (a follow-up); a real rebuild brings it back.

Each file is edited in the style it was written in: the script first proves that style
reproduces the file byte for byte, then proves the edit moved nothing but `meta.row`.
IDEMPOTENT: a corrected file is left alone.

Run: python _data/build/patents_row_patch.py [--check]
--check exits 1, changing nothing, if any file is not in its corrected state.
"""
import copy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
CHECK = "--check" in sys.argv

ROW = ("one filing year: how many patent applications in CPC C08 carry an inventor "
       "correspondence address in Ohio, and in each of the four anchor cities.")
FILES = ("patents/data/patents.json", "_data/patents.json")
STYLES = [dict(indent=1), dict(indent=1, ensure_ascii=False)]


def read(rel):
    raw = open(os.path.join(ROOT, rel), encoding="utf-8").read()
    doc = json.loads(raw)
    tail = "\n" if raw.endswith("\n") else ""
    for style in STYLES:
        if json.dumps(doc, **style) + tail == raw:
            return doc, style, tail
    sys.exit(f"{rel}: no known style reproduces the file byte for byte; nothing written")


def without_row(doc):
    doc = copy.deepcopy(doc)
    doc["meta"].pop("row")
    return doc


exit_code = 0
for rel in FILES:
    doc, style, tail = read(rel)
    if doc["meta"]["row"] == ROW:
        print(f"  {rel}: already corrected")
        continue
    if CHECK:
        print(f"  {rel}: NOT corrected")
        exit_code = 1
        continue
    new = copy.deepcopy(doc)
    new["meta"]["row"] = ROW
    if without_row(new) != without_row(doc):
        sys.exit(f"{rel}: the edit moves something besides meta.row; nothing written")
    with open(os.path.join(ROOT, rel), "w", encoding="utf-8", newline="") as fh:
        fh.write(json.dumps(new, **style) + tail)
    print(f"  {rel}: corrected")
sys.exit(exit_code)
