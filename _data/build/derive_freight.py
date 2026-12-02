"""Rebuild freight/data/freight.json from the pinned 2022 files.

WHAT IT ADDS. The published survey totals and intervals, framework boundary flows
and largest partners, and the employment bounds for the zone.

WHAT ONE ROW IS. A published survey cell, modeled shipment group, or county job cell.

TRAPS. Survey totals include trips within the zone. Framework totals use US legs
crossing the boundary. A missing county industry row does not establish zero jobs.
"""
import argparse
from collections import defaultdict
from contextlib import contextmanager
import csv
from decimal import Decimal
import io
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import NamedTemporaryFile, TemporaryFile
from xml.etree import ElementTree
from zipfile import BadZipFile, ZipFile

HERE = Path(__file__).resolve().parent
if __name__ == "__main__" and not sys.flags.isolated:
    os.execv(sys.executable, [sys.executable, "-I", str(Path(__file__).resolve()), *sys.argv[1:]])
if sys.flags.isolated:
    sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
from fetch_freight import INPUTS, verify

OUT = HERE.parents[1] / "freight/data/freight.json"
CFS_FILE = "CF2200A17.zip"
FAF_FILE = "FAF6.0.zip"
FAF_ZONE = "392"
CFS_ZONE = "E330000US3918400000"
FOOTPRINT = set("39005 39007 39029 39035 39043 39055 39077 39085 39093 39099 39103 "
                "39133 39139 39151 39153 39155 39157 39169".split())
OUTSIDE = {"39005", "39029", "39099", "39139", "39155"}
CFS_ROWS = 6_023_027  # Published table count.
FAF_ROWS = 1_921_887  # Independent line count of the pinned release, excluding header.
Z_90 = Decimal("1.645")

EXPECTED = {
    "survey value ($m), leaves / arrives / difference": (16404, 10602, 5802),
    "survey value CV (%), leaves / arrives": (8.2, 4.1),
    "survey value 90% ranges ($m), leaves / arrives": ((14191, 18617), (9887, 11317)),
    "survey weight (thousand short tons), leaves / arrives / difference": (3210, 3098, 112),
    "survey weight CV (%), leaves / arrives": (11.8, 8.6),
    "framework value ($m), leaves / arrives / difference": (14950, 9785, 5165),
    "framework weight (thousand short tons), leaves / arrives / difference": (3030, 3243, -212),
    "survey dollars per short ton, leaves / arrives / premium (%)": (5110, 3422, 49),
    "framework dollars per short ton, leaves / arrives / premium (%)": (4933, 3018, 63),
}


@contextmanager
def raw_file(raw_dir, name):
    directory, url, _ = INPUTS[name]
    path = raw_dir / directory / name
    try:
        file = path.open("rb")
    except FileNotFoundError as error:
        raise ValueError(f"BLOCKED: missing {name} at {path} ({url})") from error
    with file:
        verify(file, name)
        yield file


@contextmanager
def records(raw_dir, name, member):
    with raw_file(raw_dir, name) as file, ZipFile(file) as archive, archive.open(member) as data:
        with io.TextIOWrapper(data, encoding="latin1", newline="") as stream:
            yield stream


def sheet(raw_dir, name):
    with raw_file(raw_dir, name) as file, ZipFile(file) as archive:
        strings = ElementTree.fromstring(archive.read("xl/sharedStrings.xml"))
        shared = ["".join(node.text or "" for node in cell.iterfind(".//{*}t")) for cell in strings]
        root = ElementTree.fromstring(archive.read("xl/worksheets/sheet1.xml"))
    for row in root.iterfind(".//{*}row"):
        fields = {}
        for cell in row.findall("{*}c"):
            value = cell.findtext("{*}v")
            if value is not None:
                column = re.match("[A-Z]+", cell.attrib["r"])[0]
                fields[column] = shared[int(value)] if cell.get("t") == "s" else value
        if fields:
            yield fields


def check_zone(county_zones):
    unmatched = FOOTPRINT - county_zones.keys()
    local = {county for county, zone in county_zones.items() if zone == FAF_ZONE}
    if unmatched or len(local & FOOTPRINT) != 13:
        raise ValueError(f"Check 5: expected 13 of 18 counties in zone 392, matched "
                         f"{len(local & FOOTPRINT)} in zone, unmatched {sorted(unmatched)}")
    if FOOTPRINT - local != OUTSIDE or any(county_zones[c] != "399" for c in OUTSIDE):
        raise ValueError("Check 5: expected the five excluded counties in zone 399")
    if local - FOOTPRINT != {"39019"}:
        raise ValueError("Check 5: expected Carroll as the only additional county in zone 392")
    print("Check 5 PASS: 18/18 counties joined, 13 in zone 392, 5 in 399, plus Carroll in 392")
    return local


