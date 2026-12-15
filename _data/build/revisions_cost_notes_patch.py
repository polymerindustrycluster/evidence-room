# -*- coding: utf-8 -*-
"""Correct two data-file notes (14 December 2026): the Revisions row definition and the
Cost-scissors deflator purpose.

WHY A PATCH AND NOT A REBUILD, the argument wages_churn_notes_patch.py makes. Neither file has
a runnable producer. revisions.json is written by derive_rest.py from fred_vintages.json, a
build cache that is not in this repository, and its shipped `meta.row` is not the text the
script writes (an earlier hand edit). scissors.json carries a `deflator` block that
sync_scissors_deflator.py copies through without writing `purpose`. derive_rest.py carries
the same row wording, so the next real rebuild writes it too.

WHAT IT CHANGES, and nothing else:
  revisions.json  `meta.row`: "carrying every value ever published for it" becomes "carrying
                  the versions on record for it". ALFRED keeps the vintages it archived; the
                  page's Limitations say an earlier print may never have been kept.
  scissors.json   `deflator.purpose` loses its first sentence, "Not used to redraw any
                  chart." The fourth chart's after-inflation bars are drawn from the table.

Each file is edited in the style it was written in: the script first proves that style
reproduces the file byte for byte, then proves the edit moved nothing but the named key.
IDEMPOTENT: a corrected file is left alone.

Run: python _data/build/revisions_cost_notes_patch.py [--check]
--check exits 1, changing nothing, if any file is not in its corrected state.
"""
import copy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
CHECK = "--check" in sys.argv

REV_ROW = "One row is one series and one reference month, carrying the versions on record for it."
PURPOSE_CUT = "Not used to redraw any chart. "

STYLES = [dict(indent=1), dict(separators=(",", ":"), ensure_ascii=False),
          dict(separators=(",", ":")), dict(indent=1, ensure_ascii=False)]


def read(rel):
    raw = open(os.path.join(ROOT, rel), encoding="utf-8").read()
    doc = json.loads(raw)
    tail = "\n" if raw.endswith("\n") else ""
    for style in STYLES:
        if json.dumps(doc, **style) + tail == raw:
            return doc, style, tail
    sys.exit(f"{rel}: no whole-file style reproduces it; nothing written")


def edit(rel, doc):
    if rel.endswith("revisions.json"):
        doc["meta"]["row"] = REV_ROW
    else:
        doc["deflator"]["purpose"] = doc["deflator"]["purpose"].replace(PURPOSE_CUT, "")


def corrected(rel, doc):
    if rel.endswith("revisions.json"):
        return doc["meta"]["row"] == REV_ROW
    return PURPOSE_CUT not in doc["deflator"]["purpose"]


def without_named_key(rel, doc):
    doc = copy.deepcopy(doc)
    if rel.endswith("revisions.json"):
        doc["meta"].pop("row")
    else:
        doc["deflator"].pop("purpose")
    return doc


exit_code = 0
for rel in ("revisions/data/revisions.json", "cost-scissors/data/scissors.json"):
    doc, style, tail = read(rel)
    if corrected(rel, doc):
        print(f"  {rel}: already corrected")
        continue
    if CHECK:
        print(f"  {rel}: NOT corrected")
        exit_code = 1
        continue
    new = copy.deepcopy(doc)
    edit(rel, new)
    if without_named_key(rel, new) != without_named_key(rel, doc):
        sys.exit(f"{rel}: the edit moves something besides the named key; nothing written")
    with open(os.path.join(ROOT, rel), "w", encoding="utf-8", newline="") as fh:
        fh.write(json.dumps(new, **style) + tail)
    print(f"  {rel}: corrected")
sys.exit(exit_code)
