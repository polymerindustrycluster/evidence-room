# -*- coding: utf-8 -*-
"""Re-file eleven first and last years on the atlas that the federal mirror labelled a year late.

WHY A PATCH. Same argument as `atlas_reprojection_patch.py`, which this follows:
`atlas/data/viz-data.json` has no producer that runs here, so the committed file is the source
of truth and a correction to it is a small, re-runnable script that asserts what must not move.

WHAT WAS WRONG. `ipeds_mirror_fix.py` documents that the mirror filed two collection years a
year late: its 2021 carries the cohort that belongs under 2020, and its 2022 the cohort that
belongs under 2021 (`LAG`). The page states its span in the corrected convention, "1991 to 2023
without 2022", but the per-record `first_year` and `last_year` still carried the mirror's
labels, and the hover, the screen-reader label and the records download print them. No record
read 2020, the gap the lag leaves.

WHAT IT CHANGES. `FIELDS` lists the eleven fields, nine `last_year` and two `first_year`: every
first or last year of 2021 or 2022 in `dots` and `off_projection`, and nothing else. Each moves
by `LAG` and no other rule. They are listed rather than found by a blanket "move every 2021 and
2022" because that rule is not safe to run twice: the five 2022 labels that become 2021 would
move again to 2020. `main()` checks the list against the file and refuses on any difference.

WHAT DOES NOT MOVE. A year label is not a count. The script deep-copies the document, applies
the eleven edits and the record in `source_correction`, and fails unless those are the only
differences anywhere in the file: every count, total, share, order, colour flag, coordinate and
projected position is compared, not sampled. The file is rewritten the way its producer wrote it
(indent 1, no trailing newline), and the script refuses to run if re-serialising the unpatched
file would not reproduce it byte for byte, so the diff stays at the eleven fields.

WHAT IT DOES NOT FIX. The record still lacks the 2022 cohort, so a record that stopped at the
cohort the mirror served under 2022 may have a later last year once that cohort is added. The
4 December 2026 entry in CORRECTIONS.md says so; this patch does not touch totals.

IDEMPOTENT. `source_correction.years_refiled` marks a corrected file. The block's own
`applied` and `by` keep naming the 2026-09-01 patch, which `atlas-dated-snapshot` pins.

Run: python3 _data/build/atlas_year_label_patch.py [--check]
"""
import collections
import copy
import json
import os
import sys

import ipeds_mirror_fix as MF

HERE = os.path.dirname(os.path.abspath(__file__))
REL = "atlas/data/viz-data.json"
PATH = os.path.join(HERE, "..", "..", REL)
CHECK = "--check" in sys.argv
APPLIED = "2026-12-14"
BY = "_data/build/atlas_year_label_patch.py"

# (unitid, field, on file, after). `after` is MF.LAG[on file]; main() asserts it.
FIELDS = [
    (206011, "last_year", 2021, 2020),  # Terra State Community College
    (495767, "last_year", 2021, 2020),  # The Pennsylvania State University
    (236188, "last_year", 2021, 2020),  # Olympic College
    (166957, "last_year", 2021, 2020),  # Mount Wachusett Community College
    (236638, "last_year", 2022, 2021),  # Skagit Valley College
    (144944, "last_year", 2022, 2021),  # Elgin Community College
    (230162, "last_year", 2022, 2021),  # Davis Technical College
    (172200, "last_year", 2022, 2021),  # Schoolcraft Community College District
    (144740, "last_year", 2022, 2021),  # DePaul University
    (235103, "first_year", 2021, 2020),  # Edmonds College
    (240444, "first_year", 2022, 2021),  # University of Wisconsin-Madison
]
YEAR_FIELDS = ("first_year", "last_year")


def diff_paths(a, b, path=()):
    """Every path at which two parsed documents differ, with keys and lengths included."""
    if isinstance(a, dict) and isinstance(b, dict):
        out = []
        for k in set(a) | set(b):
            if k not in a or k not in b:
                out.append(path + (k,))
            else:
                out += diff_paths(a[k], b[k], path + (k,))
        return out
    if isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            return [path]
        return [p for i, (x, y) in enumerate(zip(a, b)) for p in diff_paths(x, y, path + (i,))]
    return [] if a == b and type(a) is type(b) else [path]


def rows_of(doc):
    return [(sec, i, d) for sec in ("dots", "off_projection") for i, d in enumerate(doc[sec])]


