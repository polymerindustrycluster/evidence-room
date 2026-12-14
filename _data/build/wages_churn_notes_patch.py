# -*- coding: utf-8 -*-
"""Apply three corrections to the shipped wages and churn data files (14 December 2026).

WHY A PATCH AND NOT A REBUILD, the argument qcew_2025_vintage_patch.py makes. The files are
written by derive_rest.py (wages.json, churn.json) and fetch_mfg_baseline.py (mfg.json). The
first reads qcew.json and qwi.json, build caches that are not in this repository (see
.gitignore and _data/REBUILDING.md), and one run also rewrites four other pages' files with
older prose; the second fetches live and would re-date the August factory baselines. Both
scripts carry the same edits, so the next real rebuild writes the same values.

WHAT IT CHANGES, and nothing else:
  mfg.json     removes `national_326_trend`. Its 2025 pair (700,170 jobs; 857,188 in the three-
               industry register) is the first release that the correction of 2026-09-12
               withdrew for 700,297 and 857,341. No page reads the series.
  wages.json   `meta.row` names the area and says US000 rows are national benchmarks (66 of 667
               trend rows are).
  churn.json   `meta.row` names the source row and says what each published series is.

Each file is edited in the style it was written in: the script first proves that style
reproduces the file byte for byte (churn.json, which no whole-file style reproduces, is edited
at its one "row" literal), then proves the edit moved nothing but the named keys.
IDEMPOTENT: a corrected file is left alone.

Run: python _data/build/wages_churn_notes_patch.py [--check]
--check exits 1, changing nothing, if any file is not in its corrected state.
"""
import copy
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
CHECK = "--check" in sys.argv

# Both strings are copied into derive_rest.py; test_wages_churn_notes.py compares them.
WAGES_ROW = ("one (year, area, NAICS) cell; US000 rows are national benchmarks; weekly_wage is "
             "average weekly wage per covered job, not a salary and not per person")
CHURN_ROW = ("Source row: one (county, year, quarter) cell; Emp is a STOCK at quarter start, "
             "hires and separations are FLOWS during the quarter, so they never share an axis "
             "with employment. Quarterly rows sum twelve counties; county rows cover four quarters.")

ROW_LITERAL = re.compile(r'("row"\s*:\s*)("(?:[^"\\]|\\.)*")')
STYLES = [dict(indent=1), dict(separators=(",", ":"), ensure_ascii=False),
          dict(separators=(",", ":")), dict(indent=1, ensure_ascii=False)]


def read(rel):
    raw = open(os.path.join(ROOT, rel), encoding="utf-8").read()
    doc = json.loads(raw)
    tail = "\n" if raw.endswith("\n") else ""
    for style in STYLES:
        if json.dumps(doc, **style) + tail == raw:
            return raw, doc, style, tail
    # churn.json mixes literal and \u-escaped characters (an earlier in-place patch), so no
    # whole-file style reproduces it; it is edited in place, one literal.
    return raw, doc, None, tail


def edit(rel, doc):
    if rel.endswith("mfg.json"):
        doc.pop("national_326_trend", None)
    else:
        doc["meta"]["row"] = WAGES_ROW if rel.endswith("wages.json") else CHURN_ROW


def without_named_keys(doc, rel):
    doc = copy.deepcopy(doc)
    if rel.endswith("mfg.json"):
        doc.pop("national_326_trend", None)
    else:
        doc["meta"].pop("row")
    return doc


def corrected(rel, doc):
    if rel.endswith("mfg.json"):
        return "national_326_trend" not in doc
    return doc["meta"]["row"] == (WAGES_ROW if rel.endswith("wages.json") else CHURN_ROW)


exit_code = 0
for rel in ("wages/data/mfg.json", "wages/data/wages.json", "churn/data/churn.json"):
    raw, doc, style, tail = read(rel)
    if corrected(rel, doc):
        print(f"  {rel}: already corrected")
        continue
    if CHECK:
        print(f"  {rel}: NOT corrected")
        exit_code = 1
        continue
    new = copy.deepcopy(doc)
    edit(rel, new)
    if without_named_keys(new, rel) != without_named_keys(doc, rel):
        sys.exit(f"{rel}: the edit moves something besides the named keys; nothing written")
    if style is None:
        hits = list(ROW_LITERAL.finditer(raw))
        if len(hits) != 1:
            sys.exit(f"{rel}: expected one \"row\" literal, found {len(hits)}; nothing written")
        text = raw[:hits[0].start(2)] + json.dumps(new["meta"]["row"]) + raw[hits[0].end(2):]
        if json.loads(text) != new:
            sys.exit(f"{rel}: in-place edit does not reproduce the intended object; nothing written")
    else:
        text = json.dumps(new, **style) + tail
    with open(os.path.join(ROOT, rel), "w", encoding="utf-8", newline="") as fh:
        fh.write(text)
    print(f"  {rel}: corrected")
sys.exit(exit_code)
