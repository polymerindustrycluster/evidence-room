"""Build defense-awards/data/defense-awards.json from the SBA award file.

WHAT IT ADDS. Department of Defense shares by count and dollars, with annual,
firm, state and polymer comparisons and yields against the SBA directory.
WHAT ONE ROW IS. One published SBIR or STTR award record, all phases.
TRAPS. Use award year and recipient address. Keep all jurisdictions in the US
denominator. Remove the five largest Ohio recipients only from the Ohio side.
"""
import argparse
from collections import Counter, defaultdict
import csv
from decimal import Decimal
import hashlib
import json
from math import comb
from pathlib import Path
import re

OUT = Path(__file__).resolve().parents[2] / "defense-awards/data/defense-awards.json"
YEARS = ("2020", "2021", "2022", "2023")
STATES = {
    "AK": "Alaska", "AL": "Alabama", "AR": "Arkansas", "AZ": "Arizona",
    "CA": "California", "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware",
    "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "IA": "Iowa",
    "ID": "Idaho", "IL": "Illinois", "IN": "Indiana", "KS": "Kansas",
    "KY": "Kentucky", "LA": "Louisiana", "MA": "Massachusetts", "MD": "Maryland",
    "ME": "Maine", "MI": "Michigan", "MN": "Minnesota", "MO": "Missouri",
    "MS": "Mississippi", "MT": "Montana", "NC": "North Carolina", "ND": "North Dakota",
    "NE": "Nebraska", "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico",
    "NV": "Nevada", "NY": "New York", "OH": "Ohio", "OK": "Oklahoma",
    "OR": "Oregon", "PA": "Pennsylvania", "RI": "Rhode Island", "SC": "South Carolina",
    "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas", "UT": "Utah",
    "VA": "Virginia", "VT": "Vermont", "WA": "Washington", "WI": "Wisconsin",
    "WV": "West Virginia", "WY": "Wyoming",
}
POLYMER = re.compile(r"\b(polymers?|polymeric|polymerization|copolymers?|thermoplastics?|thermosets?|elastomers?|elastomeric|polyethylene|polypropylene|polyurethane|polystyrene|epoxy|epoxies)\b", re.I)
FACET = re.compile(r'<label\b[^>]*\bfor="edit-year-(\d{4})"[^>]*>\s*\1\s*\(([\d,]+)\)\s*</label>')


def interval(k, n, confidence):
    """Invert the two binomial tails for the exact 95% interval."""
    ends = []
    for lower in (True, False):
        lo, hi = 0., 1.
        terms = range(k, n + 1) if lower else range(k + 1)
        for _ in range(55):
            p = (lo + hi) / 2
            tail = sum(comb(n, i) * p**i * (1-p)**(n-i) for i in terms)
            if (tail < (100-confidence)/200) == lower:
                lo = p
            else:
                hi = p
        ends.append(round(100 * (lo + hi) / 2, 6))
    return ends


def shares(rows):
    defense = sum(d for d, _ in rows)
    dollars = sum(a for _, a in rows)
    awarded = sum(a for d, a in rows if d)
    return dict(rows=len(rows), defense=defense, dollars=float(dollars),
                defense_dollars=float(awarded), share=100*defense/len(rows),
                dollar_share=float(100*awarded/dollars))


