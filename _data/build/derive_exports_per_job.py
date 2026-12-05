"""Rebuild state plastics and rubber exports per polymer job from held Census and BLS files."""

import argparse
import csv
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "value-per-worker/data/exports-per-job.json"
YEARS = range(2021, 2026)
CHAPTERS = ("39", "40")
INDUSTRIES = ("3252", "3255", "326")
TRADE = "https://api.census.gov/data/timeseries/intltrade/exports/statehs"
JOBS = "https://data.bls.gov/cew/data/api/{year}/a/industry/{code}.csv"
STATES = dict(zip(
    "01 02 04 05 06 08 09 10 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56".split(),
    "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(),
    strict=True,
))

TRADE_HASHES = {
    2021: (
        "dfa94ba78a4d3be8dcc0ea390aef83652670f61947341cee7712b91a0d58f5b4",
        "15663ac31db4cd85ef1f51414362e96b245865aeed4a48dc88a838d637d3b7f6",
    ),
    2022: (
        "0a709d669580e3a50a725fc8446c50a0d465c698ee19c7706d3c94227ff4dcd9",
        "6fcba6502f55e94eacdb250945221b17146960898c1696f6c051c445ad425437",
    ),
    2023: (
        "63b861f7fc01ed6679d34ab0901b1249c10c03ce444b0c0074f0eb7503f0d72d",
        "cfe12c3fa40ee8c4e646ecd6bef70a7c0ae1b8b548163e035826f7495db9ba7f",
    ),
    2024: (
        "f91dc6538d9e4a210f45244c46fbefcfd0b7dd54ae521c391f49c63627568306",
        "a19c8da50377e2335288fbeba0eec87db698bdd8c521804ce764ec3172ee4de4",
    ),
    2025: (
        "e5b06da4d81e1c88e082bc1e74fd5e7ba5b4a79125e2142a441246ad16bb687c",
        "58ee62e4e461a3107a06436edd835fd29af85c26e93a626583f0d14a65173279",
    ),
}
JOBS_HASHES = {
    2021: (
        "d225338a01fd01aed79705efe443576218e722947e548eb559bb4c0ff4b6d4dd",
        "7df3b9675a1f6bafe29085c10030f46a8e54da0498559cc41ae24a10485a0825",
        "952382d7ed68863ef3c7bcf4bc9174e240c54077095f9c3c6c933b896afd3a1c",
    ),
    2022: (
        "cd9b90accbf7c2b0a1503b125574736a4575535e5d039ad93752daf9cad8716d",
        "6a4f19c1d8cde639d79ff76982a3d3d6ed60d407855952a4ad1e5248b0059c0c",
        "28afb74587f2a7d7f7c58f2fc480b64be9bee4bf7751c2bdbebe11691017d46d",
    ),
    2023: (
        "7398ae97e5169fdac90156f200147bd9d03c96b2f5ed99eb9403ecab854e83a2",
        "aa786b752e1b4b85ad7e847a2bcd065fb5b18e509a5c53fb2ae0ed57175cc42f",
        "5dc58c60c67b065cb3a79ce047ba381ae49838dea5743b6cf603b474b581b0c7",
    ),
    2024: (
        "2eeb7691b621baf07b101d86be09ac47727a7b2a80e607ffe5beebc4f4c49eef",
        "84cc8e9b68859605a88365437ef8c3d823b0493674df0aa82cc37d9b60ff3456",
        "3fe57abd3e94279729c25a1872b149359696487b1d0e891ad7f9ce08c97cfa05",
    ),
    2025: (
        "58a505287bb30f810df01359f806fee86371192d04c1717b5b405513bfa97cd0",
        "accecdb894110eac3d723772c868910e43ef497f58d2f70bfb8e3bd78479cb44",
        "c71a79af10f4ca18dbe0d7990fa8be4fe76822e3bd2c84d054da41f6075c445b",
    ),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read_trade(raw, year, chapter):
    header, *rows = json.loads(raw)
    expected = ["ALL_VAL_YR", "YEAR", "MONTH", "COMM_LVL", "E_COMMODITY", "CTY_CODE", "STATE"]
    duplicate_state = (year, chapter) == (2024, "39")
    require(header == (["STATE", *expected] if duplicate_state else expected),
            f"{year} HS {chapter}: wrong columns")
    values = {}
    for row in rows:
        require(len(row) == len(header) and (not duplicate_state or row[0] == row[-1]),
                f"{year} HS {chapter}: malformed row or different state columns")
        value, y, month, level, code, country, state = row[int(duplicate_state):]
        require((y, month, level, code, country) == (str(year), "12", "HS2", chapter, "-")
                and state not in values and value.isdecimal(), f"{year} HS {chapter}: invalid row {row}")
        values[state] = int(value)
    states = set(STATES.values())
    require(states <= values.keys(), f"{year} HS {chapter}: missing export cells {sorted(states - values.keys())}")
    require(values.keys() <= states | {"DC", "PR", "VI", "XX", "-"},
            f"{year} HS {chapter}: unexpected geography")
    return {state: values[state] for state in STATES.values()}


def read_jobs(raw, year, industry):
    areas = {f"{fips}000" for fips in STATES} | {"US000", "11000"}
    rows = {}
    for row in csv.DictReader(raw.splitlines()):
        area = row["area_fips"]
        if area not in areas or row["own_code"] != "5" or row["size_code"] != "0":
            continue
        level = ("1" if area == "US000" else "5") + ("6" if len(industry) == 4 else "5")
        require((row["year"], row["qtr"], row["industry_code"], row["agglvl_code"])
                == (str(year), "A", industry, level) and area not in rows,
                f"{year} NAICS {industry}: wrong or duplicate row for {area}")
        require(row["disclosure_code"] in ("", "N"), f"{year} NAICS {industry}: invalid disclosure for {area}")
        jobs = row["annual_avg_emplvl"]
        require(jobs.isdecimal(), f"{year} NAICS {industry}: invalid job count for {area}")
        rows[area] = None if row["disclosure_code"] else int(jobs)
    national = rows.pop("US000", None)
    require(national is not None, f"{year} NAICS {industry}: national jobs missing")
    released = [jobs for jobs in rows.values() if jobs is not None]
    cap = national - sum(released) + (len(released) + 3) // 2
    require(cap >= 0, f"{year} NAICS {industry}: negative job cap")
    bounds = {}
    cells = dict.fromkeys(("published", "withheld", "absent"), 0)
    for fips, state in STATES.items():
        area = f"{fips}000"
        jobs = rows.get(area)
        if jobs is None:
            bounds[state] = [0, cap]
            cells["withheld" if area in rows else "absent"] += 1
        else:
            bounds[state] = [jobs, jobs]
            cells["published"] += 1
    return bounds, cells


def select_states(bounds):
    group = sorted(bounds, key=lambda state: bounds[state][0], reverse=True)[:10]
    floor = bounds[group[-1]][0]
    outsider = max(high for state, (_, high) in bounds.items() if state not in group)
    require(floor > outsider, f"2024 cohort can change: floor {floor}, outsider cap {outsider}")
    return group, floor, outsider


def job_ratios(dollars, bounds):
    low, high = bounds
    require(0 < low <= high, f"invalid cohort job bounds {bounds}")
    return Fraction(dollars, high), Fraction(dollars, low)


def ohio_rank(ratios):
    ohio_low, ohio_high = ratios["OH"]
    peers = [bounds for state, bounds in ratios.items() if state != "OH"]
    rank = [1 + sum(low > ohio_high for low, _ in peers),
            1 + sum(high >= ohio_low for _, high in peers)]
    require(rank == [7, 7], f"Ohio rank changed to {rank}")
    return rank


def derive(raw_dir):
    receipts = []

    def checked(path, expected, url, retrieved):
        data = (raw_dir / path).read_bytes()
        require(sha256(data).hexdigest() == expected, f"hash mismatch: {path}")
        receipts.append({"url": url, "retrieved": retrieved, "file": path, "sha256": expected})
        return data

    jobs, exports = {}, {}
    trade_cells = 0
    job_cells = {}
    for year in YEARS:
        jobs[year] = {state: [0, 0] for state in STATES.values()}
        exports[year] = dict.fromkeys(STATES.values(), 0)
        year_cells = dict.fromkeys(("published", "withheld", "absent"), 0)
        for industry, digest in zip(INDUSTRIES, JOBS_HASHES[year], strict=True):
            date = "2026-12-02" if year == 2024 else "2026-12-05"
            path = f"bls-qcew/{date}-er/{year}-industry-{industry}.csv"
            bounds, cells = read_jobs(checked(path, digest, JOBS.format(year=year, code=industry), date)
                                      .decode("utf-8"), year, industry)
            for status, count in cells.items():
                year_cells[status] += count
            for state, (low, high) in bounds.items():
                jobs[year][state][0] += low
                jobs[year][state][1] += high
        require(sum(year_cells.values()) == 150, f"{year}: expected 150 state job cells")
        job_cells[year] = year_cells

        for chapter, digest in zip(CHAPTERS, TRADE_HASHES[year], strict=True):
            get = "STATE,ALL_VAL_YR" if (year, chapter) == (2024, "39") else "ALL_VAL_YR"
            query = f"?get={get}&YEAR={year}&MONTH=12&COMM_LVL=HS2&E_COMMODITY={chapter}&CTY_CODE=-&STATE=*"
            path = f"census-trade-api/2026-12-05-er/all-{year}-{chapter}.json"
            values = read_trade(checked(path, digest, TRADE + query, "2026-12-05"), year, chapter)
            trade_cells += len(values)
            for state, value in values.items():
                exports[year][state] += value
    require(len(receipts) == 25 and trade_cells == 500, "raw receipt or export cell count changed")

    cohort, floor, outsider = select_states(jobs[2024])
    census = json.loads(OUT.with_name("value-added.json").read_text())
    names = dict(zip(
        "CA GA IL IN MI NC OH PA TN TX WI".split(),
        ["California", "Georgia", "Illinois", "Indiana", "Michigan", "North Carolina",
         "Ohio", "Pennsylvania", "Tennessee", "Texas", "Wisconsin"], strict=True,
    ))
    export_group = {names[state] for state in cohort}
    for year, data in census["years"].items():
        comparison = {row["state"] for row in data["hourly_rank"]["6"]["included"]}
        require(comparison - export_group == {"Georgia"} and export_group - comparison == {"Tennessee"},
                f"{year}: Economic Census cohort difference changed")

    ratios = {year: {state: job_ratios(exports[year][state], jobs[year][state]) for state in cohort}
              for year in YEARS}
    ordered = sorted(cohort, key=lambda state: ratios[2024][state][0], reverse=True)
    yearly = {}
    for year in YEARS:
        yearly[year] = {
            "ohio_rank": ohio_rank(ratios[year]),
            "states": {state: {"exports": exports[year][state], "jobs": jobs[year][state],
                               "per_job": [int(value + Fraction(1, 2)) for value in ratios[year][state]]}
                       for state in ordered},
        }
    return {
        "meta": {
            "status": "PUBLISHED",
            "fetched": max(row["retrieved"] for row in receipts),
            "definition": "Plastics and rubber exports in Harmonized System chapters 39 and 40 per private annual average job.",
            "method": "Rank a fixed cohort of ten states by exports per job at each year’s prices.",
            "limitations": "Exports use the state where the shipment began its export journey. The figures include re-exports.",
        },
        "qcew_fields": {"own_code": 5, "size_code": 0, "measure": "annual_avg_emplvl"},
        "receipts": receipts,
        "coverage": {"export_cells": trade_cells, "job_cells": job_cells},
        "cohort_year": 2024,
        "cohort": ordered,
        "cohort_floor": floor,
        "outsider_cap": outsider,
        "state_jobs_2024": jobs[2024],
        "years": yearly,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-dir", type=Path, required=True)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    try:
        result = derive(args.raw_dir)
        encoded = (json.dumps(result, indent=2, ensure_ascii=False) + "\n").encode()
        if args.check:
            require(OUT.read_bytes() == encoded, f"{OUT.name} differs from the held-file rebuild")
        else:
            OUT.write_bytes(encoded)
    except (OSError, ValueError, KeyError) as error:
        parser.exit(1, f"{error}\n")
    print("25 matched hashes, 500 state export cells")
    for year, data in result["years"].items():
        cells = result["coverage"]["job_cells"][year]
        print(f"{year}: 150 job cells ({cells['published']} published, {cells['withheld']} withheld, "
              f"{cells['absent']} absent); Ohio rank {data['ohio_rank']}")
    print(f"2024 cohort floor {result['cohort_floor']}; outsider cap {result['outsider_cap']}")
    print("Shipped JSON is byte-identical to the rebuild" if args.check else f"Wrote {OUT.name}")


if __name__ == "__main__":
    main()
