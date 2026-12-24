# -*- coding: utf-8 -*-
"""Apply the occupation-label correction to the shipped data file (14 December 2026).

It also corrected the laborshed `meta.source` line until 24 December 2026, when
derive_laborshed.py began writing that line itself (PIC-18) and its part here was removed.

WHY A PATCH AND NOT A REBUILD, the argument wages_churn_notes_patch.py makes. The labels are
written by fetch_oews.py and copied by derive_occupations.py. Fetch scripts stay as they are,
and a re-fetch would re-date the pulls. A rebuild from the old fetch output writes the old
strings back, so --check fails until this script has run again.

WHAT IT CHANGES, and nothing else:
  occupations/data/viz-data.json  `occupation` on the 51-9011 and 51-9111 rows of `pay` and
        `education`: the federal titles end "operators and tenders" and the labels did not.
        The Sources page prints the `pay` labels as its worked example of the occupation
        codes. Charts and tables name those two rows through occupations/app.js SHORT.

viz-data.json is compact JSON, which the script proves it reproduces byte for byte before it
writes. The edit is checked to move nothing but the named values. IDEMPOTENT: a corrected file
is left alone.

Run: python _data/build/laborshed_occupations_notes_patch.py [--check]
--check exits 1, changing nothing, if any file is not in its corrected state.
"""
import copy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
CHECK = "--check" in sys.argv

LABELS = {"51-9011": ("Chemical equipment operators", "Chemical equipment operators and tenders"),
          "51-9111": ("Packaging and filling machine operators",
                      "Packaging and filling machine operators and tenders")}
LABEL_ARRAYS = ("pay", "education")


def load(rel):
    raw = open(os.path.join(ROOT, rel), encoding="utf-8").read()
    return raw, json.loads(raw)


def label_rows(doc):
    return [r for key in LABEL_ARRAYS for r in doc[key] if r["soc"] in LABELS]


def labelled(doc):
    return all(r["occupation"] == LABELS[r["soc"]][1] for r in label_rows(doc))


def edited(doc):
    doc = copy.deepcopy(doc)
    for r in label_rows(doc):
        r["occupation"] = LABELS[r["soc"]][1]
    return doc


def blanked(doc):
    """The document with every value this script edits set aside, to prove nothing else moves."""
    doc = copy.deepcopy(doc)
    for r in label_rows(doc):
        r["occupation"] = None
    return doc


VIZ_STYLE = dict(separators=(",", ":"), ensure_ascii=False)


def patched_text(rel, raw, doc, new):
    if json.dumps(doc, **VIZ_STYLE) != raw:
        sys.exit(f"{rel}: the compact style no longer reproduces the file; nothing written")
    return json.dumps(new, **VIZ_STYLE)


exit_code = 0
for rel in ("occupations/data/viz-data.json",):
    raw, doc = load(rel)
    done = labelled(doc)
    if done:
        print(f"  {rel}: already corrected")
        continue
    if CHECK:
        print(f"  {rel}: NOT corrected")
        exit_code = 1
        continue
    new = edited(doc)
    if blanked(new) != blanked(doc):
        sys.exit(f"{rel}: the edit moves something besides the named values; nothing written")
    text = patched_text(rel, raw, doc, new)
    if json.loads(text) != new:
        sys.exit(f"{rel}: the text edit does not reproduce the intended object; nothing written")
    with open(os.path.join(ROOT, rel), "w", encoding="utf-8", newline="") as fh:
        fh.write(text)
    print(f"  {rel}: corrected")
sys.exit(exit_code)
