"""Rebuild Ohio and U.S. industrial gas price coverage from held EIA annual tables."""

import argparse
import csv
from datetime import datetime
from decimal import Decimal
from html.parser import HTMLParser
import json
from pathlib import Path
import re

SERIES = ("N3035OH4", "N3035US4", "N3035OH2", "NA1562_SOH_2")
YEARS = (2024, 2025)
OUT = Path(__file__).resolve().parents[2] / "cost-scissors/data/gas-coverage.json"


class AnnualTable(HTMLParser):
    def __init__(self):
        super().__init__()
        self.cells = []
        self.rows = []
        self.cell = None

    def handle_starttag(self, tag, attrs):
        if tag == "td" and dict(attrs).get("class") in {"B3", "B4"}:
            self.cell = []

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)

    def handle_endtag(self, tag):
        if tag == "td" and self.cell is not None:
            self.cells.append("".join(self.cell).strip())
            self.cell = None
        if tag == "tr" and self.cells:
            self.rows.append(self.cells)
            self.cells = []


def read_annual(path):
    table = AnnualTable()
    table.feed(path.read_text(encoding="latin-1"))
    table.close()
    values = {}
    for decade, *cells in table.rows:
        if not re.fullmatch(r"\d{3}0's", decade) or len(cells) != 10:
            raise ValueError(f"{path.name}: malformed annual row {decade!r}")
        for offset, cell in enumerate(cells):
            year = int(decade[:4]) + offset
            if year in values:
                raise ValueError(f"{path.name}: duplicate year {year}")
            if cell in {"", "-", "--", "NA", "W"}:
                continue
            if not re.fullmatch(r"(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?", cell):
                raise ValueError(f"{path.name}: {year}: invalid value {cell!r}")
            values[year] = Decimal(cell.replace(",", ""))
    if max(values, default=None) != YEARS[-1]:
        raise ValueError(f"{path.name}: expected latest year {YEARS[-1]}, got {max(values, default=None)}")
    for year in YEARS:
        if year not in values:
            raise ValueError(f"{path.name}: missing {year}")
    return {year: values[year] for year in YEARS}


def derive(raw_dir):
    annual = {series: read_annual(raw_dir / f"{series.lower()}a.htm") for series in SERIES}
    with (raw_dir / "PROVENANCE.tsv").open(encoding="utf-8", newline="") as f:
        fetched = max(datetime.fromisoformat(row["fetch_time"]).date().isoformat()
                      for row in csv.DictReader(f, delimiter="\t"))

    reconciliation = {}
    for year in YEARS:
        ohio, us, total, others = (annual[series][year] for series in SERIES)
        if not (0 < total and 0 <= others <= total and 0 <= ohio <= 100 and 0 <= us <= 100):
            raise ValueError(f"{year}: invalid shares or delivery volumes: {ohio}, {us}, {total}, {others}")
        covered = total - others
        share = covered / total * 100
        if round(share, 1) != ohio:
            raise ValueError(f"{year}: ({total} - {others}) / {total} = {share:.4f}%, published {ohio}%")
        reconciliation[year] = {"covered_mmcf": int(covered), "covered_pct": float(round(share, 2))}
        print(f"{year}: Ohio {ohio:.1f}%, U.S. {us:.1f}%; "
              f"{total / 1000:.3f} − {others / 1000:.3f} = {covered / 1000:.3f} "
              f"billion cubic feet ({share:.2f}%)")
    if round(annual["N3035OH4"][YEARS[-1]]) >= 2:
        raise ValueError(f"{YEARS[-1]}: Ohio coverage rounds to at least 2%")

    return {
        "meta": {
            "status": "PUBLISHED",
            "fetched": fetched,
            "limitations": (
                "The coverage share measures gas volume. Henry Hub is a spot price at a hub, "
                "before delivery. The U.S. Energy Information Administration revises its annual "
                "figures. The company that delivers the gas reports deliveries for the account of others."
            ),
        },
        "series": {
            key: {year: float(value) if key.endswith("4") else int(value)
                  for year, value in observations.items()}
            for key, observations in annual.items()
        },
        "ohio_reconciliation": reconciliation,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-dir", type=Path, required=True)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    try:
        output = json.dumps(derive(args.raw_dir), indent=2) + "\n"
        if args.check:
            if OUT.read_text(encoding="utf-8") != output:
                raise ValueError(f"held annual data do not match {OUT.name}")
        else:
            OUT.write_text(output, encoding="utf-8")
    except (OSError, ValueError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
