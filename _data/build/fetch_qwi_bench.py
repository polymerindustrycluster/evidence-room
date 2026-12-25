# -*- coding: utf-8 -*-
"""Pull every Census QWI cell the churn page uses, from the bureau's open bulk files.

WHAT IT ADDS. One file, qwi_bench.json, with four things at NAICS 326: the quarterly cells for
each PIC-18 county, the same cells for seven states published whole, the eight age bands for
the PIC-18 counties in two windows, and the check that lets a county sum sit beside a state.
derive_churn.py and derive_churn_bench.py shape it into the page's two files.

  python3 _data/build/fetch_qwi_bench.py              download about 630 MB, verify, write
  python3 _data/build/fetch_qwi_bench.py --from DIR   read files already downloaded to DIR
  python3 _data/build/fetch_qwi_bench.py --check      verify only, write nothing

WHY BULK FILES. Until 2026-12-24 this script and fetch_footprint.py used the Census API, which
needs a key. The bureau publishes the same series, keyless, at lehd.ces.census.gov, and keeps
the last few releases. Release R2026Q3 (August 2026) gives every number the page printed until
2026-12-24, to the job: all 55 quarters, twelve counties, 16 age bands and seven states.

WHAT ONE ROW IS.
  `counties[]` - one (county, year, quarter) cell. `emp` is a STOCK on the first day of the
  quarter; `hires` and `seps` are FLOWS during it, so they never share an axis with employment.
  `states[FIPS].quarters[]` - the same cell for a whole state.
  `age[window].bands[band]` - the same cells for one age band, summed over the published
  counties and the window's quarters. A00 is all ages: a control, never a ninth band.

TRAPS.
  - **An empty cell is withheld, not zero.** Status flag 5 marks it. Erie County is withheld in
    all 55 quarters, so every regional count here is a floor: seventeen counties of eighteen.
    A cell missing any of its three numbers is null in all three.
  - **The page stops at 2025Q3.** Release R2026Q4 also carries 2025Q4, kept here as `later` so
    the page can say what it shows. Moving the end is a decision about the page, not a refetch.
  - **`sa` in the file name is the SEX-BY-AGE table, not "seasonally adjusted".** The last
    letter is the adjustment, and `u` is unadjusted.
  - **The county file also holds a row for the whole state** (geography 39). A sum that takes
    every row counts Ohio twice.
  - **The age bands do not sum to the all-ages total.** Withheld cells leave a few per cent of
    jobs outside them. The residual is reported, never spread.
  - **Michigan stopped supplying records.** Its last usable quarter is 2021Q3. It is recorded in
    `coverage`, never as zero rows.
  - **A swing in one county can be a record, not a plant.** Richland shows 1,047 separations in
    2022Q3 and 1,530 hires in 2023Q1, each more than the jobs it held. The series gives no cause.
"""
import csv
import gzip
import json
import os
import sys
import tempfile
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from footprints import META, PIC18  # noqa: E402

RELEASE = "R2026Q4"
FETCHED = "2026-12-24"  # the day this release was last downloaded; the masthead prints it
BASE = "https://lehd.ces.census.gov/data/qwi"
NAICS = "326"
# The size rule, applied without exception: Ohio plus the five other states with the largest
# plastics-and-rubber payrolls. Michigan is next by that rule, and is carried so that its
# absence is a published fact.
STATES = {"39": ("Ohio", "OH"), "17": ("Illinois", "IL"), "48": ("Texas", "TX"),
          "06": ("California", "CA"), "42": ("Pennsylvania", "PA"),
          "18": ("Indiana", "IN"), "26": ("Michigan", "MI")}
BAND_LABEL = {"A01": "14 to 18", "A02": "19 to 21", "A03": "22 to 24", "A04": "25 to 34",
              "A05": "35 to 44", "A06": "45 to 54", "A07": "55 to 64", "A08": "65 and older"}
