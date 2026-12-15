# -*- coding: utf-8 -*-
"""Apply two corrections to shipped data files (14 December 2026).

WHY A PATCH AND NOT A REBUILD, the argument wages_churn_notes_patch.py makes. Both strings are
written by fetch scripts: fetch_lodes.py (laborshed `meta.source`, copied by derive_laborshed.py)
and fetch_oews.py (the occupation labels, copied by derive_occupations.py). Fetch scripts stay
as they are, and a re-fetch would re-date the pulls. A rebuild from the old fetch output writes
the old strings back, so --check fails until this script has run again.

WHAT IT CHANGES, and nothing else:
  laborshed/data/laborshed.json   `meta.source`. The "Data sources" line named Ohio and 2022
        alone, though the page also reads 2019 and six other states' files for residents' jobs.
        It drops "segment JT00 (all jobs), main + aux", words that the Reproduce box above it
        repeats in its segment and files rows, and says what the line left out. The first
        three comma-separated pieces stay as they were: the figure source lines cut them
        (laborshed/app.js CITE) and claim ls-citation-fields asserts them.
  occupations/data/viz-data.json  `occupation` on the 51-9011 and 51-9111 rows of `pay` and
        `education`: the federal titles end "operators and tenders" and the labels did not.
        The Sources page prints the `pay` labels as its worked example of the occupation
        codes. Charts and tables name those two rows through occupations/app.js SHORT.

Each file is edited in the style it was written in: laborshed.json mixes layouts, so its one
string literal is swapped in place; viz-data.json is compact JSON, which the script proves it
reproduces byte for byte before it writes. Both edits are checked to move nothing but the
named values. IDEMPOTENT: a corrected file is left alone.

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

SOURCE_OLD = "LEHD LODES8 origin-destination, Ohio, 2022, segment JT00 (all jobs), main + aux"
SOURCE_NEW = ("LEHD LODES8 origin-destination, Ohio, 2022, 2019 as baseline; "
              "six other states for residents’ jobs")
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


def edited(rel, doc):
    doc = copy.deepcopy(doc)
    if rel.endswith("laborshed.json"):
        doc["meta"]["source"] = SOURCE_NEW
    else:
        for r in label_rows(doc):
            r["occupation"] = LABELS[r["soc"]][1]
    return doc


def blanked(rel, doc):
    """The document with every value this script edits set aside, to prove nothing else moves."""
    doc = copy.deepcopy(doc)
    if rel.endswith("laborshed.json"):
        doc["meta"]["source"] = None
    else:
        for r in label_rows(doc):
            r["occupation"] = None
    return doc


VIZ_STYLE = dict(separators=(",", ":"), ensure_ascii=False)


def replace_literal(raw, old, new):
    """Swap the one JSON string literal for another, in the escaping the file wrote it with."""
    for ascii_only in (True, False):
        lit = json.dumps(old, ensure_ascii=ascii_only)
        if raw.count(lit) == 1:
            return raw.replace(lit, json.dumps(new, ensure_ascii=ascii_only))
    sys.exit(f"expected exactly one literal for {old[:40]!r}; nothing written")


def patched_text(rel, raw, doc, new):
    if rel.endswith("laborshed.json"):
        return replace_literal(raw, SOURCE_OLD, SOURCE_NEW)
    if json.dumps(doc, **VIZ_STYLE) != raw:
        sys.exit(f"{rel}: the compact style no longer reproduces the file; nothing written")
    return json.dumps(new, **VIZ_STYLE)


exit_code = 0
for rel in ("laborshed/data/laborshed.json", "occupations/data/viz-data.json"):
    raw, doc = load(rel)
    done = doc["meta"]["source"] == SOURCE_NEW if rel.endswith("laborshed.json") else labelled(doc)
    if done:
        print(f"  {rel}: already corrected")
        continue
    if CHECK:
        print(f"  {rel}: NOT corrected")
        exit_code = 1
        continue
    new = edited(rel, doc)
    if blanked(rel, new) != blanked(rel, doc):
        sys.exit(f"{rel}: the edit moves something besides the named values; nothing written")
    text = patched_text(rel, raw, doc, new)
    if json.loads(text) != new:
        sys.exit(f"{rel}: the text edit does not reproduce the intended object; nothing written")
    with open(os.path.join(ROOT, rel), "w", encoding="utf-8", newline="") as fh:
        fh.write(text)
    print(f"  {rel}: corrected")
sys.exit(exit_code)
