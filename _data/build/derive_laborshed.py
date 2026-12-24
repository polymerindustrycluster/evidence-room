"""The commute matrix — where the people who work in each PIC-18 county live.

    python _data/build/derive_laborshed.py [folder holding the fetch output, default: this one]

Reads lodes.json and lodes_2019.json (fetch_lodes.py). Run derive_laborshed_bench.py first.

WHAT ONE ROW IS
  One (home county, work county) count of JOBS. Not people: a worker holding two jobs is
  counted twice. Not commuters: both ends are addresses on file, so the home end
  is a residence on file, not evidence that anyone travelled.

THE FORM DECISION
  The question is "what share of each county's jobs are held by its own residents", which is a
  value per (home, work) cell — a matrix. The finding is the WEAK DIAGONAL. The page draws the
  diagonal as bars; the matrix ships in the data and the downloads.

THE BENCHMARK
  A self-contained labor market would be a bright diagonal and nothing else. That is the
  comparison every cell is read against, and it is why the diagonal gets its own scale.

WHAT IS UNCERTAIN
  This extraction uses all-job totals, not the polymer cluster. LODES OD's three broad
  industry groups cannot isolate polymer industries. Bordering and distant counties are
  residence groups; neither measures trips or telework. Distant residence existed in
  2019, which does not identify how the pandemic affected it.

EVERY PAIR COUNTS. Until 2026-12-24 (PIC-12) the county rows held the 4,000 largest pairs and
came to 2,552 jobs short of the total. They now hold every pair, so rows and total agree.
"""
import json, os, sys, collections
from footprints import PIC18, META

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.abspath(os.path.join(HERE, "..", ".."))
RAW = sys.argv[1] if len(sys.argv) > 1 else HERE
NAME = {k: v for k, v in PIC18.items()}
SOURCE = ("LEHD LODES8 origin-destination, Ohio, 2022, 2019 as baseline; "
          "five other states for residents’ jobs")

# Counties that share a border with one of the eighteen, from the Census county adjacency file,
# https://www2.census.gov/geo/docs/reference/county_adjacency.txt (read 2026-12-24). A rule, not
# the hand-picked Ohio list the twelve-county file used.
ADJACENT = {"39019": "Carroll", "39031": "Coshocton", "39033": "Crawford", "39059": "Guernsey",
            "39067": "Harrison", "39075": "Holmes", "39081": "Jefferson", "39083": "Knox",
            "39117": "Morrow", "39123": "Ottawa", "39143": "Sandusky", "39147": "Seneca",
            "42007": "Beaver, PA", "42039": "Crawford, PA", "42049": "Erie, PA",
            "42073": "Lawrence, PA", "42085": "Mercer, PA", "54029": "Hancock, WV"}
# Seven Ohio metro counties too far for a daily journey: a JUDGMENT, not something LODES encodes.
DISTANT = {"39049": "Franklin (Columbus)", "39095": "Lucas (Toledo)",
           "39061": "Hamilton (Cincinnati)", "39113": "Montgomery (Dayton)",
           "39041": "Delaware", "39017": "Butler", "39165": "Warren"}
assert not (set(ADJACENT) | set(DISTANT)) & set(PIC18) and not set(ADJACENT) & set(DISTANT)


def load(fn):
    """cells = the PIC-18 interior; ext = external homes by county;
    ext_by_work = external homes PER WORK COUNTY, which is the part the denominator needs."""
    d = json.load(open(os.path.join(RAW, fn), encoding="utf-8"))
    if d["meta"]["footprint"]["key"] != "pic18":
        raise SystemExit(f"derive_laborshed: {fn} is not a PIC-18 pull; re-run fetch_lodes.py")
    cells, ext, ext_by_work = {}, collections.Counter(), collections.defaultdict(collections.Counter)
    for r in d["rows"]:
        if r["home_in_footprint"]:
            cells[(r["home"], r["work"])] = r["jobs"]
        else:
            ext[r["home"]] += r["jobs"]
            ext_by_work[r["work"]][r["home"]] += r["jobs"]
    return d["meta"], cells, ext, ext_by_work


meta22, cells, ext22, ext_by_work = load("lodes.json")
_, _, ext19, _ = load("lodes_2019.json")
outside = {w: sum(c.values()) for w, c in ext_by_work.items()}

