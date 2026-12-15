# -*- coding: utf-8 -*-
"""Say what the Programs peer-trade control is in the shipped data file (15 December 2026).

WHY A PATCH AND NOT A REBUILD. derive_programs.py writes programs/data/viz-data.json, but it
reads the polymer-programs-db census, a sibling checkout no clone of this repository has. The
dated correction of 14 December 2026 deleted the Sources page's statement that the peer-trade
control used the census's selected years and award-level treatment, which this repository
cannot show. The data file still called the control "the same IPEDS pull re-run for six peer
technician CIPs" and said its refetch used the "same rule".

WHAT IT CHANGES, and nothing else, in programs/data/viz-data.json:
  meta.sources: "the same IPEDS pull re-run for six peer technician CIPs as a control" becomes
    "an IPEDS comparison set from six peer technician CIPs", the term the Sources card uses;
    derive_programs.py carries the same new string, so a rebuild keeps it.
  layers.control.base.reproduces.note: "same rule, " is deleted from its opening words.
    fetch_ipeds_control_baserate.py still writes the old note; rerun this patch after it.

The file is edited in the style it was written in: the script first proves that style
reproduces the file byte for byte, then proves the edit moved nothing but those two strings.
IDEMPOTENT: a corrected file is left alone.

Run: python _data/build/programs_control_sources_patch.py [--check]
--check exits 1, changing nothing, if the file is not in its corrected state.
"""
import copy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
CHECK = "--check" in sys.argv

REL = "programs/data/viz-data.json"
EDITS = [
    (("meta", "sources"),
     "the same IPEDS pull re-run for six peer technician CIPs as a control",
     "an IPEDS comparison set from six peer technician CIPs"),
    (("layers", "control", "base", "reproduces", "note"),
     "same rule, different pull dates (census",
     "different pull dates (census"),
]
STYLES = [dict(indent=1, ensure_ascii=False), dict(indent=1)]


def read(rel):
    raw = open(os.path.join(ROOT, rel), encoding="utf-8").read()
    doc = json.loads(raw)
    tail = "\n" if raw.endswith("\n") else ""
    for style in STYLES:
        if json.dumps(doc, **style) + tail == raw:
            return doc, style, tail
    sys.exit(f"{rel}: no known style reproduces the file byte for byte; nothing written")


def get(doc, path):
    for key in path:
        doc = doc[key]
    return doc


def put(doc, path, value):
    get(doc, path[:-1])[path[-1]] = value


def without_edited(doc):
    doc = copy.deepcopy(doc)
    for path, _, _ in EDITS:
        put(doc, path, None)
    return doc


doc, style, tail = read(REL)
new = copy.deepcopy(doc)
todo = []
for path, old, fixed in EDITS:
    name, text = ".".join(path), get(doc, path)
    if fixed in text and old not in text:
        continue
    if text.count(old) != 1:
        sys.exit(f"{REL}: {name} holds neither the old nor the new wording once; nothing written")
    todo.append(name)
    put(new, path, text.replace(old, fixed))
if not todo:
    print(f"  {REL}: already corrected")
    sys.exit(0)
if CHECK:
    print(f"  {REL}: NOT corrected ({', '.join(todo)})")
    sys.exit(1)
if without_edited(new) != without_edited(doc):
    sys.exit(f"{REL}: the edit moves something besides the corrected strings; nothing written")
with open(os.path.join(ROOT, REL), "w", encoding="utf-8", newline="") as fh:
    fh.write(json.dumps(new, **style) + tail)
print(f"  {REL}: corrected ({', '.join(todo)})")
