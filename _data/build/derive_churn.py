"""Derive churn/data/churn.json from the raw QWI pull. Offline; derive_rest.py calls it too.

    python _data/build/derive_churn.py [path to qwi_bench.json, default: beside this script]

Each `quarters` row is one quarter summed over the PIC-18 counties the Census publishes; each
`counties` row is one county over the last four quarters drawn. Erie County is withheld in every
quarter, so every count is a floor. `richland` keeps that county's own quarters, so the page can
show what its 2022 and 2023 swing does to the region. `later` is the quarter after the last one
drawn. Split out of derive_rest.py on 2026-12-24 so this page can be rebuilt without the others.
"""
import json
import os
import sys

from footprints import META

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "churn", "data", "churn.json")
FOOTPRINT = "pic18"  # DECISIONS.md, 3 November 2026
CHURN_ROW = ("one quarter summed across the seventeen published counties, or one county across four "
             "quarters; Emp is a STOCK at quarter start, hires and separations are FLOWS during the "
             "quarter, so they never share an axis with employment")
CELL = ("emp", "hires", "seps")


def rate(hires, seps, emp):
    """The standard measure: the average of the two flows over the stock."""
    return round((hires + seps) / 2 / emp, 4)


def total(cells):
    got = [c for c in cells if c["emp"] is not None]
    t = {k: sum(c[k] for c in got) for k in CELL}
    return {"year": cells[0]["year"], "q": cells[0]["q"], **t, "counties": len(got),
            "missing": len(cells) - len(got), "net": t["hires"] - t["seps"],
            "churn_rate": rate(t["hires"], t["seps"], t["emp"])}


def derive(pull):
    meta, counties = pull["meta"], pull["counties"]
    if {c["name"] for c in counties} != set(META[FOOTPRINT]["counties"]):
        raise SystemExit("derive_churn: the pull does not cover PIC-18; re-run fetch_qwi_bench.py")
    quarters = [total(list(cells)) for cells in zip(*(c["quarters"] for c in counties))]
    per_county = []
    for c in counties:
        got = [r for r in c["quarters"][-4:] if r["emp"] is not None]
        row = {"county": c["name"], "hires": None, "seps": None, "emp": None,
               "quarters_missing": 4 - len(got), "churn_rate": None}  # withheld is not zero
        if got:
            h, s, peak = (f(r[k] for r in got) for f, k in ((sum, "hires"), (sum, "seps"), (max, "emp")))
            row |= {"hires": h, "seps": s, "emp": peak, "churn_rate": rate(h, s, peak * 4)}
        per_county.append(row)
    fp = META[FOOTPRINT]
    withheld = " and ".join(meta["withheld"])
    return {
        "meta": {"status": "PUBLISHED",
                 "source": meta["source"],
                 "release": meta["release"],
                 "fetched": meta["fetched"],
                 "naics": meta["naics"],
                 "row": CHURN_ROW,
                 "geography": f"{quarters[-1]['counties']} of the {fp['n']} {fp['label']} counties, summed",
                 "footprint": fp,
                 "withheld": meta["withheld"],
                 "span": meta["span"],
                 "note": f"The Census withholds {withheld} County in every quarter, so every regional count "
                         "is a floor and every regional rate covers the other seventeen counties."},
        "quarters": quarters,
        "later": total([c["later"] for c in counties]),
        "counties": per_county,
        "richland": [{k: r[k] for k in ("year", "q", *CELL)} for c in counties if c["name"] == "Richland"
                     for r in c["quarters"]],
    }


if __name__ == "__main__":
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "qwi_bench.json")
    with open(src, encoding="utf-8") as f:
        data = derive(json.load(f))
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
    print(f"churn.json: {len(data['quarters'])} quarters, {data['quarters'][-1]['counties']} counties published")
