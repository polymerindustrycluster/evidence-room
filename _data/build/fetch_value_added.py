"""Extract the held 2017 and 2022 Economic Census manufacturing tables.

WHAT IT ADDS. Reads the two ECxx31BASIC ZIPs and writes the _data/build/value_added.json
cache. Records the Census URL, snapshot date, size, SHA-256 and row counts,
and counts the county rows for NAICS 326, which stop at three digits.

WHAT ONE ROW IS. One US or state row for NAICS 326, 3261, 3262 or a six-digit
descendant. Preserves VALADD, EMP, HOURS, CEXTOT (total capital expenditures) and their flags as published.

TRAPS. A zero beside D is a withholding placeholder. The 2022 flash release
has a different scope and is not an input. The published state detail is sparse.
"""
import argparse
from collections import Counter
import csv
from datetime import datetime, timezone
from hashlib import sha256
import io
import json
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
if sys.flags.isolated:
    sys.path.insert(0, str(HERE))
from contact import UA

OUT = HERE / "value_added.json"
SNAPSHOT_DATE = "2026-12-01"
ARCHIVE_DIRS = {2017: "2026-12-02-er", 2022: "2026-11-23-sector31"}
PINS = {
    2017: "d32bd0d70f5bd19bf47bb11ac62c4a8a5cc9d7b3e003341edf38457356f9f8a1",
    2022: "eb1fd1a27a54550cffdaa1c19a97f2807547a47d15ed8c63ee14e97f04dbca0b",
}
# Independent line counts from the held files, excluding headers.
FILE_COUNTS = {
    2017: dict(zip(("01", "02", "03", "07", "08", "09", "10"), (648, 22555, 19998, 3127, 6166, 4204, 651))),
    2022: dict(zip(("01", "02", "03", "07", "08", "09", "10"), (630, 22076, 20961, 3749, 6850, 4315, 919))),
}
SELECTED_COUNTS = {2017: 690, 2022: 673}
# Independent counts of county rows whose industry code starts 326. All are three-digit.
COUNTY_ROWS = {2017: 902, 2022: 860}
CODES = set(("326 3261 3262 326111 326112 326113 326121 326122 326130 326140 "
             "326150 326160 326191 326199 326211 326212 326220 326291 326299").split())
STATES = set(("01 02 04 05 06 08 09 10 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 "
              "29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56").split())
FIELDS = ("VALADD", "EMP", "HOURS", "CEXTOT")


def write_atomic(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as file:
        temporary = Path(file.name)
        try:
            file.write(content)
            file.close()
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)


