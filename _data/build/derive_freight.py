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
# 2022 CFS Methodology, “Sampling Error,” p. 18: ten random groups, nine degrees of freedom.
T_90 = Decimal("1.833")
CFS_SIDES = ("from_zone", "to_zone")
TRADE_TYPES = {"1": "domestic", "2": "imports", "3": "exports"}

EXPECTED = {
    "survey value ($m), from zone / to zone / difference": (16404, 10602, 5802),
    "survey value CV (%), from zone / to zone": (8.2, 4.1),
    "survey value 90% ranges ($m), from zone / to zone": ((13938, 18870), (9805, 11399)),
    "survey weight (thousand short tons), from zone / to zone / difference": (3210, 3098, 112),
    "survey weight CV (%), from zone / to zone": (11.8, 8.6),
    "framework value ($m), leaves / arrives / difference": (14950, 9785, 5165),
    "framework weight (thousand short tons), leaves / arrives / difference": (3030, 3243, -212),
    "survey dollars per short ton, from zone / to zone / premium (%)": (5110, 3422, 49),
    "framework dollars per short ton, leaves / arrives / premium (%)": (4933, 3018, 63),
    "survey difference margins (value upper $m / weight lower thousand short tons)": (3262, 206),
    "survey within zone (value $m / weight thousand short tons / CVs %)": (2454, 423, 17.9, 24.2),
    "framework domestic value ($m), leaves / arrives": (12743.238, 8280.809),
    "framework domestic weight (thousand short tons), leaves / arrives": (2549.648, 2708.248),
    "framework imports value ($m), leaves / arrives": (714.736, 1489.852),
    "framework imports weight (thousand short tons), leaves / arrives": (187.897, 530.771),
    "framework exports value ($m), leaves / arrives": (1492.031, 14.625),
    "framework exports weight (thousand short tons), leaves / arrives": (292.799, 3.519),
    "framework within-zone import / export US legs ($m)": (249.235, 2.378),
    "framework true starts / ends ($m)": (14237.647, 10019.895),
    "framework true starts / ends (thousand short tons)": (2843.218, 3304.808),
    "framework zone 392 official name": "Cleveland-Akron-Canton, OH CFS Area",
    "framework domestic destinations (zone / $m / thousand short tons)": (
        ("189", 715.86, 117.2), ("429", 693.05, 185.4), ("171", 610.22, 123.0),
        ("182", 455.86, 97.7), ("559", 417.28, 68.7), ("131", 416.29, 69.1),
    ),
    "framework domestic origins (zone / $m / thousand short tons)": (
        ("486", 707.87, 587.3), ("171", 418.61, 79.8), ("261", 384.60, 144.4),
        ("482", 356.18, 72.7), ("223", 322.84, 130.3), ("422", 282.79, 52.6),
    ),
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
    names = {row["A"]: " ".join(row["C"].split()) for row in rows}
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
    pairs = {(CFS_ZONE, us): "from_zone", (us, CFS_ZONE): "to_zone", (CFS_ZONE, CFS_ZONE): "within_zone"}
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
    columns = "dms_orig", "dms_dest", "sctg2", "value_2022", "tons_2022", "trade_type"
    partners = {side: defaultdict(lambda: [0.0, 0.0]) for side in ("leaves", "arrives")}
    trade_totals = {kind: {side: [0.0, 0.0] for side in partners} for kind in TRADE_TYPES.values()}
    within_zone = {"imports": [0.0, 0.0], "exports": [0.0, 0.0]}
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
                for row, (o, d, c, v, t, trade) in keyed_rows(lines(), columns):
                    count += 1
                    origin, destination = row[o], row[d]
                    if row[c] != "24" or FAF_ZONE not in (origin, destination):
                        continue
                    kind = TRADE_TYPES[row[trade]]
                    value, weight = float(row[v]), float(row[t])
                    if origin == destination:
                        if kind in within_zone:
                            within_zone[kind][0] += value
                            within_zone[kind][1] += weight
                        continue
                    direction, partner = (("leaves", destination) if origin == FAF_ZONE
                                          else ("arrives", origin))
                    if kind == "domestic":
                        partners[direction][partner][0] += value
                        partners[direction][partner][1] += weight
                    trade_totals[kind][direction][0] += value
                    trade_totals[kind][direction][1] += weight
                    selected[direction] += 1
            finally:
                independent.stdin.close()
            if independent.wait() != 0:
                raise ValueError("Check 2: AWK failed")
        output.seek(0)
        awk = output.read().split()

    check_yield(FAF_FILE, count, FAF_ROWS)
    totals = {}
    for direction in partners:
        values, weights = zip(*(sides[direction] for sides in trade_totals.values()))
        totals[direction] = (math.fsum(values), math.fsum(weights))
    expected_counts = (count, selected["leaves"], selected["arrives"])
    measures = (*totals["leaves"], *totals["arrives"])
    if (len(awk) != 7 or tuple(map(int, awk[:3])) != expected_counts
            or not all(math.isclose(value, float(other), rel_tol=0, abs_tol=1e-6)
                       for value, other in zip(measures, awk[3:]))):
        raise ValueError(f"Check 2: AWK sums differ: {awk}, expected {expected_counts} {measures}")
    print("Check 2 PASS: AWK boundary sums (million dollars / thousand short tons) "
          f"leaves {measures[0]:.3f}/{measures[1]:.3f}, arrives {measures[2]:.3f}/{measures[3]:.3f}")
    # For imports the US origin is the entry zone, and for exports the US destination is the exit zone.
    leaves, arrives = totals["leaves"][0], totals["arrives"][0]
    starts, starts_weight = (
        boundary - transit + local for boundary, transit, local in
        zip(totals["leaves"], trade_totals["imports"]["leaves"], within_zone["exports"])
    )
    ends, ends_weight = (
        boundary - transit + local for boundary, transit, local in
        zip(totals["arrives"], trade_totals["exports"]["arrives"], within_zone["imports"])
    )
    if (starts - ends) * (leaves - arrives) <= 0:
        raise ValueError("Check 1: framework true-end value gap has a different sign from the boundary gap")
    print(f"Framework true-end value ($m): starts {starts:.3f}, ends {ends:.3f}, same gap sign as US legs")

    ranks = {}
    for direction, values in partners.items():
        top = sorted(values.items(), key=lambda pair: (-pair[1][0], pair[0]))[:6]
        if len(top) != 6:
            raise ValueError(f"Fewer than six domestic framework partners: {direction}")
        ranks[direction] = [
            {"zone": zone, "name": names[zone], "value_millions": round(value, 2),
             "weight_thousand_short_tons": round(weight, 1)}
            for zone, (value, weight) in top
        ]
    return {
        **summarize(totals, 3),
        "top_domestic_partners": ranks,
        "by_trade_type": {
            kind: {side: {"value_millions": round(value, 3), "weight_thousand_short_tons": round(weight, 3)}
                   for side, (value, weight) in sides.items()}
            for kind, sides in trade_totals.items()
        },
        "not_in_sums": {f"{kind}_value_millions": round(value, 3) for kind, (value, _) in within_zone.items()},
        "by_true_end": {"starts_value_millions": round(starts, 3), "ends_value_millions": round(ends, 3),
                        "starts_weight_thousand_short_tons": round(starts_weight, 3),
                        "ends_weight_thousand_short_tons": round(ends_weight, 3)},
    }


def check_ranges(from_zone, to_zone):
    intervals = []
    value_margins, weight_margins = [], []
    for value, weight, value_cv, weight_cv in (from_zone, to_zone):
        value_margin = value * value_cv / 100 * T_90
        value_margins.append(value_margin)
        weight_margins.append(weight * weight_cv / 100 * T_90)
        intervals.append((value - value_margin, value + value_margin))
    # The difference's standard error lies between the absolute difference and sum of the two errors.
    value_upper = sum(value_margins)
    weight_lower = abs(weight_margins[0] - weight_margins[1])
    value_gap, weight_gap = (start - end for start, end in zip(from_zone[:2], to_zone[:2]))
    if intervals[0][0] <= intervals[1][1] or value_gap <= value_upper:
        raise ValueError(f"Check 4: survey 90% ranges overlap or reverse, or value gap {value_gap} "
                         f"does not exceed the upper margin {value_upper:.3f}")
    if abs(weight_gap) > weight_lower:
        raise ValueError(f"Check 4: survey absolute weight gap {abs(weight_gap)} exceeds "
                         f"the lower margin {weight_lower:.3f}")
    ranges = tuple(tuple(round(value) for value in interval) for interval in intervals)
    print(f"Check 4 PASS: survey 90% value ranges ($m) from zone {ranges[0]} and to zone {ranges[1]} are disjoint")
    print(f"  Value gap {value_gap} exceeds the upper margin {round(value_upper)} ($m). "
          f"Absolute weight gap {abs(weight_gap)} is within the lower margin {round(weight_lower)} (thousand short tons).")
    return ranges, round(value_upper), round(weight_lower)


def summarize(totals, precision, sides=("leaves", "arrives")):
    values = {}
    ratios = {}
    for direction in sides:
        value, weight = totals[direction][:2]
        ratios[direction] = 1000 * value / weight
        values[direction] = {"value_millions": round(value, precision),
                             "weight_thousand_short_tons": round(weight, precision),
                             "dollars_per_short_ton": round(ratios[direction])}
    first, second = sides
    value_gap, weight_gap = (start - end for start, end in zip(totals[first][:2], totals[second][:2]))
    values["difference"] = {"value_millions": round(value_gap, precision),
                            "weight_thousand_short_tons": round(weight_gap, precision),
                            "dollars_per_short_ton_premium_pct": round(100 * (ratios[first] / ratios[second] - 1))}
    return values


def survey_figures(cells):
    ranges, value_upper, weight_lower = check_ranges(*(cells[side] for side in CFS_SIDES))
    result = summarize(cells, None, CFS_SIDES)
    for direction, interval in zip(CFS_SIDES, ranges):
        _, _, value_cv, weight_cv = cells[direction]
        result[direction].update(value_cv_pct=float(value_cv), weight_cv_pct=float(weight_cv),
                                 value_range_90_millions=list(interval))
    result["difference"].update(value_margin_90_upper_bound_millions=value_upper,
                                weight_margin_90_lower_bound_thousand_short_tons=weight_lower)
    value, weight, value_cv, weight_cv = cells["within_zone"]
    result["within_zone"] = {"value_millions": int(value), "weight_thousand_short_tons": int(weight),
                             "value_cv_pct": float(value_cv), "weight_cv_pct": float(weight_cv)}
    return result


def check_figures(cfs, faf, official_name):
    figures = {"framework zone 392 official name": official_name}
    comparisons = (
        ("survey", cfs, CFS_SIDES, "from zone / to zone"),
        ("framework", faf, ("leaves", "arrives"), "leaves / arrives"),
    )
    for key, result, directions, label in comparisons:
        cells = (*directions, "difference")
        values = tuple(round(result[side]["value_millions"]) for side in cells)
        weights = tuple(round(result[side]["weight_thousand_short_tons"]) for side in cells)
        ratios = tuple(result[side]["dollars_per_short_ton"] for side in directions)
        figures[f"{key} value ($m), {label} / difference"] = values
        figures[f"{key} weight (thousand short tons), {label} / difference"] = weights
        figures[f"{key} dollars per short ton, {label} / premium (%)"] = (
            *ratios, result["difference"]["dollars_per_short_ton_premium_pct"])
    for key in ("value", "weight"):
        figures[f"survey {key} CV (%), from zone / to zone"] = tuple(
            cfs[side][f"{key}_cv_pct"] for side in CFS_SIDES)
    figures["survey value 90% ranges ($m), from zone / to zone"] = tuple(
        tuple(cfs[side]["value_range_90_millions"]) for side in CFS_SIDES)
    figures["survey difference margins (value upper $m / weight lower thousand short tons)"] = (
        cfs["difference"]["value_margin_90_upper_bound_millions"],
        cfs["difference"]["weight_margin_90_lower_bound_thousand_short_tons"],
    )
    figures["survey within zone (value $m / weight thousand short tons / CVs %)"] = tuple(cfs["within_zone"].values())
    for kind, sides in faf["by_trade_type"].items():
        figures[f"framework {kind} value ($m), leaves / arrives"] = tuple(
            sides[side]["value_millions"] for side in ("leaves", "arrives"))
        figures[f"framework {kind} weight (thousand short tons), leaves / arrives"] = tuple(
            sides[side]["weight_thousand_short_tons"] for side in ("leaves", "arrives"))
    figures["framework within-zone import / export US legs ($m)"] = tuple(faf["not_in_sums"].values())
    true_end = faf["by_true_end"]
    figures["framework true starts / ends ($m)"] = (
        true_end["starts_value_millions"], true_end["ends_value_millions"])
    figures["framework true starts / ends (thousand short tons)"] = (
        true_end["starts_weight_thousand_short_tons"], true_end["ends_weight_thousand_short_tons"])
    for side, label in (("leaves", "destinations"), ("arrives", "origins")):
        figures[f"framework domestic {label} (zone / $m / thousand short tons)"] = tuple(
            (partner["zone"], partner["value_millions"], partner["weight_thousand_short_tons"])
            for partner in faf["top_domestic_partners"][side]
        )
    for label, expected in EXPECTED.items():
        if figures[label] != expected:
            raise ValueError(f"Check 1: {label} figures differ: expected {expected}, got {figures[label]}")
    for label, figure in figures.items():
        print(f"  {label}: {figure}")


def build_result(cfs, faf, employment_share, official_name):
    return {
        "meta": {
            "year": 2022,
            "commodity": {"sctg": "24", "name": "Plastics and rubber"},
            "zone": {"name": "Cleveland–Akron–Canton freight zone", "official_name": official_name,
                     "faf": FAF_ZONE, "cfs": CFS_ZONE},
            "sources": {name: {"url": url, "sha256": digest, "snapshot_date": directory.split("/")[-1][:10]}
                        for name, (directory, url, digest) in INPUTS.items()},
            "rows_read": {CFS_FILE: CFS_ROWS, FAF_FILE: FAF_ROWS},
        },
        "survey": cfs,
        "framework": faf,
        "footprint": {"county_count": 18, "county_count_in_zone": 13,
                      "zone_jobs_share_bounds_pct": employment_share},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-dir", required=True, type=Path, help="Read the pinned archives from this directory")
    parser.add_argument("--check", action="store_true", help="Compare the rebuild with the committed JSON")
    args = parser.parse_args()
    raw_dir = args.raw_dir
    try:
        source_cells = survey(raw_dir)
        cfs = survey_figures(source_cells)
        counties, names = geography(raw_dir)
        employment_share = zone_jobs(raw_dir, counties)
        faf = framework(raw_dir, names)
        official_name = names[FAF_ZONE]
        check_figures(cfs, faf, official_name)
        result = build_result(cfs, faf, employment_share, official_name)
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