def geography(raw_dir):
    rows = list(sheet(raw_dir, "zones.xlsx"))[1:]
    by_area = {row["D"]: row["A"] for row in rows}
    names = {row["A"]: row["B"] for row in rows}
    if len(rows) != 134 or len(by_area) != 134 or len(names) != 134 or by_area.get(CFS_ZONE) != FAF_ZONE:
        raise ValueError("Check 5: unexpected zone crosswalk")
    county_zones = {}
    for row in sheet(raw_dir, "list2022.xlsx"):
        if row.get("A") == "39":
            county = row["A"] + row["B"].zfill(3)
            if county in county_zones:
                raise ValueError(f"Check 5: duplicate county {county}")
            county_zones[county] = by_area.get(row["P"])
    if len(county_zones) != 88 or None in county_zones.values():
        raise ValueError("Check 5: expected all 88 Ohio counties to join")
    return check_zone(county_zones), names


def zone_jobs(raw_dir, counties):
    jobs, manufacturing = {}, {}
    industry = {"326///": jobs, "31----": manufacturing}
    with records(raw_dir, "cbp22co.zip", "cbp22co.txt") as stream:
        for row in csv.DictReader(stream):
            county = row["fipstate"] + row["fipscty"]
            if county in counties and row["naics"] in industry:
                counts = industry[row["naics"]]
                if county in counts or not row["emp"].isdecimal():
                    raise ValueError(f"Missing or duplicate job count: {county} {row['naics']}")
                counts[county] = int(row["emp"])
    missing = counties - jobs.keys()
    if missing != counties - FOOTPRINT:
        raise ValueError("Expected published industry jobs for all 13 counties and an absent row for Carroll")
    known = sum(jobs.values())
    maximum_other = sum(manufacturing[county] for county in missing)
    share = round(100 * known / (known + maximum_other), 1), 100.0
    if share != (96.2, 100.0):
        raise ValueError(f"Zone employment bounds changed to {share}")
    print(f"Zone jobs share bounds: {share[0]}–{share[1]:g}%")
    return list(share)


def check_yield(name, read, expected):
    print(f"Check 3: {name} {read:,}/{expected:,} rows read")
    if read != expected:
        raise ValueError(f"Check 3: {name} row count mismatch")


def keyed_rows(lines, columns, delimiter=","):
    reader = csv.reader(lines, delimiter=delimiter, strict=True)
    header = next(reader, [])
    indices = [header.index(column) for column in columns]
    for row in reader:
        if len(row) != len(header):
            raise ValueError(f"Wrong column count at line {reader.line_num}")
        yield row, indices


def survey(raw_dir):
    us = "0100000US"
    pairs = {(CFS_ZONE, us): "leaves", (us, CFS_ZONE): "arrives", (CFS_ZONE, CFS_ZONE): "within"}
    fields = ("VAL", "TON", "VAL_S", "TON_S")
    columns = ("GEO_ID", "DDESTGEO", "DMODE", "COMM", "YEAR", *fields,
               *(field + "_F" for field in fields))
    selected = {}
    count = 0
    with records(raw_dir, CFS_FILE, "CF2200A17.dat") as stream:
        for row, (o, d, mode, commodity, year, *cell) in keyed_rows(stream, columns, "|"):
            count += 1
            if row[commodity] != "24" or row[mode] != "00" or row[year] != "2022":
                continue
            direction = pairs.get((row[o], row[d]))
            if direction is None:
                continue
            if direction in selected or any(row[index] for index in cell[4:]):
                raise ValueError(f"Duplicate or flagged survey cell: {direction}")
            selected[direction] = tuple(Decimal(row[index]) for index in cell[:4])
    check_yield(CFS_FILE, count, CFS_ROWS)
    if len(selected) != len(pairs):
        raise ValueError(f"Missing survey cells: {sorted(set(pairs.values()) - selected.keys())}")
    return selected