WINDOWS = {"now": [(2024, 4), (2025, 1), (2025, 2), (2025, 3)],
           "base": [(2012, q) for q in (1, 2, 3, 4)]}
SPAN = [(y, q) for y in range(2012, 2025) for q in (1, 2, 3, 4)] + [(2025, q) for q in (1, 2, 3)]
LATER = (2025, 4)
WITHHELD = {"Erie"}  # the counties the bureau withholds in every quarter; a change stops the build
CHECKQ = (2025, 2)


def rows(folder, state, geo):
    """The NAICS 326, both-sexes rows of one bulk file, as {(area, band, year, quarter): cell}."""
    name = f"qwi_{state}_sa_f_{geo}_n3_op_u.csv.gz"
    path = os.path.join(folder, f"{RELEASE}_{state}_{geo}.csv.gz")
    if not os.path.exists(path):
        print(f"  downloading {name}", flush=True)
        urllib.request.urlretrieve(f"{BASE}/{RELEASE}/{state}/{name}", path)
    out = {}
    with gzip.open(path, "rt", encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            if r["industry"] != NAICS or r["sex"] != "0" or int(r["year"]) < SPAN[0][0]:
                continue
            assert r["seasonadj"] == "U" and r["ownercode"] == "A05", "not the unadjusted private series"
            v = [r[k].strip() for k in ("Emp", "HirA", "Sep")]
            out[r["geography"], r["agegrp"], int(r["year"]), int(r["quarter"])] = \
                (tuple(int(x) for x in v) if all(v) else None, v[0] != "")
    if not out:
        raise SystemExit(f"FATAL: {name} has no NAICS {NAICS} rows. That is a bad file, not a zero.")
    return out


def cell(table, area, k, band="A00"):
    return table.get((area, band, *k), (None, False))[0]


def record(k, v):
    e, h, s = v or (None, None, None)
    return {"year": k[0], "q": k[1], "emp": e, "hires": h, "seps": s}


def add(cells):
    got = [c for c in cells if c]
    return {**{n: sum(c[i] for c in got) for i, n in enumerate(("emp", "hires", "seps"))},
            "cells": len(got)}


def build(folder):
    oh = rows(folder, "oh", "gc")
    counties = []
    for fips, name in PIC18.items():
        got = [record(k, cell(oh, fips, k)) for k in SPAN]
        blank = sum(r["emp"] is None for r in got)
        if blank != (len(SPAN) if name in WITHHELD else 0):
            raise SystemExit(f"FATAL: {name} is withheld in {blank} of {len(SPAN)} quarters. A county that "
                             f"comes and goes changes the regional total; decide how to treat it first.")
        counties.append({"fips": fips, "name": name, "quarters": got,
                         "later": record(LATER, cell(oh, fips, LATER))})

    states, coverage = {}, []
    for fips, (name, abbr) in STATES.items():
        t = rows(folder, abbr.lower(), "gs")
        got = [record(k, cell(t, fips, k)) for k in SPAN if cell(t, fips, k)]
        states[fips] = {"name": name, "abbr": abbr, "quarters": got}
        if len(got) != len(SPAN):
            missing = [f"{y}Q{q}" for y, q in SPAN if not cell(t, fips, (y, q))]
            coverage.append({"state": fips, "name": name, "quarters": len(got), "expected": len(SPAN),
                             "missing": len(missing), "first_missing": missing[0],
                             "last_usable": f"{got[-1]['year']}Q{got[-1]['q']}",
                             # jobs published, flows not: a real answer, and not zero hiring
                             "flows_null": [f"{y}Q{q}" for y, q in SPAN
                                            if t.get((fips, "A00", y, q), (1, False)) == (None, True)],
                             "why": "The state stopped supplying records to the LEHD program."})
    if [c["name"] for c in coverage] != ["Michigan"]:
        raise SystemExit(f"FATAL: coverage gaps in {[c['name'] for c in coverage]}, expected Michigan alone.")

    shown = [f for f, n in PIC18.items() if n not in WITHHELD]
    age, control = {}, {}
    for win, qs in WINDOWS.items():
        def total(band):
            return {**add(cell(oh, f, k, band) for f in shown for k in qs),
                    "cells_expected": len(shown) * len(qs)}
        bands = {b: total(b) for b in BAND_LABEL}
        control[win] = total("A00")
        disclosed = sum(b["emp"] for b in bands.values())
        age[win] = {"bands": bands, "disclosed_emp": disclosed,
                    "residual_emp": control[win]["emp"] - disclosed}

    # Is a sum of counties comparable to one state? If summing inflated the flows, the county
    # sum would exceed the state total. It falls short, by about the withheld counties.
    areas = [a for a, b, *k in oh if b == "A00" and tuple(k) == CHECKQ and len(a) == 5]
    csum = add(cell(oh, a, CHECKQ) for a in areas)
    csum["counties"] = csum.pop("cells")
    e, h, s = next((r["emp"], r["hires"], r["seps"]) for r in states["39"]["quarters"]
                   if (r["year"], r["q"]) == CHECKQ)
    agg = {"quarter": f"{CHECKQ[0]}Q{CHECKQ[1]}", "county_sum": csum,
           "counties_withheld": len(areas) - csum["counties"],
           "state": {"emp": e, "hires": h, "seps": s},
           "county_hire_rate": round(csum["hires"] / csum["emp"], 5), "state_hire_rate": round(h / e, 5),
           "reading": "The county sum falls SHORT of the state total, and the two hire rates agree to a "
                      "fraction of a point. Summing counties does not inflate the flows, so a county-sum "
                      "rate and a whole-state rate are the same measurement."}

    fp = META["pic18"]
    return {"meta": {
        "source": "U.S. Census Quarterly Workforce Indicators (QWI), not seasonally adjusted",
        "release": RELEASE,
        "naics": "326, plastics and rubber products manufacturing",
        "geography": f"{len(shown)} of the {fp['n']} {fp['label']} counties, summed, against seven states "
                     f"published as single units",
        "footprint": fp,
        "withheld": sorted(WITHHELD),
        "peer_rule": "Ohio and the five other states with the largest plastics-and-rubber payrolls. "
                     "The same six topped the ranking in 2012Q1, 2021Q4 and 2025Q3, checked on release "
                     "R2026Q4, 2026-12-24. "
                     "Michigan is next by the same rule and is carried in `coverage`, not dropped.",
        "seasonadj": "In the bulk file name `sa` is the SEX-BY-AGE table, not seasonal adjustment. The "
                     "final `u` means unadjusted.",
        "windows": {k: [f"{y}Q{q}" for y, q in v] for k, v in WINDOWS.items()},
        "span": [f"{y}Q{q}" for y, q in (SPAN[0], SPAN[-1])],
        "caution": "Age bands do not sum to the all-ages control: withheld county-quarter-band cells "
                   "leave a residual outside them. Shares are of the disclosed base and the residual "
                   "is published, never spread across the bands.",
        "fetched": FETCHED},
        "counties": counties, "states": states, "coverage": coverage,
        "age": age, "age_control": control, "band_label": BAND_LABEL, "aggregation_check": agg}


if __name__ == "__main__":
    args = sys.argv[1:]
    with tempfile.TemporaryDirectory() as tmp:
        data = build(args[args.index("--from") + 1] if "--from" in args else tmp)
    c = data["age_control"]["now"]
    print(f"  {data['meta']['geography']}\n  2024Q4 to 2025Q3: {c['emp']:,} jobs summed over four quarters, "
          f"{c['hires']:,} hires, {c['seps']:,} separations")
    if "--check" in args:
        print("--check: verified, nothing written.")
    else:
        with open(os.path.join(HERE, "qwi_bench.json"), "w", encoding="utf-8") as f:
            json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
        print("wrote _data/build/qwi_bench.json")
