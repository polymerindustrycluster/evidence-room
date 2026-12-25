"""Derive the remaining five prototype datasets from the raw pulls in this folder.

WHAT A ROW IS, per source — these never share an axis:
  qwi_bench.json  one (county, year, quarter) cell of Census QWI, NAICS 326 (derive_churn.py).
               Emp = jobs on the first day of the quarter. HirA/Sep = FLOWS of jobs
               during the quarter, so they are not comparable to a stock.
  eia.json     one (series, month) price. Units differ per series and are NOT unified.
  fred.json    one (series, month) index level. Index bases differ per series.
  usaspending  one (fiscal year, category, code) obligation total at place of
               performance — money spent IN a county, not money awarded TO a company
               headquartered there.
  qcew.json    one (year, area, NAICS) annual average; emp counts jobs.
"""
import json, os, collections, statistics as st

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.abspath(os.path.join(HERE, "..", ".."))
load = lambda n: json.load(open(os.path.join(HERE, n), encoding="utf-8"))


def out(artifact, name, obj):
    d = os.path.join(WEB, artifact, "data")
    os.makedirs(d, exist_ok=True)
    p = os.path.join(d, name)
    json.dump(obj, open(p, "w", encoding="utf-8"), separators=(",", ":"))
    print(f"  {artifact}/data/{name}  {round(os.path.getsize(p)/1024)} KB")


# ------------------------------------------------------------------ 1. CHURN
# Its own script since 2026-12-24: the page is on PIC-18, the ones left here are not.
from derive_churn import derive as derive_churn
out("churn", "churn.json", derive_churn(load("qwi_bench.json")))

# ------------------------------------------------------------- 2. COST SCISSORS
print("cost-scissors")
eia, fred = load("eia.json")["rows"], load("fred.json")["rows"]
series = collections.defaultdict(list)
# Energy is the feedstock stage for the parts of this cluster that buy hydrocarbons;
# FRED rows carry their own stage, assigned when fetched.
for r in eia:
    series[(r["label"], r["unit"], "EIA", "feedstock")].append((r["date"], r["value"]))
for r in fred:
    series[(r["label"], "usd_per_barrel" if r["series"] == "WTISPLC" else "index", "FRED", r.get("stage", "context"))].append(
        (r["date"], r["value"]))
BASE = "2019-01-01"
scissors = []
for (label, unit, src, stage), pts in series.items():
    pts.sort()
    base = next((v for d, v in pts if d >= BASE), None)
    if not base:
        continue
    idx = [{"date": d, "value": v, "index": round(v / base * 100, 2)}
           for d, v in pts if d >= "2015-01-01"]
    # The pass-through question: how much of the run-up above the base has come back?
    post = [p for p in idx if p["date"] >= BASE]
    peak = max(post, key=lambda p: p["index"]) if post else None
    now = post[-1] if post else None
    retraced = None
    if peak and now and peak["index"] > 100:
        retraced = round((peak["index"] - now["index"]) / (peak["index"] - 100), 4)
    scissors.append({"label": label, "unit": unit, "source": src, "stage": stage,
                     "base": BASE, "base_value": base,
                     "peak": peak, "now": now, "retraced": retraced,
                     "points": idx})
out("cost-scissors", "scissors.json", {
    "meta": {"status": "PUBLISHED",
             "sources": "U.S. EIA (gas and electricity) and FRED (WTI crude oil; BLS producer price indexes)",
             "row": "one (series, month) observation",
             "rebasing": f"Every series is indexed to 100 at {BASE}. Levels are in different "
                         "units ($/MMBtu, dollars per barrel of crude oil, ¢/kWh, index points) and are NEVER drawn on a shared "
                         "value axis. Indexing is what makes one axis honest.",
             "caution": "An index shows relative movement from the base month only. A series "
                        "that starts high and stays flat looks identical to one that is cheap "
                        "and flat.",
             "stages": "feedstock -> resin -> product. The chain has three links, and 'did "
                       "output prices follow input prices down' is unanswerable with only "
                       "the last one. Retracement is the share of a series' rise above its "
                       "base month that has since come back.",
             "base_month_bias": "January 2019 is a WINTER month, so gas enters the index at "
                                "a seasonal high and its later fall looks larger than an "
                                "annual-average base would show. The stage ORDERING below is "
                                "robust to that; the exact percentages are not.",
             "not_margin": "An output index rising faster than an input index is NOT a "
                           "margin. These selling-price indexes do not separately measure "
                           "labor, freight, energy, packaging or a producer’s full costs. "
                           "It is a gap between two published indexes."},
    "series": scissors})
print(f"  {len(scissors)} series, indexed to {BASE}")

# ------------------------------------------------- 3. WAGES vs CONCENTRATION
# Its own script since 2026-12-24: the page is on PIC-18, the ones left here are not.
from derive_wages import derive as derive_wages
out("wages", "wages.json", derive_wages(load("qcew.json")))

# ------------------------------------------------------------ 4. FEDERAL MONEY
# A scoped producer also permits federal-only rebuilding from a private raw directory.
from derive_federal import derive as derive_federal
out("federal-money", "federal.json", derive_federal(os.environ.get("FEDERAL_RAW_DIR", HERE)))

# ---------------------------------------------------------------- 5. REVISIONS
print("revisions")
v = load("fred_vintages.json")["rows"]
per = collections.defaultdict(list)
for r in v:
    per[(r["series"], r["label"], r["date"])].append(r)
revised = []
for (sid, label, date), rows in sorted(per.items()):
    rows.sort(key=lambda r: r["vintage_start"])
    vals = [r["value"] for r in rows]
    if len(vals) < 2:
        continue
    revised.append({"series": sid, "label": label, "date": date,
                    "first": vals[0], "latest": vals[-1], "revisions": len(vals) - 1,
                    "delta": round(vals[-1] - vals[0], 4),
                    "pct": round((vals[-1] - vals[0]) / vals[0] * 100, 3) if vals[0] else None,
                    "path": [{"v": r["value"], "from": r["vintage_start"]} for r in rows]})
out("revisions", "revisions.json", {
    "meta": {"status": "PUBLISHED",
             "source": "ALFRED, the archival vintages behind FRED",
             # Masthead date: the newest vintage in the archive (as_of, not fetched: the
             # vintage date is when ALFRED published it, not when we pulled it).
             "as_of": max(r["vintage_start"] for r in v),
             "row": "one (series, reference month) with the versions on record for it",
             "why": "A published number is an estimate that keeps moving. Charts normally show "
                    "only the latest vintage, which hides that entirely.",
             "span": [min(r["date"] for r in revised), max(r["date"] for r in revised)]
                     if revised else None},
    "periods": revised,
    "all": [{"series": r["series"], "date": r["date"], "value": r["value"],
             "vintage": r["vintage_start"]} for r in v]})
print(f"  {len(revised)} periods that were revised at least once, of {len(per)} total")
print("\ndone")
