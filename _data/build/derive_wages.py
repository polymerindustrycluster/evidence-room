"""Derive wages/data/wages.json from the raw QCEW pull. Offline; derive_rest.py calls it too.

    python _data/build/derive_wages.py [path to qcew.json, default: beside this script]

One row is one (year, area, NAICS) annual average. A withheld cell is left out, never zeroed.
Split out of derive_rest.py on 2026-12-24 so this page can be rebuilt without the other four.
"""
import json
import os
import sys

from footprints import META, PIC18

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "wages", "data", "wages.json")
FOOTPRINT = "pic18"  # DECISIONS.md, 3 November 2026
FETCHED = "2026-12-24"  # the day fetch_qcew.py last ran; the masthead prints it
WAGES_ROW = ("one (year, area, NAICS) cell; weekly_wage is average weekly wage per covered job, "
             "not a salary and not per person")
NA = [("325", "Chemical manufacturing"), ("3252", "Resin, synthetic rubber & fibers"),
      ("3255", "Paint, coating & adhesive"), ("326", "Plastics & rubber products"),
      ("3261", "Plastics products"), ("3262", "Rubber products")]


def derive(qcew):
    idx = {(r["year"], r["area"], r["own"], r["naics"]): r for r in qcew}
    years = sorted({r["year"] for r in qcew})
    # A county missing from the pull must stop the build: it would read as a withheld one.
    absent = [(y, n) for y in years for a, n in PIC18.items() if (y, a, "0", "10") not in idx]
    if absent:
        raise SystemExit(f"derive_wages: qcew.json has no county total for {absent}; re-run fetch_qcew.py")
    latest, trend = [], []
    for y in years:
        for naics, label in NA:
            us = idx[(y, "US000", "5", naics)]
            trend.append({"year": y, "naics": naics, "label": label, "area": "US000",
                          "name": "United States", "weekly_wage": us["weekly_wage"], "emp": us["emp"]})
            for a, name in PIC18.items():
                r = idx.get((y, a, "5", naics))
                if not r or r["disclosure"] == "N" or not r["weekly_wage"]:
                    continue
                rec = {"year": y, "naics": naics, "label": label, "area": a, "name": name,
                       "weekly_wage": r["weekly_wage"], "emp": r["emp"], "lq": r["lq_bls"],
                       "vs_us": round(r["weekly_wage"] / us["weekly_wage"], 4),
                       "vs_local_all": round(r["weekly_wage"] / idx[(y, a, "0", "10")]["weekly_wage"], 4)}
                trend.append(rec)
                if y == years[-1]:
                    latest.append(rec)
    return {
        "meta": {"status": "PUBLISHED",
                 "source": "BLS QCEW annual averages",
                 "fetched": FETCHED,
                 "footprint": META[FOOTPRINT],
                 "row": WAGES_ROW,
                 "latest": years[-1],
                 "measures": {"vs_us": "county weekly wage ÷ the same industry nationally",
                              "vs_local_all": "county weekly wage ÷ that county’s all-industry average: "
                                              "does the industry pay above its own town"},
                 "caution": "Average weekly wage moves with hours and with the mix of occupations, "
                            "not only with pay rates."},
        "latest_rows": latest, "trend": trend}


if __name__ == "__main__":
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "qcew.json")
    with open(src, encoding="utf-8") as f:
        data = derive(json.load(f))
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
    print(f"wages.json: {len(data['latest_rows'])} latest-year rows, {len(data['trend'])} trend rows")
