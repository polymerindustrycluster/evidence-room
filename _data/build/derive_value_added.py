"""Build value-per-worker/data/value-added.json from the two verified Census ZIPs.

WHAT IT ADDS. Ohio's four- and six-digit mix-adjusted value-added gaps and the
state ranks, with source receipts and the 2022 Ohio residual check. Also the
cluster's county count, each year's count of county rows for NAICS 326, and
Ohio's capital spending against US rates at Ohio's industry mix.

WHAT ONE ROW IS. One year, industry depth and labour denominator for the Ohio
comparison, or one state in that year's top-ten cohort.

TRAPS. Use published NAICS 326 value added and industry labour weights.
Six-digit rank bounds use only published hours and the NAICS 326 hours total.
"""
import argparse
import csv
from fractions import Fraction
import io
import json
from pathlib import Path
import sys

if sys.flags.isolated:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_value_added import CODES, PINS, extract, print_yield, read_archive, write_json
from footprints import PIC18

OUT = Path(__file__).resolve().parents[2] / "value-per-worker/data/value-added.json"
WEIGHTS = ("EMP", "HOURS")
UNITS = {"VALADD": 1000, "CEXTOT": 1000, "EMP": 1, "HOURS": 1000}
PAIR = ("326191", "326199")
OHIO = "39"
US = "00"
EXPECTED = {
    (2017, 4): ("141358", "154959", "-8.78", "93.04", "101.11", "-7.98"),
    (2017, 6): ("141358", "149494", "-5.44", "93.04", "98.65", "-5.68"),
    (2022, 4): ("167801", "182730", "-8.17", "110.29", "120.12", "-8.18"),
    (2022, 6): ("167801", "176388", "-4.87", "110.29", "117.60", "-6.21"),
    (2017, "rank"): (6, 6, 10),
    (2022, "rank"): (7, 7, 10),
    (2017, "bounds"): {
        "06": (3.45, 3.45), "13": (18.10, 19.49), "17": (14.09, 14.09),
        "18": (-21.51, -21.51), "26": (-9.44, -9.16), "37": (-5.87, -5.87),
        "39": (-5.68, -5.68), "42": (0.56, 0.56), "48": (4.37, 5.46),
        "55": (-5.97, -5.97),
    },
    (2022, "bounds"): {
        "06": (13.42, 13.42), "13": (18.34, 18.70), "17": (3.82, 4.02),
        "18": (-10.60, -7.76), "26": (-11.08, -10.96), "37": (-6.58, -6.58),
        "39": (-6.21, -6.21), "42": (-0.25, -0.25), "48": (2.85, 3.38),
        "55": (-0.40, -0.31),
    },
    (2017, "industries"): (52, 8, 16),
    (2022, "industries"): (52, 7, 14),
    (2017, "rest_of_us"): -6.51,
    (2017, "326199"): (82.26, 91.11),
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


def measures(rows, state, codes, field, *, numerator="VALADD"):
    weights = {code: value(rows, state, code, field) for code in codes}
    total = sum(weights.values())
    published = value(rows, state, "326", field)
    if total != published:
        raise ValueError(f"{state} {len(codes[0])}-digit {field} weights: {total} vs published {published}")
    dollars = value(rows, state, "326", numerator)
    own = Fraction(dollars, published)
    benchmark = sum(Fraction(weights[code], total) *
                    Fraction(value(rows, US, code, numerator), value(rows, US, code, field))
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


def check_hourly_rank(bounds, cohort):
    if len(cohort) != 10 or set(bounds) != cohort:
        raise ValueError("Six-digit hourly rank must cover all ten states")
    ohio_low, ohio_high = bounds[OHIO]
    peers = {state: (low, high) for state, (low, high) in bounds.items() if state != OHIO}
    rank_low = 1 + sum(low > ohio_high for low, _ in peers.values())
    overlap = [state for state, (low, high) in peers.items() if low <= ohio_high and high >= ohio_low]
    rank_high = rank_low + len(overlap)
    if overlap:
        raise ValueError(f"Six-digit hourly ranges overlap Ohio's gap: {', '.join(overlap)}")
    if rank_low <= 5:
        raise ValueError(f"Ohio reaches the top half at rank {rank_low}")
    return {"rank_low": rank_low, "rank_high": rank_high, "of": len(cohort)}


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
    cohort = states[:10]
    codes = groups[6]
    us_rates = {c: Fraction(value(rows, US, c, "VALADD"), value(rows, US, c, "HOURS")) for c in codes}
    four, six, bounds = [], [], {}
    for employment, state in cohort:
        label = {"fips": state, "state": rows[state, "326"]["geo"], "employees": employment}
        _, _, gap = measures(rows, state, groups[4], "HOURS")
        four.append((gap, label))

        hours = value(rows, state, "326", "HOURS")
        weights = {c: value(rows, state, c, "HOURS") for c in codes if available(rows, state, c, "HOURS")}
        unknown_rates = [us_rates[c] for c in codes if c not in weights]
        unassigned = hours - sum(weights.values())
        if unassigned < 0 or (unassigned and not unknown_rates):
            raise ValueError(f"{state} six-digit hourly rank has unreconciled hours: {unassigned}")
        known = sum(weight * us_rates[c] for c, weight in weights.items())
        implied_low = known + unassigned * min(unknown_rates, default=0)
        implied_high = known + unassigned * max(unknown_rates, default=0)
        dollars = value(rows, state, "326", "VALADD")
        low = Fraction(dollars, implied_high) - 1
        high = Fraction(dollars, implied_low) - 1
        bounds[state] = (low, high)
        six.append((high, {**label, "gap_low_pct": float(low * 100), "gap_high_pct": float(high * 100),
                           "exact": low == high, "cells_published": len(weights),
                           "hours": hours, "unassigned_hours": unassigned}))

    ohio_rank = check_hourly_rank(bounds, {state for _, state in cohort})
    return {
        "4": {"included": [{**label, "rank": rank, "gap_pct": float(gap * 100)}
                           for rank, (gap, label) in enumerate(sorted(four, key=lambda x: -x[0]), 1)],
              "excluded": []},
        "6": {"included": [label for _, label in sorted(six, key=lambda x: -x[0])], "ohio": ohio_rank},
    }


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
    six = rankings["6"]
    printed_bounds = {r["fips"]: (round(r["gap_low_pct"], 2), round(r["gap_high_pct"], 2))
                      for r in six["included"]}
    if printed_bounds != EXPECTED[year, "bounds"]:
        raise ValueError(f"{year} six-digit hourly bounds differ: {printed_bounds}")
    ohio_rank = six["ohio"]
    if (ohio_rank["rank_low"], ohio_rank["rank_high"], ohio_rank["of"]) != EXPECTED[year, "rank"]:
        raise ValueError(f"{year} Ohio six-digit hourly rank differs: {ohio_rank}")
    print(f"{year} four-digit hourly rank:", ", ".join(r["state"] for r in rankings["4"]["included"]))
    print(f"{year} six-digit hourly rank: Ohio {ohio_rank['rank_low']} to {ohio_rank['rank_high']} of {ohio_rank['of']}")
    for state in six["included"]:
        print(f"  {state['state']}: {state['gap_low_pct']:+.2f}% to {state['gap_high_pct']:+.2f}%; "
              f"{state['cells_published']}/16 cells, {state['hours']:,} hours, {state['unassigned_hours']:,} unassigned")

    released = [c for c in groups[6] if available(rows, OHIO, c, "VALADD")]
    hours = {c: value(rows, OHIO, c, "HOURS") for c in groups[6]}
    us_hours = {c: value(rows, US, c, "HOURS") for c in groups[6]}
    us_dollars = {c: value(rows, US, c, "VALADD") for c in groups[6]}
    dollars = {c: value(rows, OHIO, c, "VALADD") for c in released}
    ohio_hours = value(rows, OHIO, "326", "HOURS")
    implied = sum(hours[c] * Fraction(us_dollars[c] - dollars[c], us_hours[c] - hours[c]) for c in released)
    if residual:
        pair_hours = sum(hours[c] for c in PAIR)
        implied += pair_hours * Fraction(sum(us_dollars[c] for c in PAIR) - residual["combined_dollars"],
                                         sum(us_hours[c] for c in PAIR) - pair_hours)
    rest_gap = float((value(rows, OHIO, "326", "VALADD") / implied - 1) * 100)
    if (year, "rest_of_us") in EXPECTED and round(rest_gap, 2) != EXPECTED[year, "rest_of_us"]:
        raise ValueError(f"{year} rest-of-US hourly gap differs: {rest_gap:.2f}%")

    share = Fraction(hours["326199"] * 100, ohio_hours)
    ohio_rate = Fraction(dollars["326199"], hours["326199"]) if "326199" in dollars else None
    us_rate = Fraction(us_dollars["326199"], us_hours["326199"])
    above_us = sum(dollars[c] * us_hours[c] > us_dollars[c] * hours[c] for c in released)
    if (round(share), above_us, len(released)) != EXPECTED[year, "industries"]:
        raise ValueError(f"{year} industry hours share or count above the US rate differs")
    if (year, "326199") in EXPECTED and (round(float(ohio_rate), 2), round(float(us_rate), 2)) != EXPECTED[year, "326199"]:
        raise ValueError(f"{year} 326199 hourly rates differ")
    print(f"{year} six-digit rest-of-US hourly gap: {rest_gap:.2f}%")
    ohio_rate_text = f"${float(ohio_rate):.2f}" if ohio_rate is not None else "withheld"
    print(f"{year} 326199: {float(share):.2f}% of Ohio hours; Ohio {ohio_rate_text}, US ${float(us_rate):.2f} per hour; "
          f"Ohio above US in {above_us} of {len(released)} published industries")
    return {"source": receipt, "ohio": comparisons, "hourly_rank": rankings,
            "ohio_withheld_pair": residual, "rest_of_us_hourly_gap_pct": rest_gap,
            "industries": {"326199": {"ohio_hours_share_pct": float(share),
                                    "ohio_value_added_per_hour": float(ohio_rate) if ohio_rate is not None else None,
                                    "us_value_added_per_hour": float(us_rate)},
                           "ohio_above_us": above_us, "ohio_value_added_published": len(released)}}


CAPITAL_EXPECTED = {
    2017: (769_154_000, 64_563, 5, (11_913, 12_424, -4.11), (11_913, 11_462, 3.94)),
    2022: (692_966_000, 68_057, 8, (10_182, 15_649, -34.93), (10_182, 12_818, -20.56)),
}


def ohio_employment_imputation(year, raw_dir):
    # The existing projection keeps disclosure flags. Read the separate imputation flag here.
    raw, _ = read_archive(year, raw_dir)
    reader = csv.DictReader(io.TextIOWrapper(io.BytesIO(raw), encoding="utf-8-sig", newline=""),
                            delimiter="|")
    flags = [r["EMP_IMP_F"] for r in reader
             if r.get("GEOTYPE", r.get("#GEOTYPE")) == "02" and r["GEOCOMP"] == "00"
             and r["ST"] == OHIO and r[f"NAICS{year}"] == "326"]
    if flags != ["2"]:
        raise ValueError(f"{year} expected Ohio employment imputation flag 2, got {flags}")
    return {"low_pct": 20, "high_pct_exclusive": 30}


def capital_spending(year, rows):
    spending = value(rows, OHIO, "326", "CEXTOT")
    employees = value(rows, OHIO, "326", "EMP")
    for field in ("CEXTOT", "EMP"):
        value(rows, US, "326", field)
    withheld = sum(rows[OHIO, code]["CEXTOT_F"] == "D" for code in CODES if len(code) == 6)
    result = {"ohio_spending_dollars": spending, "ohio_employees": employees,
              "ohio_withheld_six_digit": withheld, "six_digit_industries": sum(len(c) == 6 for c in CODES)}
    displayed = [spending, employees, withheld]
    for depth in (4, 6):
        codes = sorted(c for c in CODES if len(c) == depth)
        rates = {}
        for field in WEIGHTS:
            own, us, gap = measures(rows, OHIO, codes, field, numerator="CEXTOT")
            if year == 2022 and depth == 6 and field == "HOURS" and gap > Fraction(-5, 100):
                raise ValueError("2022 six-digit hourly capital spending gap is less than 5% below the benchmark")
            rates[field] = {"ohio": float(own), "us_at_ohio_mix": float(us), "gap_pct": float(gap * 100)}
            print(f"{year} {depth}-digit capital spending {field}: Ohio ${float(own):,.2f}, "
                  f"US at Ohio's mix ${float(us):,.2f}, gap {float(gap * 100):+.2f}%")
            if field == "EMP":
                displayed.append((round(own), round(us), round(float(gap * 100), 2)))
        result[str(depth)] = rates
    if tuple(displayed) != CAPITAL_EXPECTED[year]:
        raise ValueError(f"{year} capital spending spec figures differ: expected {CAPITAL_EXPECTED[year]}, got {displayed}")
    print(f"{year} Ohio total ${spending:,} / {employees:,} employees; "
          f"{withheld} withheld six-digit spending cells")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-dir", type=Path, required=True, help="Atlas raw store root (contains econ-census/)")
    parser.add_argument("--check", action="store_true", help="Compare the rebuild with the committed JSON")
    args = parser.parse_args()
    years = {}
    capital = {}
    for year in PINS:
        try:
            rows, receipt = extract(year, args.raw_dir)
            print_yield(receipt)
            county_rows = receipt.pop("county_rows")
            years[str(year)] = derive_year(year, rows, receipt) | {"county_rows": county_rows}
            capital[str(year)] = capital_spending(year, rows) | {
                "ohio_employment_imputation": ohio_employment_imputation(year, args.raw_dir)}
        except (OSError, ValueError, KeyError, ZeroDivisionError) as error:
            raise SystemExit(f"{year}: {error}") from error
    result = {"meta": {"source": "U.S. Census Bureau Economic Census",
                       "cluster_county_count": len(PIC18),
                       "scope": "NAICS 326; Ohio compared with U.S. rates at Ohio's industry mix",
                       "units": {"EMP": "dollars per employee", "HOURS": "dollars per production-worker hour",
                                 "gap_pct": "percent difference from U.S. benchmark"},
                       "method": "Four- and six-digit hourly gaps among the ten largest states by employment. "
                                 "Six-digit rows are ordered by their upper gap bound. Missing hours are bounded "
                                 "by assigning all unassigned hours to the missing code with the lowest or highest US rate.",
                       "derived_note": "The main US benchmark includes Ohio. The rest-of-US benchmark subtracts Ohio "
                                       "value added and hours from each US industry. Only for that benchmark in 2022, "
                                       "326191 and 326199 are pooled because Ohio's value added is withheld for both. "
                                       "Their combined Ohio value added comes from the published 326 total less released cells."},
              "years": years, "capital_spending": capital}
    if args.check:
        if result != json.loads(OUT.read_text(encoding="utf-8")):
            raise SystemExit(f"{OUT} differs from the Census rebuild")
        print("PASS: spec figures and committed JSON match the Census rebuild")
    else:
        write_json(OUT, result)
        print(OUT)


if __name__ == "__main__":
    main()