# The numeric framework CSV has one record per line. AWK reads the same ZIP
# stream, with its own column lookup, boundary filter and sums.
AWK_SUM = r"""
BEGIN { FS = "," }
{ sub(/\r$/, "") }
NR == 1 {
    for (i = 1; i <= NF; ++i) column[$i] = i
    o = column["dms_orig"]; d = column["dms_dest"]; c = column["sctg2"]
    v = column["value_2022"]; t = column["tons_2022"]
    if (!(o && d && c && v && t)) exit 2
    next
}
$c + 0 == 24 && $o != $d {
    if ($o == 392) { ov += $v; ot += $t; ++no }
    if ($d == 392) { iv += $v; it += $t; ++ni }
}
END { printf "%d %d %d %.9f %.9f %.9f %.9f\n", NR - 1, no, ni, ov, ot, iv, it }
"""


def framework(raw_dir, names):
    columns = "dms_orig", "dms_dest", "sctg2", "value_2022", "tons_2022"
    partners = {"leaves": defaultdict(float), "arrives": defaultdict(float)}
    weights = {"leaves": 0.0, "arrives": 0.0}
    selected = dict.fromkeys(partners, 0)
    count = 0
    with records(raw_dir, FAF_FILE, "FAF6.0.csv") as stream, TemporaryFile() as output:
        with subprocess.Popen(["awk", AWK_SUM], stdin=subprocess.PIPE, stdout=output,
                              env={**os.environ, "LC_ALL": "C"}) as independent:
            def lines():
                for line in stream:
                    independent.stdin.write(line.encode("latin1"))
                    yield line

            try:
                for row, (o, d, c, v, t) in keyed_rows(lines(), columns):
                    count += 1
                    origin, destination = row[o], row[d]
                    if row[c] != "24" or origin == destination or FAF_ZONE not in (origin, destination):
                        continue
                    direction, partner = (("leaves", destination) if origin == FAF_ZONE
                                          else ("arrives", origin))
                    partners[direction][partner] += float(row[v])
                    weights[direction] += float(row[t])
                    selected[direction] += 1
            finally:
                independent.stdin.close()
            if independent.wait() != 0:
                raise ValueError("Check 2: AWK failed")
        output.seek(0)
        awk = output.read().split()

    check_yield(FAF_FILE, count, FAF_ROWS)
    totals = {direction: (math.fsum(values.values()), weights[direction])
              for direction, values in partners.items()}
    expected_counts = (count, selected["leaves"], selected["arrives"])
    measures = (*totals["leaves"], *totals["arrives"])
    if (len(awk) != 7 or tuple(map(int, awk[:3])) != expected_counts
            or not all(math.isclose(value, float(other), rel_tol=0, abs_tol=1e-6)
                       for value, other in zip(measures, awk[3:]))):
        raise ValueError(f"Check 2: AWK sums differ: {awk}, expected {expected_counts} {measures}")
    print("Check 2 PASS: AWK boundary sums (million dollars / thousand short tons) "
          f"leaves {measures[0]:.3f}/{measures[1]:.3f}, arrives {measures[2]:.3f}/{measures[3]:.3f}")
    ranks = {}
    for direction, values in partners.items():
        top = sorted(values.items(), key=lambda pair: (-pair[1], pair[0]))[:5]
        if len(top) != 5:
            raise ValueError(f"Fewer than five framework partners: {direction}")
        ranks[direction] = [
            {"zone": zone, "name": names[zone], "value_millions": round(value, 2)}
            for zone, value in top
        ]
    return totals, ranks


def check_ranges(outgoing, incoming):
    intervals = []
    for estimate, _, cv, _ in (outgoing, incoming):
        margin = estimate * cv / 100 * Z_90
        intervals.append((estimate - margin, estimate + margin))
    if intervals[0][0] <= intervals[1][1]:
        raise ValueError(f"Check 4: survey 90% ranges overlap or fail to show higher outbound value: {intervals}")
    ranges = tuple(tuple(round(value) for value in interval) for interval in intervals)
    print(f"Check 4 PASS: survey 90% value ranges ($m) {ranges[0]} and {ranges[1]} are disjoint")
    return ranges


def summarize(totals, precision):
    values = {}
    ratios = {}
    for direction in ("leaves", "arrives"):
        value, weight = totals[direction][:2]
        ratios[direction] = 1000 * value / weight
        values[direction] = {"value_millions": round(value, precision),
                             "weight_thousand_short_tons": round(weight, precision),
                             "dollars_per_short_ton": round(ratios[direction])}
    value_gap, weight_gap = (out - incoming for out, incoming in
                             zip(totals["leaves"][:2], totals["arrives"][:2]))
    values["difference"] = {"value_millions": round(value_gap, precision),
                            "weight_thousand_short_tons": round(weight_gap, precision),
                            "dollars_per_short_ton_premium_pct": round(100 * (ratios["leaves"] / ratios["arrives"] - 1))}
    return values


