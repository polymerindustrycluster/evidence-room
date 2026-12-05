"""Rebuild the Peers plastics rank from the held 2024 QCEW industry file."""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
if sys.flags.isolated:
    sys.path.insert(0, str(HERE))
from geography_checks import STATE_FIPS

OUTPUT = HERE.parent.parent / "peers/data/plastics-rank.json"
VINTAGE = "2026-12-05"
FILENAME = "2024-industry-3261.csv"
URL = "https://data.bls.gov/cew/data/api/2024/a/industry/3261.csv"
SHA256 = "b4fd92626c2812ade3bf3500c47ea91649783791a49e76b331c6d0154b90b105"
LIMITS = ("In the plastics-only section, the rank covers the 50 states. "
          "The bureau withheld six of those state counts. "
          "The national total leaves room for fewer than 4,976 jobs across all six combined, "
          "even after allowing for rounding.")
METHOD = ("The Bureau of Labor Statistics counts jobs covered by unemployment insurance. "
          "It averages monthly job counts across the year and uses private employers for this comparison. "
          "The industry code for plastics product manufacturing is 3261. "
          "The separate code for rubber product manufacturing is 3262.")


def check_bound(bound, ohio_jobs):
    if not 0 <= bound < ohio_jobs:
        raise ValueError(f"Joint upper bound {bound} must be nonnegative and below Ohio's {ohio_jobs} jobs")


def derive(store):
    content = (store / "raw/bls-qcew" / f"{VINTAGE}-er" / FILENAME).read_bytes()
    if hashlib.sha256(content).hexdigest() != SHA256:
        raise ValueError(f"Held {FILENAME} has the wrong SHA-256")

    states = {fips + "000" for fips in STATE_FIPS}
    areas = {}
    for row in csv.DictReader(io.StringIO(content.decode("utf-8-sig"))):
        level = row["agglvl_code"]
        if row["own_code"] != "5" or level not in {"16", "56"}:
            continue
        if (row["year"], row["qtr"], row["size_code"], row["industry_code"]) != ("2024", "A", "0", "3261"):
            raise ValueError("Expected annual all-size 2024 NAICS 3261 rows")
        area = row["area_fips"]
        valid = {"US000"} if level == "16" else states | {"11000", "72000", "78000"}
        if area not in valid or area in areas:
            raise ValueError(f"Invalid or duplicate geography {area} at level {level}")
        flag = row["disclosure_code"].strip()
        if flag not in {"", "N"}:
            raise ValueError(f"Unexpected disclosure flag for {area}: {flag!r}")
        jobs = None if flag == "N" else int(row["annual_avg_emplvl"])
        if jobs is not None and jobs < 0:
            raise ValueError(f"Negative disclosed employment for {area}")
        areas[area] = jobs

    missing = states - areas.keys()
    if len(states) != 50 or missing or areas.get("US000") is None or areas.get("39000") is None:
        raise ValueError(f"Incomplete state or national data. Missing state rows: {sorted(missing)}")
    published = {area: areas[area] for area in states if areas[area] is not None}
    ohio = published["39000"]
    if any(jobs >= ohio for area, jobs in published.items() if area != "39000"):
        raise ValueError("Ohio does not lead every other disclosed state")
    dc = areas.get("11000")
    national = areas["US000"]
    disclosed_sum = sum(published.values()) + (dc if dc is not None else 0)
    rounding = (len(published) + (dc is not None) + 1) / 2
    bound = national - disclosed_sum + rounding
    check_bound(bound, ohio)
    return {
        "meta": {
            "status": "PUBLISHED",
            "source": "BLS QCEW annual averages, private ownership",
            "url": URL,
            "fetched": VINTAGE,
            "year": 2024,
            "limitations": LIMITS,
            "method": METHOD,
        },
        "sha256": SHA256,
        "industry_code": "3261",
        "own_code": "5",
        "state_count": len(states),
        "published_states": len(published),
        "withheld_states": len(states) - len(published),
        "dc_published": dc is not None,
        "ohio_jobs": ohio,
        "ohio_rank": 1,
        "national_total": national,
        "disclosed_sum": disclosed_sum,
        "rounding_allowance": rounding,
        "upper_bound": bound,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", type=Path, required=True)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    record = derive(args.store)
    if args.check:
        if record != json.loads(OUTPUT.read_text()):
            raise ValueError("Committed plastics rank differs from the held-file derivation")
        shipped = json.loads(OUTPUT.with_name("peers.json").read_text())["states"]["3261"]
        if (shipped["subject_emp"], shipped["rank_emp"]) != (record["ohio_jobs"], record["ohio_rank"]):
            raise ValueError("Ohio jobs or rank disagrees with the shipped 3261 slice")
        try:
            check_bound(record["ohio_jobs"], record["ohio_jobs"])
        except ValueError:
            pass
        else:
            raise AssertionError("Injected bound at Ohio's jobs passed")
    else:
        OUTPUT.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n")
    result = (f"2024 3261: Ohio {record['ohio_jobs']:,} rank {record['ohio_rank']}, "
              f"{record['published_states']} disclosed, {record['withheld_states']} withheld, "
              f"bound {record['upper_bound']:,.1f}")
    print(result + (", injected failure caught" if args.check else ""))


if __name__ == "__main__":
    main()
