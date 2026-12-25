# -*- coding: utf-8 -*-
"""Correct one sentence in cluster-health/data/health.json (14 December 2026).

WHY A PATCH AND NOT A REBUILD. Running derive_health.py today rewrites health.json without
the later hand patches (the NCES completions basis, `source_correction`, one degree wording),
so a rebuild would undo them. derive_health.py carries the same sentence, so the next
real rebuild writes the same value.

WHAT IT CHANGES, and nothing else: meta.geography opened "Every employment, wage and
contracting figure is on the twelve counties". The page's Ohio, US and bordering-state
comparisons are not twelve-county figures; it now opens "Regional employment, wage and
contracting figures are on the twelve counties" (on PIC-18, since the page moved on 24 December 2026).

IDEMPOTENT: a corrected file is left alone. The file is written the way derive_health.py
writes it (indent 1, no ASCII escapes, final newline); the script proves that before editing
and proves the edit moved nothing but the named key.

Run: python _data/build/cluster_health_notes_patch.py [--check]
--check exits 1, changing nothing, if the file is not in its corrected state.
"""
import copy
import json
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
PATH = os.path.join(ROOT, "cluster-health", "data", "health.json")
OLD = "Every employment, wage and contracting figure is on the twelve counties"
NEW = "Regional employment, wage and contracting figures are on PIC-18"


def dump(doc):
    return json.dumps(doc, indent=1, ensure_ascii=False) + "\n"


raw = open(PATH, encoding="utf-8").read()
doc = json.loads(raw)
if dump(doc) != raw:
    sys.exit("health.json is not in the style derive_health.py writes; nothing written")
geo = doc["meta"]["geography"]
if geo.startswith(NEW):
    print("  cluster-health/data/health.json: already corrected")
    sys.exit(0)
if "--check" in sys.argv:
    print("  cluster-health/data/health.json: NOT corrected")
    sys.exit(1)
if not geo.startswith(OLD):
    sys.exit("meta.geography opens with neither the old nor the new wording; nothing written")
new = copy.deepcopy(doc)
new["meta"]["geography"] = NEW + geo[len(OLD):]
if {**new, "meta": {**new["meta"], "geography": 0}} != {**doc, "meta": {**doc["meta"], "geography": 0}}:
    sys.exit("the edit moves something besides meta.geography; nothing written")
with open(PATH, "w", encoding="utf-8", newline="") as fh:
    fh.write(dump(new))
print("  cluster-health/data/health.json: corrected")
