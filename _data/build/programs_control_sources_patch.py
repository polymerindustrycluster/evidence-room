# -*- coding: utf-8 -*-
"""Say what the Programs peer-trade control is in the shipped data's sources line (15 December 2026).

WHY A PATCH AND NOT A REBUILD. derive_programs.py writes programs/data/viz-data.json, but it
reads the polymer-programs-db census, a sibling checkout no clone of this repository has. The
dated correction of 14 December 2026 deleted the Sources page's statement that the peer-trade
control used the census's selected years and award-level treatment, which this repository
cannot show. The data file's `meta.sources` still called the control "the same IPEDS pull
re-run for six peer technician CIPs".

WHAT IT CHANGES, and nothing else: in `meta.sources` of programs/data/viz-data.json,
"the same IPEDS pull re-run for six peer technician CIPs as a control" becomes
"an IPEDS comparison set from six peer technician CIPs", the term the Sources card uses.
derive_programs.py carries the same new string, so a rebuild keeps it.

The file is edited in the style it was written in: the script first proves that style
reproduces the file byte for byte, then proves the edit moved nothing but `meta.sources`.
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
OLD = "the same IPEDS pull re-run for six peer technician CIPs as a control"
NEW = "an IPEDS comparison set from six peer technician CIPs"
STYLES = [dict(indent=1, ensure_ascii=False), dict(indent=1)]


def read(rel):
    raw = open(os.path.join(ROOT, rel), encoding="utf-8").read()
    doc = json.loads(raw)
    tail = "\n" if raw.endswith("\n") else ""
    for style in STYLES:
        if json.dumps(doc, **style) + tail == raw:
            return doc, style, tail
    sys.exit(f"{rel}: no known style reproduces the file byte for byte; nothing written")


def without_sources(doc):
    doc = copy.deepcopy(doc)
    doc["meta"].pop("sources")
    return doc


doc, style, tail = read(REL)
sources = doc["meta"]["sources"]
if NEW in sources and OLD not in sources:
    print(f"  {REL}: already corrected")
    sys.exit(0)
if sources.count(OLD) != 1:
    sys.exit(f"{REL}: meta.sources holds neither the old nor the new wording once; nothing written")
if CHECK:
    print(f"  {REL}: NOT corrected")
    sys.exit(1)
new = copy.deepcopy(doc)
new["meta"]["sources"] = sources.replace(OLD, NEW)
if without_sources(new) != without_sources(doc):
    sys.exit(f"{REL}: the edit moves something besides meta.sources; nothing written")
with open(os.path.join(ROOT, REL), "w", encoding="utf-8", newline="") as fh:
    fh.write(json.dumps(new, **style) + tail)
print(f"  {REL}: corrected")
