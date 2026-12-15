# -*- coding: utf-8 -*-
"""Rewrite the reasons for three of the four quarantined partners in reach/data/reach.json.

WHY A PATCH. derive_reach.py writes this file from a cached pull (_data/build/reach.json) that
is gitignored and not in the repository (see _data/REBUILDING.md), so a clone cannot rebuild
it. The committed JSON is the source of truth; this script changes the three `why` strings
and nothing else. Loading and dumping the file without changes gives the same bytes.

WHAT IT FIXES. The 13 December 2026 correction withdrew the claim that a library "led" work
or held corresponding authorship: OpenAlex lists each institution on these papers, and a
paper's contact flag cannot show a partner's role. The page note was fixed; the reasons in
the payload still said "credited with SEVEN led works" and "a larger originating partner",
and called two more "the same class of artifact". The new reasons use the page's own words:
links on papers with a local contact, flagged and not confirmed. derive_reach.py carries the
same strings in SUSPECT; --check fails if the two drift apart.

Run: python _data/build/reach_quarantine_notes_patch.py [--check]
"""
import ast
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
DATA = os.path.join(ROOT, "reach", "data", "reach.json")
DERIVE = os.path.join(HERE, "derive_reach.py")
CHECK = "--check" in sys.argv

OLD = {
    "I4210117756": "Shaker Heights Public Library: a municipal public library credited with SEVEN led works, which would make it a larger originating partner than most universities on this chart. A public lending library does not hold corresponding authorship on polymer chemistry. NOT YET CONFIRMED against raw affiliation strings; reversible.",
    "I4210088727": "Chester County Library System (Exton, PA) — a county public library system, 1 led work. Same class of artifact. NOT YET CONFIRMED; reversible.",
    "I2803038395": "Nanjing Library — a provincial public library, 1 led work. Same class of artifact. NOT YET CONFIRMED; reversible. Flagged explicitly because this page reports a country breakdown and a spurious CN row is the one a hostile reader will find first.",
}
NEW = {
    "I4210117756": "Shaker Heights Public Library: a municipal public library with 7 links on papers with a local contact. A paper's contact flag cannot show a partner's role. NOT YET CONFIRMED against raw affiliation strings; reversible.",
    "I4210088727": "Chester County Library System (Exton, PA) — a county public library system, 1 link on a paper with a local contact. NOT YET CONFIRMED; reversible.",
    "I2803038395": "Nanjing Library — a provincial public library, 1 link on a paper with a local contact. NOT YET CONFIRMED; reversible. Flagged explicitly because this page reports a country breakdown and a spurious CN row is the one a hostile reader will find first.",
}


def suspect_in_derive():
    """derive_reach.py's SUSPECT dict, read from its source without importing it (the import loads the missing cache)."""
    for node in ast.parse(open(DERIVE, encoding="utf-8").read()).body:
        if isinstance(node, ast.Assign) and any(getattr(t, "id", "") == "SUSPECT" for t in node.targets):
            return ast.literal_eval(node.value)
    raise SystemExit("derive_reach.py has no SUSPECT dict")


def main():
    doc = json.load(open(DATA, encoding="utf-8"))
    by_id = {q["id"]: q for q in doc["quarantined"]}
    for pid in OLD:
        q = by_id[pid]
        if q["why"] not in (OLD[pid], NEW[pid]):
            raise SystemExit(f"{pid}: reason is neither the old nor the new text; stop and read it")
        if not CHECK:
            q["why"] = NEW[pid]
    bad = [pid for pid in NEW if by_id[pid]["why"] != NEW[pid]]
    drift = [pid for pid in NEW if suspect_in_derive().get(pid) != NEW[pid]]
    if CHECK:
        if bad or drift:
            raise SystemExit(f"reach.json not patched: {bad}; derive_reach.py SUSPECT differs: {drift}")
        print("ok: reach.json and derive_reach.py carry the new reasons")
        return
    with open(DATA, "w", encoding="utf-8") as f:
        f.write(json.dumps(doc, indent=1, ensure_ascii=False))
    print(f"patched {len(NEW)} reasons in reach/data/reach.json")


if __name__ == "__main__":
    main()