def survey_figures(cells):
    ranges = check_ranges(cells["leaves"], cells["arrives"])
    result = summarize(cells, None)
    for direction, interval in zip(("leaves", "arrives"), ranges):
        _, _, value_cv, weight_cv = cells[direction]
        result[direction].update(value_cv_pct=float(value_cv), weight_cv_pct=float(weight_cv),
                                 value_range_90_millions=list(interval))
    result["within_zone_value_millions"] = int(cells["within"][0])
    return result


def check_figures(cfs, faf):
    directions = ("leaves", "arrives")
    cells = (*directions, "difference")
    figures = {}
    for key, result in (("survey", cfs), ("framework", faf)):
        values = tuple(round(result[side]["value_millions"]) for side in cells)
        weights = tuple(round(result[side]["weight_thousand_short_tons"]) for side in cells)
        ratios = tuple(result[side]["dollars_per_short_ton"] for side in directions)
        figures[f"{key} value ($m), leaves / arrives / difference"] = values
        figures[f"{key} weight (thousand short tons), leaves / arrives / difference"] = weights
        figures[f"{key} dollars per short ton, leaves / arrives / premium (%)"] = (
            *ratios, result["difference"]["dollars_per_short_ton_premium_pct"])
    for key in ("value", "weight"):
        figures[f"survey {key} CV (%), leaves / arrives"] = tuple(
            cfs[side][f"{key}_cv_pct"] for side in directions)
    figures["survey value 90% ranges ($m), leaves / arrives"] = tuple(
        tuple(cfs[side]["value_range_90_millions"]) for side in directions)
    for label, expected in EXPECTED.items():
        if figures[label] != expected:
            raise ValueError(f"Check 1: {label} figures differ: expected {expected}, got {figures[label]}")
    for label, figure in figures.items():
        print(f"  {label}: {figure}")


def build_result(cfs, faf, partners, employment_share):
    return {
        "meta": {
            "year": 2022,
            "commodity": {"sctg": "24", "name": "Plastics and rubber"},
            "zone": {"name": "Cleveland–Akron–Canton freight zone", "faf": FAF_ZONE, "cfs": CFS_ZONE},
            "sources": {name: {"url": url, "sha256": digest, "snapshot_date": directory.split("/")[-1][:10]}
                        for name, (directory, url, digest) in INPUTS.items()},
            "rows_read": {CFS_FILE: CFS_ROWS, FAF_FILE: FAF_ROWS},
        },
        "survey": cfs,
        "framework": {**faf, "top_partners": partners},
        "footprint": {"county_count": 18, "county_count_in_zone": 13,
                      "zone_jobs_share_bounds_pct": employment_share},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-dir", type=Path, help="Read from this raw directory")
    parser.add_argument("--check", action="store_true", help="Compare the rebuild with the committed JSON")
    args = parser.parse_args()
    raw_dir = args.raw_dir
    if raw_dir is None:
        stores = list(Path("/Volumes").glob("*/work/*/polymer-atlas/atlas-store/raw"))
        if len(stores) != 1:
            parser.error("Supply --raw-dir for the directory holding the pinned archives")
        raw_dir = stores[0]
    try:
        source_cells = survey(raw_dir)
        cfs = survey_figures(source_cells)
        counties, names = geography(raw_dir)
        employment_share = zone_jobs(raw_dir, counties)
        totals, partners = framework(raw_dir, names)
        faf = summarize(totals, 3)
        check_figures(cfs, faf)
        result = build_result(cfs, faf, partners, employment_share)
        if args.check:
            if result != json.loads(OUT.read_text(encoding="utf-8")):
                raise ValueError(f"Check 1: {OUT.name} differs from the raw rebuild")
            print("Check 1 PASS: every spec figure and the committed JSON match the raw rebuild")
        else:
            OUT.parent.mkdir(parents=True, exist_ok=True)
            with NamedTemporaryFile(mode="w", encoding="utf-8", dir=OUT.parent, delete=False) as file:
                temp = Path(file.name)
                try:
                    json.dump(result, file, ensure_ascii=False, indent=2, allow_nan=False)
                    file.write("\n")
                    file.close()
                    temp.replace(OUT)
                finally:
                    temp.unlink(missing_ok=True)
            print(OUT)
    except (OSError, ValueError, ArithmeticError, KeyError, BadZipFile) as error:
        raise SystemExit(str(error)) from error


if __name__ == "__main__":
    main()