def refile(doc, fields=FIELDS):
    """Apply `fields` to a parsed file. Raises on any disagreement with the file or with LAG."""
    rows = rows_of(doc)
    by_id = {d["unitid"]: d for _, _, d in rows}
    if len(by_id) != len(rows):
        raise SystemExit("FATAL: a unitid appears twice; the patch addresses records by unitid.")
    for u, f, was, now in fields:
        if MF.LAG.get(was) != now:
            raise SystemExit(f"FATAL: {u} {f} {was} -> {now} is not the mirror's mapping {MF.LAG}.")
    stale = {(d["unitid"], f) for _, _, d in rows for f in YEAR_FIELDS if d[f] in (2021, 2022)}
    if stale != {(u, f) for u, f, _, _ in fields}:
        raise SystemExit(f"FATAL: the file's 2021 and 2022 labels are not the eleven this patch "
                         f"was derived against. Only in file: {sorted(stale - {(u, f) for u, f, _, _ in fields})}; "
                         f"only in patch: {sorted({(u, f) for u, f, _, _ in fields} - stale)}.")
    if any(d[f] == 2020 for _, _, d in rows for f in YEAR_FIELDS):
        raise SystemExit("FATAL: a record already reads 2020; the 2020 quarantine left none.")
    for u, f, was, now in fields:
        by_id[u][f] = now
    sc = doc["source_correction"]
    sc["years_refiled"] = {str(k): v for k, v in MF.LAG.items() if v is not None}
    sc["years_refiled_on"] = APPLIED
    sc["years_refiled_by"] = BY
    sc["fields_refiled"] = [f"{u} {f} {was} to {now}" for u, f, was, now in fields]
    return doc


def verify(before, after):
    """The eleven fields and the record are the only differences; the year rules hold after."""
    want = {(sec, i, f) for sec, i, d in rows_of(before) for u, f, _, _ in FIELDS if d["unitid"] == u}
    want |= {("source_correction", k) for k in
             ("years_refiled", "years_refiled_on", "years_refiled_by", "fields_refiled")}
    got = {tuple(p) for p in diff_paths(before, after)}
    if got != want:
        raise SystemExit(f"FATAL: the patch changed something other than the eleven fields and "
                         f"its record. Unexpected: {sorted(got - want, key=str)[:6]}; "
                         f"missing: {sorted(want - got, key=str)[:6]}.")
    rows = [d for _, _, d in rows_of(after)]
    if any(2022 in (d["first_year"], d["last_year"]) for d in rows):
        raise SystemExit("FATAL: a record still carries 2022, a cohort this file does not hold.")
    pinned = {2020: ({166957, 206011, 236188, 495767}, {235103})}
    for y, (last, first) in pinned.items():
        if {d["unitid"] for d in rows if d["last_year"] == y} != last \
                or {d["unitid"] for d in rows if d["first_year"] == y} != first:
            raise SystemExit(f"FATAL: the records at {y} are not the ones the mapping gives.")
    for u, f, _, now in FIELDS:
        if {d["unitid"]: d[f] for d in rows}[u] != now:
            raise SystemExit(f"FATAL: {u} {f} does not read {now}.")


def selftest():
    """On a toy file: the eleven-style edit lands, a stray change is seen, a second run refuses."""
    row = lambda u, fy, ly: {"unitid": u, "first_year": fy, "last_year": ly, "total_awards": 5}
    toy = {"dots": [row(1, 2021, 2023), row(2, 1991, 2022)], "off_projection": [],
           "source_correction": {"applied": "x"}}
    toy_fields = [(1, "first_year", 2021, 2020), (2, "last_year", 2022, 2021)]
    out = refile(copy.deepcopy(toy), toy_fields)
    assert (out["dots"][0]["first_year"], out["dots"][1]["last_year"]) == (2020, 2021)
    stray = copy.deepcopy(out)
    stray["dots"][0]["total_awards"] = 6
    assert ("dots", 0, "total_awards") in {tuple(p) for p in diff_paths(out, stray)}
    try:
        refile(copy.deepcopy(out), toy_fields)   # a second run must refuse, not move 2021 again
    except SystemExit:
        return
    raise AssertionError("a second run was accepted")


def main():
    selftest()
    with open(PATH, encoding="utf-8") as f:
        raw = f.read()
    doc = json.loads(raw, object_pairs_hook=collections.OrderedDict)
    if "years_refiled" in doc["source_correction"]:
        print(f"  {REL}: already re-filed "
              f"({doc['source_correction'].get('years_refiled_on')}), nothing to do")
        return 0
    if json.dumps(doc, indent=1, ensure_ascii=False) != raw:
        raise SystemExit(f"FATAL: re-serialising {REL} does not reproduce it; writing it back "
                         f"would bury the eleven fields in a reformat.")
    before = copy.deepcopy(doc)
    refile(doc)
    verify(before, doc)
    for u, f, was, now in FIELDS:
        print(f"  {u} {f}: {was} -> {now}")
    if CHECK:
        print("CHECK ONLY, nothing written.")
    else:
        with open(PATH, "w", encoding="utf-8") as f:
            json.dump(doc, f, indent=1, ensure_ascii=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
