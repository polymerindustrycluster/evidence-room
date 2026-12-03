"""Build value-per-worker/data/value-added.json from the two verified Census ZIPs.

WHAT IT ADDS. Ohio's four- and six-digit mix-adjusted value-added gaps and the
state ranks, with source receipts and the 2022 Ohio residual check.

WHAT ONE ROW IS. One year, industry depth and labour denominator for the Ohio
comparison, or one state in that year's top-ten cohort.

TRAPS. Use published NAICS 326 value added and industry labour weights.
State rank at six digits requires both labour fields for every code.
"""
import argparse
from fractions import Fraction
import json
from pathlib import Path
import sys

if sys.flags.isolated:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_value_added import CODES, PINS, extract, print_yield, write_json

OUT = Path(__file__).resolve().parents[2] / "value-per-worker/data/value-added.json"
WEIGHTS = ("EMP", "HOURS")
UNITS = {"VALADD": 1000, "EMP": 1, "HOURS": 1000}
PAIR = ("326191", "326199")
OHIO = "39"
US = "00"
EXPECTED = {
    (2017, 4): ("141358", "154959", "-8.78", "93.04", "101.11", "-7.98"),
    (2017, 6): ("141358", "149494", "-5.44", "93.04", "98.65", "-5.68"),
    (2022, 4): ("167801", "182730", "-8.17", "110.29", "120.12", "-8.18"),
    (2022, 6): ("167801", "176388", "-4.87", "110.29", "117.60", "-6.21"),
}


def available(rows, state, code, field):
    row = rows.get((state, code))
    return row is not None and row[field + "_F"] == "" and row[field] != ""


def value(rows, state, code, field):
    if not available(rows, state, code, field):
        row = rows.get((state, code))
        reason = "row missing" if row is None else (row[field + "_F"] or "blank value")
        raise ValueError(f"{state} NAICS {code} {field} unavailable ({reason})")
    return int(rows[state, code][field]) * UNITS[field]


def measures(rows, state, codes, field):
    weights = {code: value(rows, state, code, field) for code in codes}
    total = sum(weights.values())
    published = value(rows, state, "326", field)
    if total != published:
        raise ValueError(f"{state} {len(codes[0])}-digit {field} weights: {total} vs published {published}")
    dollars = value(rows, state, "326", "VALADD")
    own = Fraction(dollars, published)
    benchmark = sum(Fraction(weights[code], total) *
                    Fraction(value(rows, US, code, "VALADD"), value(rows, US, code, field))
                    for code in codes)
    return own, benchmark, own / benchmark - 1


def ohio_value_check(year, rows, codes):
    withheld = [code for code in codes if not available(rows, OHIO, code, "VALADD")]
    expected = list(PAIR) if year == 2022 and len(codes[0]) == 6 else []
    if withheld != expected or any(rows[OHIO, c]["VALADD_F"] != "D" for c in withheld):
        raise ValueError(f"{year} unexpected withheld Ohio value-added codes: {withheld}")
    released = {c: value(rows, OHIO, c, "VALADD") for c in codes if c not in withheld}
    residual = value(rows, OHIO, "326", "VALADD") - sum(released.values())
    if not withheld:
        if residual:
            raise ValueError(f"{year} Ohio industry value added differs from the published 326 total by {residual}")
        return None
    if residual != 5_330_095_000:
        raise ValueError(f"{year} Ohio withheld pair residual changed to {residual}")
    hours = [value(rows, OHIO, c, "HOURS") for c in PAIR]
    allocations = {
        "all_to_326191": (residual, 0),
        "all_to_326199": (0, residual),
        "by_hours": tuple(Fraction(residual * h, sum(hours)) for h in hours),
    }
    splits = {}
    for label, allocation in allocations.items():
        scenario = released | dict(zip(PAIR, allocation))
        gaps = {}
        for field in WEIGHTS:
            _, benchmark, published_gap = measures(rows, OHIO, codes, field)
            scenario_rate = Fraction(sum(scenario.values()), value(rows, OHIO, "326", field))
            gap = scenario_rate / benchmark - 1
            if gap != published_gap:
                raise ValueError(f"{year} Ohio residual split {label} changed the {field} gap")
            gaps[field] = float(gap * 100)
        splits[label] = gaps
    return {"codes": list(PAIR), "combined_dollars": residual, "split_gaps_pct": splits}


