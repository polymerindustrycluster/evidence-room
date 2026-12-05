"""Count US grants by inventor address from the held PatentsView release."""

import argparse
from collections import Counter
import csv
from datetime import date
import hashlib
from io import TextIOWrapper
import json
from pathlib import Path
import re
from zipfile import BadZipFile, ZipFile


RELEASE = Path("patentsview/2026-11-23-odp-q4-2025")
LINKS = Path("uspto-patentsview/2026-12-05-er")
FILES = (
    (RELEASE, "g_patent.tsv.zip", "66fa35c7a035ae72ca8af6fa38594510239f8b52aae06418170dbcdad6fcc9a4"),
    (RELEASE, "g_cpc_current.tsv.zip", "3e117660a3446c5f9efd4fb7e8bcc39200660a9dd057ea9afa3925dbf6ee851b"),
    (RELEASE, "g_location_disambiguated.tsv.zip", "526023908343f28491ebe6ea9d0568dfae219418f9c128d8a0c4f49e0ce9d6d9"),
    (LINKS, "g_inventor_disambiguated.tsv.zip", "f1148d8c57e2c7d28062b4f572d9a9060eb537c4c62f54d69c63a047b7944385"),
    (RELEASE, "PatentsView-granted-data-dictionary-2024.pdf", "e4c59d7a366eff724b792e17ced1451cd73b1d58f26e0624cc20bada9f0d537d"),
)
TARGET = Path(__file__).resolve().parents[2] / "patents/data/patents-no-us-inventor.json"
YEARS = range(2015, 2026)
COHORTS = ("C08", "all", "utility-outside-C08")
COUNTRY = re.compile(r"[A-Z]{2}")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def projection(path, *columns):
    with ZipFile(path) as archive:
        member = path.stem
        require(archive.namelist() == [member], f"{path.name}: unexpected ZIP members")
        with archive.open(member) as stream, TextIOWrapper(stream, encoding="utf-8", newline="") as text:
            rows = csv.reader(text, delimiter="\t", strict=True)
            header = next(rows, [])
            require(all(header.count(col) == 1 for col in columns), f"{path.name}: missing or repeated column")
            indices = [header.index(col) for col in columns]
            for row in rows:
                require(len(row) == len(header), f"{path.name}: invalid row width")
                yield tuple(row[i] for i in indices)
    print(f"{path.name}: CRC verified", flush=True)


def polymer_ids(classes):
    return {grant for grant, cls in classes if cls == "C08"}


def selected_grants(register, polymer):
    seen = set()
    selected = {}
    months = set()
    latest = 0
    for grant, kind, day, withdrawn in register:
        require(grant and grant not in seen, "Missing or duplicate grant key")
        seen.add(grant)
        require(withdrawn in ("0", "1"), "Invalid withdrawn flag")
        if withdrawn == "1":
            continue
        issued = date.fromisoformat(day)
        year = issued.year
        latest = max(latest, year)
        if year == YEARS[-1]:
            months.add(issued.month)
        if year == YEARS[-1] or (year in YEARS and grant in polymer):
            selected[grant] = (year, grant in polymer, kind == "utility")
    return selected, latest, months


def location_countries(locations):
    countries = {}
    for location, country in locations:
        require(location and location not in countries, "Missing or duplicate location key")
        country = country.strip().upper()
        countries[location] = (country if COUNTRY.fullmatch(country) and country not in ("XX", "ZZ") else "")
    return countries


def address_flags(links, selected, countries):
    seen = {}
    rare_sequences = set()
    flags = {}
    for grant, sequence, location in links:
        require(grant and sequence.isascii() and sequence.isdecimal(), "Invalid inventor-link key")
        sequence = int(sequence)
        if sequence < 64:
            bit = 1 << sequence
            mask = seen.get(grant, 0)
            require(not mask & bit, "Duplicate inventor-link key")
            seen[grant] = mask | bit
        else:
            key = grant, sequence
            require(key not in rare_sequences, "Duplicate inventor-link key")
            rare_sequences.add(key)
        if grant in selected:
            country = countries.get(location, "")
            flags[grant] = flags.get(grant, 0) | (2 if country == "US" else int(not country))
    return flags


def count_grants(selected, flags):
    require(flags.keys() <= selected.keys(), "Inventor join expanded the grant keys")
    totals = Counter()
    for grant, (year, polymer, utility) in selected.items():
        flag = flags.get(grant, 1)
        bucket = "with_us" if flag & 2 else "unresolved" if flag & 1 else "all_abroad"
        cohorts = [COHORTS[0]] if polymer else []
        if year == YEARS[-1]:
            cohorts.append(COHORTS[1])
            if utility and not polymer:
                cohorts.append(COHORTS[2])
        for cohort in cohorts:
            totals[year, cohort, "grants"] += 1
            totals[year, cohort, bucket] += 1
            totals[year, cohort, "missing_links"] += grant not in flags
    return totals