# DENOMINATOR: every job worked in the county, INCLUDING those held from outside PIC-18.
# Dividing by the interior only would inflate every in-county share, and only the full
# denominator supports the claim that most people working there live somewhere else.
def total_jobs(c):
    return sum(v for (h, w), v in cells.items() if w == c) + outside.get(c, 0)

order = sorted(PIC18, key=lambda c: -total_jobs(c))
label = lambda k: ADJACENT.get(k) or DISTANT.get(k) or k
matrix = []
for w in order:                                   # a row is a WORK county
    jobs = total_jobs(w)
    far, far_jobs = ext_by_work[w].most_common(1)[0]
    row = {"work": w, "work_name": NAME[w], "jobs_total": jobs,
           "outside": outside.get(w, 0),
           "outside_share": round(outside.get(w, 0) / jobs, 4) if jobs else 0,
           # the one county outside the eighteen whose residents hold the most jobs here
           "top_outside": {"home": far, "home_name": label(far), "jobs": far_jobs},
           "cells": [{"home": h, "home_name": NAME[h],
                      "jobs": cells.get((h, w), 0),
                      "share": round(cells.get((h, w), 0) / jobs, 4) if jobs else 0,
                      "diagonal": h == w} for h in order]}
    row["in_county"] = row["cells"][order.index(w)]["share"]
    matrix.append(row)

def bucket(ext):
    a = sum(v for k, v in ext.items() if k in ADJACENT)
    d = sum(v for k, v in ext.items() if k in DISTANT)
    return {"adjacent": a, "distant": d, "other": sum(ext.values()) - a - d}

b19, b22 = bucket(ext19), bucket(ext22)
top_ext = sorted(({"fips": k, "name": label(k),
                   "kind": "adjacent" if k in ADJACENT else
                           "distant" if k in DISTANT else "other",
                   "jobs_2022": v, "jobs_2019": ext19.get(k, 0)}
                  for k, v in ext22.items() if v >= 2000), key=lambda r: -r["jobs_2022"])

T = meta22["totals"]
assert sum(r["jobs_total"] for r in matrix) == T["jobs_worked_in_region"], "rows and total disagree"
assert sum(cells.values()) == T["home_inside_region"], "interior cells and total disagree"
assert sum(b22.values()) == T["home_outside_region"], "outside groups and total disagree"

out = {"meta": dict(
    status="PUBLISHED",
    # Masthead date: the newest input this page reads. Today that is bench.json, the
    # page's other file; run derive_laborshed_bench.py first.
    fetched=json.load(open(os.path.join(WEB, "laborshed", "data", "bench.json"),
                           encoding="utf-8"))["meta"]["fetched"],
    source=SOURCE,
    row="one (home county, work county) count of JOBS, not people and not commuters. "
        "A two-job worker appears twice.",
    footprint=META["pic18"],
    no_industry="This page uses all-job totals for the whole economy. LODES "
                "origin-destination includes three broad industry groups (SI01-SI03), "
                "but cannot isolate polymer industries.",
    not_a_commute="The home end is a residence on file, not evidence of a journey. Nothing "
                  "here counts a trip.",
    baseline="The 2019 records establish that distant residence existed before the "
             "pandemic. They do not identify a pandemic effect, commuting or telework.",
    split_is_judgment="Adjacent means sharing a border with one of the eighteen counties. "
                      "Distant is a judgment about distance: seven Ohio metro counties.",
    year=2022, baseline_year=2019),
  "matrix": matrix,
  "order": [{"fips": c, "name": NAME[c]} for c in order],
  "totals": T,
  "external": {"2019": b19, "2022": b22, "top": top_ext}}

assert all(len(r["cells"]) == 18 for r in matrix) and len(matrix) == 18, \
    "matrix must be a complete 18x18 — a missing cell is a hole, not a zero"
p = os.path.join(WEB, "laborshed", "data", "laborshed.json")
json.dump(out, open(p, "w", encoding="utf-8"), separators=(",", ":"), ensure_ascii=False)
lo = min(matrix, key=lambda r: r["in_county"])
hi = max(matrix, key=lambda r: r["in_county"])
print(f"wrote {p} {round(os.path.getsize(p)/1024)} KB")
print(f"  weakest diagonal {lo['work_name']} {lo['in_county']:.1%} | "
      f"strongest {hi['work_name']} {hi['in_county']:.1%}")
print(f"  external 2019 adj {b19['adjacent']:,} dist {b19['distant']:,} | "
      f"2022 adj {b22['adjacent']:,} dist {b22['distant']:,}")
