# -*- coding: utf-8 -*-
"""Correct one sentence in federal-money/data/awards.json (14 December 2026).

WHY A PATCH AND NOT A REBUILD, the argument wages_churn_notes_patch.py makes. The file is
written by derive_fed_awards.py from fed_awards.json, which fetch_fed_awards.py pulls live and
which is not in this repository (see .gitignore and _data/REBUILDING.md), so a clone cannot
rebuild it. derive_fed_awards.py carries the same edit, so the next real rebuild writes the
same value.

WHAT IT CHANGES, and nothing else: `meta.basis` loses "; a claim fails if either surface stops
saying so". The claim that guards the two bases tests one metadata string and two totals, not
the surfaces a reader sees, so the sentence promised more than the check does.

The script first proves its style reproduces the file byte for byte, then proves the edit
moved nothing but that key. IDEMPOTENT: a corrected file is left alone.

Run: python _data/build/federal_money_notes_patch.py [--check]
--check exits 1, changing nothing, if the file is not in its corrected state.
"""
import copy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
REL = "federal-money/data/awards.json"
CHECK = "--check" in sys.argv

# Copied into derive_fed_awards.py; test_federal_money_notes.py compares them.
BASIS = ("An award’s amount counts its whole life, including dollars obligated "
         "outside FY2019-FY2026 on contracts the window touches, in the dollars "
         "of the day. federal.json counts per-fiscal-year slices of the same "
         "ledger. The two bases are shown separately and are NEVER summed.")
CUT = "; a claim fails if either surface stops saying so."
STYLE = dict(separators=(",", ":"))

path = os.path.join(ROOT, REL)
raw = open(path, encoding="utf-8").read()
doc = json.loads(raw)
if json.dumps(doc, **STYLE) != raw:
    sys.exit(f"{REL}: the writing style no longer reproduces the file; nothing written")
if doc["meta"]["basis"] == BASIS:
    print(f"  {REL}: already corrected")
    sys.exit(0)
if CHECK:
    print(f"  {REL}: NOT corrected")
    sys.exit(1)
new = copy.deepcopy(doc)
new["meta"]["basis"] = new["meta"]["basis"].replace(CUT, ".")
if new["meta"]["basis"] != BASIS:
    sys.exit(f"{REL}: the old sentence is not the one this script expects; nothing written")
rest = lambda d: {k: v for k, v in d.items() if k != "meta"} | {"meta": {k: v for k, v in d["meta"].items() if k != "basis"}}
if rest(new) != rest(doc):
    sys.exit(f"{REL}: the edit moves something besides meta.basis; nothing written")
with open(path, "w", encoding="utf-8", newline="") as fh:
    fh.write(json.dumps(new, **STYLE))
print(f"  {REL}: corrected")
