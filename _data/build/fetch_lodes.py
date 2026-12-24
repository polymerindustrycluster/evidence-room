"""LODES — the labor shed. Where the people who work here actually live.

ACS says how many credential-holders live in the footprint. QCEW says how many jobs sit
in it. Neither says whether those are the same people, and for a cluster whose recruiting
pitch is regional, that is the load-bearing question: where do jobholders live, and
how much of the workforce is imported from outside the footprint entirely?

LODES answers it from the same LEHD job-level frame that produces QWI.

WHAT A ROW IS
  One (home county, work county) count of JOBS, not people and not commuters. A worker
  holding two jobs appears twice. Both ends are addresses on file:
  the work end is the establishment, the home end is the worker's residence on file.

  JT00 = all jobs. This extraction uses S000, the all-industry total. LODES OD also
  provides three broad industry groups (SI01-SI03), not polymer industries. WAC and RAC
  contain finer sectors but do not supply polymer-specific origin-destination links.
  Census specification: https://lehd.ces.census.gov/data/lodes/LODES8/LODESTechDoc8.0.pdf p5.

FOOTPRINT: PIC-18 work end, per footprints.py — federal source (PIC-12 until 2026-12-24). The
HOME end is deliberately unbounded: the whole point is to see how much labor arrives from outside.

EVERY COUNTY PAIR IS KEPT. Until 2026-12-24 the output held the 4,000 largest pairs, which left
2,552 jobs out of the county rows. On eighteen counties the same cut would drop 5,397 and move
county shares (Ashtabula 68.5 to 69.0 percent) with no record changed, so the cut is gone.
"""
import csv, gzip, io, json, os, sys, time, urllib.request, collections
from footprints import PIC18, META

HERE = os.path.dirname(os.path.abspath(__file__))
from contact import UA  # noqa: E402  (one address, see contact.py)
# Year is an argument so a PRE-PANDEMIC baseline can be pulled with the same code path.
# That baseline is not optional colour: the 2022 shed shows Franklin County (Columbus,
# a two-hour drive) as the largest external source of the region's jobs. If Franklin was
# already large in 2019 the "remote work broke the labor shed" reading is dead and the
# pattern is an administrative artifact. One fetch decides it, so it gets a code path.
#   python fetch_lodes.py          -> 2022, writes lodes.json
#   python fetch_lodes.py 2019     -> 2019, writes lodes_2019.json
YEAR = int(sys.argv[1]) if len(sys.argv) > 1 else 2022
URL = f"https://lehd.ces.census.gov/data/lodes/LODES8/oh/od/oh_od_main_JT00_{YEAR}.csv.gz"
# "main" = both ends in Ohio. Out-of-state inflow lives in the separate `aux` file and is
# fetched too, or the shed looks artificially self-contained.
AUX = f"https://lehd.ces.census.gov/data/lodes/LODES8/oh/od/oh_od_aux_JT00_{YEAR}.csv.gz"

# Ohio county names for readable output; anything else is reported by FIPS.
OH_COUNTY = {
    "39007": "Ashtabula", "39035": "Cuyahoga", "39055": "Geauga", "39085": "Lake",
    "39093": "Lorain", "39099": "Mahoning", "39103": "Medina", "39133": "Portage",
    "39151": "Stark", "39153": "Summit", "39155": "Trumbull", "39169": "Wayne",
    "39033": "Crawford", "39077": "Huron", "39139": "Richland", "39157": "Tuscarawas",
    # Adjacent counties in NEITHER footprint that turn out to be real feeders.
    "39029": "Columbiana", "39005": "Ashland", "39019": "Carroll", "39043": "Erie",
    "39075": "Holmes", "39067": "Harrison", "39159": "Union", "39129": "Pickaway",
    # Distant metros. These are almost certainly remote work or administrative address
    # assignment, NOT commuting — see the caution in meta.
    "39041": "Delaware", "39049": "Franklin", "39061": "Hamilton", "39113": "Montgomery",
    "39095": "Lucas", "39017": "Butler", "39165": "Warren", "39151x": "-",
}


def stream(url):
    """Yield (h_county_fips, w_county_fips, jobs) from a LODES OD file."""
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=300) as resp:
        with gzip.GzipFile(fileobj=io.BufferedReader(resp)) as gz:
            rdr = csv.reader(io.TextIOWrapper(gz, encoding="utf-8"))
            head = next(rdr)
            iw, ih, is_ = head.index("w_geocode"), head.index("h_geocode"), head.index("S000")
            for row in rdr:
                # Census block GEOID: state(2)+county(3)+tract(6)+block(4). First 5 = county.
                yield row[ih][:5], row[iw][:5], int(row[is_])


flows = collections.Counter()
n_rows = 0
for label, url in (("main", URL), ("aux", AUX)):
    t0 = time.time()
    got = 0
    for h, w, jobs in stream(url):
        got += 1
        if w in PIC18:                      # work end must be in the footprint
            flows[(h, w)] += jobs
    n_rows += got
    print(f"  {label}: {got:,} block pairs in {time.time()-t0:.0f}s", flush=True)

if not flows:
    raise SystemExit("FATAL: no flows with a work end in PIC-18. Either the file layout "
                     "changed or the GEOID slice is wrong — a zero result here is a bug, "
                     "not an empty labor shed.")

total = sum(flows.values())
inside = sum(v for (h, w), v in flows.items() if h in PIC18)
rows = [{"home": h, "home_name": OH_COUNTY.get(h, h), "work": w, "work_name": PIC18[w],
         "jobs": v, "home_in_footprint": h in PIC18}
        for (h, w), v in flows.items() if v > 0]
rows.sort(key=lambda r: -r["jobs"])

out = {"meta": {
    "source": f"LEHD LODES8 origin-destination, Ohio, {YEAR}, segment JT00 (all jobs), "
              "main + aux",
    "row": "one (home county, work county) count of JOBS — not people, not commuters. "
           "A two-job worker appears twice.",
    "footprint": META["pic18"],
    "footprint_note": "The WORK end is bounded to PIC-18. The HOME end is deliberately "
                      "unbounded, because the question is how much labor arrives from "
                      "outside the footprint.",
    "no_industry": "This page uses all-job totals for the whole economy. LODES "
                   "origin-destination includes three broad industry groups (SI01-SI03), "
                   "but cannot isolate polymer industries.",
    "remote_work_caution": "The home end is the residence on file, NOT evidence of a "
                           "commute. Adjacent counties and distant metros are both "
                           "residence-of-record groups. Distance alone does not establish "
                           "travel frequency, remote work or hybrid arrangements.",
    "totals": {"jobs_worked_in_region": total,
               "home_inside_region": inside,
               "home_outside_region": total - inside,
               "share_imported": round((total - inside) / total, 4)},
    "year": YEAR,
    "fetched": time.strftime("%Y-%m-%d")}, "rows": rows}

p = os.path.join(HERE, "lodes.json" if YEAR == 2022 else f"lodes_{YEAR}.json")
json.dump(out, open(p, "w", encoding="utf-8"), separators=(",", ":"))
print(f"wrote {p} {round(os.path.getsize(p)/1024)} KB — {total:,} jobs worked in PIC-18, "
      f"{inside:,} live inside ({inside/total:.1%}), {total-inside:,} imported "
      f"({(total-inside)/total:.1%}), {len(rows):,} county pairs")