def write_json(path, value):
    write_atomic(path, (json.dumps(value, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))


def read_archive(year, raw_dir, *, download=False):
    table = f"EC{year % 100}31BASIC"
    filename = table + ".zip"
    url = f"https://www2.census.gov/programs-surveys/economic-census/data/{year}/sector31/{filename}"
    path = raw_dir / "econ-census" / ARCHIVE_DIRS[year] / filename
    downloaded = download and not path.exists()
    if downloaded:
        with urlopen(Request(url, headers=UA), timeout=120) as response:
            archive = response.read()
    else:
        archive = path.read_bytes()
    digest = sha256(archive).hexdigest()
    if digest != PINS[year]:
        raise ValueError(f"{filename} SHA-256 mismatch: expected {PINS[year]}, got {digest}")
    member = table + ".dat"
    with ZipFile(io.BytesIO(archive)) as zip_file:
        data = zip_file.read(member)
    receipt = {"year": year, "table": table, "url": url, "snapshot_date": SNAPSHOT_DATE,
               "bytes": len(archive), "sha256": digest, "member": member}
    if downloaded:
        receipt["downloaded_utc"] = datetime.now(timezone.utc).isoformat()
        write_atomic(path, archive)
    return data, receipt


def check_coverage(year, rows, read_counts, file_counts):
    if read_counts != file_counts or file_counts != FILE_COUNTS[year]:
        raise ValueError(f"{year} geography yield mismatch: read {read_counts}, file {file_counts}, "
                         f"expected {FILE_COUNTS[year]}")
    for state in ("00", "39"):
        codes = {code for st, code in rows if st == state}
        if codes != CODES:
            raise ValueError(f"{year} {state} industry coverage: missing {sorted(CODES - codes)}, "
                             f"unexpected {sorted(codes - CODES)}")
    states = {st for st, code in rows if st != "00" and code == "326"}
    if states != STATES:
        raise ValueError(f"{year} state coverage: missing {sorted(STATES - states)}, "
                         f"unexpected {sorted(states - STATES)}")
    selected = sum(st != "00" for st, _ in rows)
    if selected != SELECTED_COUNTS[year]:
        raise ValueError(f"{year} expected {SELECTED_COUNTS[year]} state industry rows, read {selected}")


def check_county_rows(year, county):
    # The page says counties get plastics and rubber as one total; a finer county row would make that false.
    if county["finer"] or county["naics_326"] != COUNTY_ROWS[year]:
        raise ValueError(f"{year} county rows for NAICS 326: expected {COUNTY_ROWS[year]} three-digit and none finer, "
                         f"read {county['naics_326']} and {county['finer']}")


def extract(year, raw_dir, *, download=False):
    data, receipt = read_archive(year, raw_dir, download=download)
    # Count source lines by geography separately from the CSV parser.
    file_counts = Counter(line.split(b"|", 1)[0].decode("ascii")
                          for line in data.splitlines()[1:])
    read_counts = Counter()
    county = Counter()
    rows = {}
    reader = csv.DictReader(io.TextIOWrapper(io.BytesIO(data), encoding="utf-8-sig", newline=""),
                            delimiter="|")
    for row in reader:
        if None in row or None in row.values():
            raise ValueError(f"{year} ragged source row at line {reader.line_num}")
        geo = row.get("GEOTYPE", row.get("#GEOTYPE"))
        read_counts[geo] += 1
        code = row[f"NAICS{year}"]
        if geo == "03" and code.startswith("326"):
            county["naics_326" if len(code) == 3 else "finer"] += 1
        if geo not in ("01", "02") or row["GEOCOMP"] != "00" or not re.fullmatch(r"326(?:\d|\d{3})?", code):
            continue
        key = (row["ST"], code)
        if key in rows or code not in CODES or (key[0] == "00") != (geo == "01"):
            raise ValueError(f"{year} unexpected or duplicate source row: {key} at line {reader.line_num}")
        rows[key] = {"st": key[0], "i": code, "geo": row["GEO_TTL"],
                     **{name: row[name] for field in FIELDS for name in (field, field + "_F")}}
    check_coverage(year, rows, read_counts, file_counts)
    check_county_rows(year, county)
    receipt["yield"] = {g: {"read": read_counts[g], "file": file_counts[g]} for g in sorted(file_counts)}
    receipt["selected"] = {"us": len(CODES), "states": SELECTED_COUNTS[year]}
    receipt["county_rows"] = {"naics_326": county["naics_326"], "finer": county["finer"]}
    return rows, receipt


def print_yield(receipt):
    levels = " ".join(f"{geo} {n['read']}/{n['file']}" for geo, n in receipt["yield"].items())
    selected = receipt["selected"]
    print(f"{receipt['year']} read/file: {levels}; selected US {selected['us']}, states {selected['states']}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-dir", type=Path, required=True, help="Atlas raw store root (contains econ-census/)")
    args = parser.parse_args()
    series = []
    for year in PINS:
        rows, receipt = extract(year, args.raw_dir, download=True)
        print_yield(receipt)
        series.append({"receipt": receipt, "rows": list(rows.values())})
    write_json(OUT, {"series": series})
    print(OUT)


if __name__ == "__main__":
    main()