def ranks(rows, groups):
    suppressed = []
    states = []
    for (state, code), row in rows.items():
        if code != "326" or state == US:
            continue
        if available(rows, state, code, "EMP"):
            states.append((value(rows, state, code, "EMP"), state))
        else:
            limit = {"b": 99, "c": 249}.get(row["EMP_F"])
            if limit is None:
                raise ValueError(f"{state} NAICS 326 EMP has no rankable bound")
            suppressed.append((state, limit))
    states = sorted(states, reverse=True)
    if len(states) < 11 or states[9][0] == states[10][0] or any(limit >= states[9][0] for _, limit in suppressed):
        raise ValueError("Cannot identify the ten largest states by NAICS 326 employment")
    by_depth = {}
    for depth, codes in groups.items():
        scores, omitted = [], []
        for employment, state in states[:10]:
            label = {"fips": state, "state": rows[state, "326"]["geo"], "employees": employment}
            missing = [{"naics": code, "field": field,
                        "flag": rows.get((state, code), {}).get(field + "_F")}
                       for code in codes for field in WEIGHTS if not available(rows, state, code, field)]
            if missing and depth == 6 and state != OHIO:
                omitted.append({**label, "unavailable": missing})
            else:
                _, _, gap = measures(rows, state, codes, "HOURS")
                scores.append((gap, label))
        by_depth[str(depth)] = {
            "included": [{**label, "rank": rank, "gap_pct": float(gap * 100)}
                         for rank, (gap, label) in enumerate(sorted(scores, key=lambda x: -x[0]), 1)],
            "excluded": omitted,
        }
    return by_depth


def derive_year(year, rows, receipt):
    groups = {depth: sorted(c for c in CODES if len(c) == depth) for depth in (4, 6)}
    comparisons = {}
    residual = None
    for depth, codes in groups.items():
        ratios = {field: measures(rows, OHIO, codes, field) for field in WEIGHTS}
        displayed = tuple(s for field, (own, us, gap) in ratios.items()
                          for s in (f"{float(own):.{0 if field == 'EMP' else 2}f}",
                                    f"{float(us):.{0 if field == 'EMP' else 2}f}", f"{float(gap * 100):.2f}"))
        if displayed != EXPECTED[year, depth]:
            raise ValueError(f"{year} {depth}-digit spec figures differ: expected {EXPECTED[year, depth]}, got {displayed}")
        print(f"{year} {depth}-digit EMP and HOURS (Ohio / US / gap %):", " ".join(displayed))
        print(f"{year} {depth}-digit Ohio weight sums: EMP {value(rows, OHIO, '326', 'EMP'):,}; "
              f"HOURS {value(rows, OHIO, '326', 'HOURS'):,}")
        comparisons[str(depth)] = {field: {"ohio": float(own), "us_at_ohio_mix": float(us),
                                           "gap_pct": float(gap * 100)}
                                   for field, (own, us, gap) in ratios.items()}
        if depth == 6:
            if ratios["HOURS"][2] > Fraction(-5, 100):
                raise ValueError(f"{year} Ohio six-digit hourly gap is under 5 percent")
            residual = ohio_value_check(year, rows, codes)
        else:
            ohio_value_check(year, rows, codes)

    if residual:
        print(f"{year} Ohio pair residual: ${residual['combined_dollars']:,}")
        for label, gaps in residual["split_gaps_pct"].items():
            print(f"  {label}: EMP {gaps['EMP']:.2f}%, HOURS {gaps['HOURS']:.2f}%")

    rankings = ranks(rows, groups)
    ohio = next(r for r in rankings["4"]["included"] if r["fips"] == OHIO)
    if ohio["rank"] != 8 or len(rankings["4"]["included"]) != 10:
        raise ValueError(f"{year} Ohio four-digit hourly rank differs from the spec")
    for depth, ranking in rankings.items():
        included = ", ".join(r["state"] for r in ranking["included"])
        excluded = ", ".join(r["state"] for r in ranking["excluded"]) or "none"
        print(f"{year} {depth}-digit hourly rank: {included}; excluded: {excluded}")

    return {"source": receipt, "ohio": comparisons, "hourly_rank": rankings,
            "ohio_withheld_pair": residual}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-dir", type=Path, help="Read archives from this directory")
    parser.add_argument("--check", action="store_true", help="Compare the rebuild with the committed JSON")
    args = parser.parse_args()
    years = {}
    for year in PINS:
        try:
            rows, receipt = extract(year, args.raw_dir)
            receipt.pop("downloaded_utc", None)
            print_yield(receipt)
            years[str(year)] = derive_year(year, rows, receipt)
        except (OSError, ValueError, KeyError, ZeroDivisionError) as error:
            raise SystemExit(f"{year}: {error}") from error
    result = {"meta": {"source": "U.S. Census Bureau Economic Census",
                       "scope": "NAICS 326; Ohio compared with U.S. rates at Ohio's industry mix",
                       "units": {"EMP": "dollars per employee", "HOURS": "dollars per production-worker hour",
                                 "gap_pct": "percent difference from U.S. benchmark"},
                       "rank": "Four- and six-digit hourly gaps among the ten largest states by employment. "
                               "The six-digit rank requires all published industry labour cells."},
              "years": years}
    if args.check:
        if result != json.loads(OUT.read_text(encoding="utf-8")):
            raise SystemExit(f"{OUT} differs from the Census rebuild")
        print("PASS: spec figures and committed JSON match the Census rebuild")
    else:
        write_json(OUT, result)
        print(OUT)


if __name__ == "__main__":
    main()
