"""The other direction, and the Ohio-only basis: two things the commute matrix cannot say.

    python _data/build/derive_laborshed_bench.py [folder holding the fetch output, default: this one]

Reads lodes.json (fetch_lodes.py) and lodes_resident.json (fetch_lodes_resident.py).

  1. THE RECIPROCAL. "Only 48 percent of Summit's jobs are held by Summit residents" says
     nothing about where Summit's residents work. Those are different populations with
     different denominators. Both are computed here, from the same instrument, and never
     summed or subtracted.

  2. THE OHIO-ONLY BASIS. Each county's own-resident share counting only jobs held by Ohio
     residents (LODES `main`). It runs higher than the page's share wherever people from
     other states hold jobs, most of all in Ashtabula. The download names the basis.

THE PEER COMPARISON IS NOT REBUILT (2026-12-24). It was retired from the page on 13 December
2026 (DECISIONS.md) with known faults. The last file that carried it is
_data/reference/laborshed-bench-pic12.json; fetch_lodes_peers.py is the script that fed it.
"""
import json, os, sys
from footprints import PIC18, META

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.abspath(os.path.join(HERE, "..", ".."))
RAW = sys.argv[1] if len(sys.argv) > 1 else HERE
load = lambda fn: json.load(open(os.path.join(RAW, fn), encoding="utf-8"))

work = load("lodes.json")          # workplace side, workers from any state, every pair
res = load("lodes_resident.json")  # resident side
for fn, d in (("lodes.json", work), ("lodes_resident.json", res)):
    if d["meta"]["footprint"]["key"] != "pic18":
        raise SystemExit(f"derive_laborshed_bench: {fn} is not a PIC-18 pull; re-run its fetch script")

wjobs, wown, wohio = {}, {}, {}
for r in work["rows"]:
    w = r["work"]
    wjobs[w] = wjobs.get(w, 0) + r["jobs"]
    if r["home"].startswith("39"):
        wohio[w] = wohio.get(w, 0) + r["jobs"]
    if r["home"] == w:
        wown[w] = r["jobs"]

res_by = {r["home"]: r for r in res["rows"]}
for what, got in (("lodes.json", wown), ("lodes_resident.json", res_by)):
    if set(got) != set(PIC18):
        raise SystemExit(f"{what} does not cover the footprint: missing "
                         f"{sorted(set(PIC18) - set(got))}. A partial footprint must fail the "
                         f"build, not average itself away.")

pairs = [{"county": c, "name": n, "work_jobs": wjobs[c], "work_own": round(wown[c] / wjobs[c], 4),
          "res_jobs": res_by[c]["workers_total"], "res_own": res_by[c]["own_share"],
          "res_region": res_by[c]["region_share"]} for c, n in PIC18.items()]
pairs.sort(key=lambda x: -x["res_region"])
ohio = [{"county": c, "name": n, "jobs_located": wohio[c],
         "own_share_work": round(wown[c] / wohio[c], 4)} for c, n in PIC18.items()]
ohio.sort(key=lambda r: -r["own_share_work"])
R = res["meta"]["totals"]

out = {"meta": {
    "source": "LEHD LODES8 origin-destination, 2022. Ohio, plus the files for PA, WV, IN, KY and "
              "NY, which is where an Ohio resident working across a state line appears. Census "
              "has published no 2022 file for Michigan.",
    "row": "one county, measured in both directions: jobs located in it, and jobs held by "
           "its residents. JOBS, not people.",
    "bases": "In pairs, jobs located count workers from any state; residents’ jobs count work in "
             "Ohio, PA, WV, IN, KY and NY only, so their shares run slightly high. ohio_only counts "
             "only jobs held by Ohio residents, so its shares run higher than the page’s.",
    "footprint": META["pic18"],
    "not_the_cluster": "These are all-job totals for the whole economy. The three broad LODES "
                       "industry groups cannot isolate polymer industries.",
    "fetched": res["meta"]["fetched"]},
    "pairs": pairs,
    "ohio_only": ohio,
    "totals": {"res_jobs": R["resident_jobs"], "res_region_share": R["region_share"],
               "res_own_share": R["own_county_share"], "out_of_state_share": R["out_of_state_share"]}}

p = os.path.join(WEB, "laborshed", "data", "bench.json")
json.dump(out, open(p, "w", encoding="utf-8"), separators=(",", ":"), ensure_ascii=False)
print(f"wrote {p}: {len(pairs)} counties; {R['region_share']:.1%} of residents' jobs are inside PIC-18")