def derive(records, directory):
    by_state, by_year, by_firm = defaultdict(list), defaultdict(list), defaultdict(list)
    ohio_year = defaultdict(list)
    polymer, redacted = Counter(), Counter()
    excluded_year = "2024"
    total = year24 = 0
    for row in records:
        total += 1
        year = row["Award Year"]
        year24 += year == excluded_year
        if year not in YEARS or row["Program"] not in ("SBIR", "STTR"):
            continue
        state = row["State"].strip().upper()
        defense = row["Agency"].strip() == "Department of Defense"
        entry = (defense, Decimal(row["Award Amount"].replace(",", "")))
        by_state[state].append(entry)
        by_year[year].append(entry)
        if defense and re.sub("[^a-z]", "", row["Abstract"].lower()) == "redacted":
            redacted["us"] += 1
            redacted["ohio"] += state == "OH"
        if state == "OH":
            ohio_year[year].append(entry)
            name = " ".join(re.findall("[a-z0-9]+", row["Company"].lower()))
            if not name:
                raise ValueError("Missing Ohio recipient")
            by_firm[hashlib.sha256(name.encode()).digest()].append(entry)
            if POLYMER.search(row["Award Title"] + " " + row["Abstract"]):
                polymer["rows"] += 1
                polymer["defense"] += defense
    ohio = shares(by_state["OH"])
    us = shares([r for rows in by_year.values() for r in rows])
    years = {}
    for year in YEARS:
        o, u = shares(ohio_year[year]), shares(by_year[year])
        years[year] = dict(ohio=o, us=u, gap=o["share"]-u["share"],
                           directory=directory[year], difference=u["rows"]-directory[year])
    ordered = sorted(by_firm, key=lambda key: (-len(by_firm[key]), key))
    top_firms = 5
    trimmed = shares([r for key in ordered[top_firms:] for r in by_firm[key]])
    trimmed.update(firms_removed=top_firms, removed=ohio["rows"]-trimmed["rows"], gap=trimmed["share"]-us["share"])
    states = sorted((dict(code=s, name=STATES[s], **shares(rows)) for s, rows in by_state.items() if s in STATES),
                    key=lambda s: (-s["share"], s["code"]))
    ranks = {}
    for cutoff in (100, 200, 500):
        cohort = [s["code"] for s in states if s["rows"] >= cutoff]
        ranks[str(cutoff)] = cohort.index("OH")+1 if "OH" in cohort else None
    polymer["confidence"] = 95
    polymer["interval"] = interval(polymer["defense"], polymer["rows"], polymer["confidence"])
    return dict(meta=dict(status="PUBLISHED", as_of="2026-12-02",
                          source="SBA award_data.csv and awards-facets.html, retrieved 2 December 2026."),
                ohio=ohio, us=us, years=years, trimmed=trimmed, ranks=ranks,
                states=[s for s in states if s["rows"] >= 200], polymer=dict(polymer),
                redacted=dict(redacted), file_rows=total, excluded_year=excluded_year, excluded_2024=year24)


def check(data, published):
    for key in ("share", "dollar_share"):
        if data["ohio"][key] - data["us"][key] < 10:
            raise ValueError("Pooled gap below ten points")
    for year, row in data["years"].items():
        if row["gap"] < 5:
            raise ValueError(f"{year} gap below five points")
    if data["trimmed"]["gap"] < 10:
        raise ValueError("Trimmed gap below ten points")
    for key in data.keys() | published.keys():
        if data.get(key) != published.get(key):
            raise ValueError(f"Published {key} differs from source")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-dir", type=Path, required=True)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    folder = args.raw_dir / "sbir/2026-12-02-er"
    facets = FACET.findall((folder / "awards-facets.html").read_text())
    directory = {y: int(n.replace(",", "")) for y, n in facets}
    if len(directory) != len(facets):
        raise ValueError("Duplicate year in directory")
    with (folder / "award_data.csv").open(encoding="utf-8-sig", newline="") as f:
        data = derive(csv.DictReader(f), directory)
    print(f"All rows {data['file_rows']}, retained {data['us']['rows']}, Ohio {data['ohio']['rows']}, excluded 2024 {data['excluded_2024']}")
    for year, row in data["years"].items():
        print(f"{year}: {row['us']['rows']} file / {row['directory']} directory ({row['difference']:+d})")
    check(data, json.loads(OUT.read_text()) if args.check else data)
    if not args.check:
        OUT.write_text(json.dumps(data, indent=2) + "\n")


if __name__ == "__main__":
    main()