def count_row(totals, year, cohort):
    keys = ("grants", "with_us", "all_abroad", "unresolved", "missing_links")
    row = {"year": year, "cohort": cohort, **{k: totals[year, cohort, k] for k in keys}}
    require(row["grants"] > 0 and row["grants"] == row["with_us"] + row["all_abroad"] + row["unresolved"]
            and 0 <= row["missing_links"] <= row["unresolved"], f"{year} {cohort}: invalid partition")
    return row


def counts(store):
    receipts = []
    for folder, name, want in FILES:
        with (store / "raw" / folder / name).open("rb") as stream:
            require(hashlib.file_digest(stream, "sha256").hexdigest() == want, f"{name}: SHA-256 mismatch")
        receipts.append({"file": name, "sha256": want,
                         "fetched": "2026-12-05" if folder == LINKS else "2026-11-23"})
        print(f"{name}: SHA-256 verified", flush=True)
    paths = [store / "raw" / folder / name for folder, name, _ in FILES]
    polymer = polymer_ids(projection(paths[1], "patent_id", "cpc_class"))
    selected, latest, months = selected_grants(
        projection(paths[0], "patent_id", "patent_type", "patent_date", "withdrawn"), polymer
    )
    require(latest == YEARS[-1] and months == set(range(1, 13)), "Grant register lacks the expected full latest year")
    countries = location_countries(projection(paths[2], "location_id", "disambig_country"))
    flags = address_flags(projection(paths[3], "patent_id", "inventor_sequence", "location_id"), selected, countries)
    print(f"{latest}: {len(months)} grant months")
    totals = count_grants(selected, flags)
    rows = [count_row(totals, year, COHORTS[0]) for year in YEARS]
    baselines = [count_row(totals, latest, cohort) for cohort in COHORTS[1:]]
    require(2 * rows[-1]["all_abroad"] > rows[-1]["grants"], "Confirmed 2025 share did not exceed half")
    for row in rows + baselines:
        low = 100 * row["all_abroad"] / row["grants"]
        high = 100 * (row["all_abroad"] + row["unresolved"]) / row["grants"]
        print(f'{row["year"]} {row["cohort"]}: {row["grants"]:,} grants | {row["with_us"]:,} US | '
              f'{row["all_abroad"]:,} abroad | {row["unresolved"]:,} unresolved | '
              f'{row["missing_links"]:,} unlinked | {low:.2f}–{high:.2f}%')
    return {
        "meta": {
            "status": "PUBLISHED",
            "source": "PatentsView, Q4 2025 grant release through 31 December 2025",
            "fetched": max(receipt["fetched"] for receipt in receipts),
            "row": "One grant year and cohort.",
            "definition": "US grants with a current Cooperative Patent Classification of C08 form the polymer cohort.",
            "limitations": "A grant without a known US inventor country is unresolved if any country or inventor link is missing.",
        },
        "receipts": receipts,
        "rows": rows,
        "baselines": baselines,
    }


def self_test():
    polymer = polymer_ids([("a", "C08"), ("a", "C08"), ("b", "C08"), ("c", "C08"), ("e", "C08")])
    register = [(g, "utility", "2025-01-01", "0") for g in "abcde"]
    selected, _, _ = selected_grants(register, polymer)
    assert selected_grants(register + [("f", "utility", "2025-01-01", "1")], polymer | {"f"})[0] == selected
    countries = location_countries([("x", " us "), ("y", " ca "), ("z", "ZZ")])
    links = [("a", "0", "z"), ("a", "1", "x"), ("b", "0", ""), ("d", "0", "y"), ("e", "0", "y")]
    totals = count_grants(selected, address_flags(links, selected, countries))
    assert count_row(totals, 2025, "C08") == {
        "year": 2025, "cohort": "C08", "grants": 4, "with_us": 1, "all_abroad": 1,
        "unresolved": 2, "missing_links": 1,
    }
    outside = count_row(totals, 2025, "utility-outside-C08")
    assert outside["grants"] == outside["all_abroad"] == 1
    print("patents-no-us-inventor self-test PASS: repeated class, two missing-country cases, missing link, utility without a class, withdrawn row excluded")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", type=Path)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true")
    mode.add_argument("--write", action="store_true")
    mode.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return
    if args.store is None:
        parser.error("--store is required for a raw recount")
    try:
        snapshot = (json.dumps(counts(args.store), indent=2, ensure_ascii=False) + "\n").encode("utf-8")
        if args.check:
            require(TARGET.read_bytes() == snapshot, "Snapshot differs from the raw recount")
            print("patents-no-us-inventor PASS: snapshot byte-identical")
        else:
            TARGET.write_bytes(snapshot)
    except (ValueError, BadZipFile, OSError, csv.Error) as exc:
        # Parser and OS errors may carry input text or a local path.
        reason = str(exc) if type(exc) is ValueError and not str(exc).startswith("Invalid isoformat") else type(exc).__name__
        raise SystemExit(f"patents-no-us-inventor FAIL: {reason}") from None


if __name__ == "__main__":
    main()
