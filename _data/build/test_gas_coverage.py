"""Check the held EIA tables against their workbooks with uv run --with xlrd."""

from decimal import Decimal
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
from derive_gas_coverage import SERIES, YEARS, derive, read_annual


VALUES = {
    "N3035OH4": (0.9, 1.0),
    "N3035US4": (13.6, 13.0),
    "N3035OH2": (323260, 336004),
    "NA1562_SOH_2": (320449, 332523),
}


class GasCoverageTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.raw = Path(directory.name)
        for series, values in VALUES.items():
            cells = [""] * 4 + list(values) + [""] * 4
            (self.raw / f"{series.lower()}a.htm").write_text(
                "<table><tr><td class='B4'>2020's</td>"
                + "".join(f"<td class='B3'>{value}</td>" for value in cells)
                + "</tr></table>", encoding="ascii",
            )
        (self.raw / "PROVENANCE.tsv").write_text("fetch_time\n2026-12-04T14:28:50Z\n", encoding="ascii")

    def test_known_answers(self):
        result = derive(self.raw)
        self.assertEqual(result["series"], {
            "N3035OH4": {2024: 0.9, 2025: 1.0},
            "N3035US4": {2024: 13.6, 2025: 13.0},
            "N3035OH2": {2024: 323260, 2025: 336004},
            "NA1562_SOH_2": {2024: 320449, 2025: 332523},
        })
        self.assertEqual(result["ohio_reconciliation"], {
            2024: {"covered_mmcf": 2811, "covered_pct": 0.87},
            2025: {"covered_mmcf": 3481, "covered_pct": 1.04},
        })
    @unittest.skipUnless(os.environ.get("GAS_COVERAGE_RAW_DIR"),
                         "set GAS_COVERAGE_RAW_DIR to compare the eight held EIA files")
    def test_held_workbooks(self):
        raw = Path(os.environ["GAS_COVERAGE_RAW_DIR"])
        result = derive(raw)
        rows = subprocess.check_output(
            ["uv", "run", "--with", "xlrd", "python", "-I", "-c", """
from pathlib import Path
import sys
import xlrd

for series in sys.argv[2:]:
    book = xlrd.open_workbook(Path(sys.argv[1]) / f"{series}a.xls")
    sheet = book.sheet_by_name("Data 1")
    if sheet.row_values(1) != ["Sourcekey", series]:
        raise ValueError(f"{series}: workbook source key disagrees")
    for i in range(3, sheet.nrows):
        day, value = sheet.row_values(i)
        year = xlrd.xldate_as_datetime(day, book.datemode).year
        if year >= 2024:
            print(series, year, value)
""", str(raw), *SERIES],
            text=True,
        )
        actual = [(series, int(year), Decimal(value))
                  for series, year, value in (line.split() for line in rows.splitlines())]
        self.assertEqual(actual, [
            (series, year, Decimal(str(result["series"][series][year])))
            for series in SERIES for year in YEARS
        ])
        print(f"HTML and XLS agree on {len(actual)}/{len(SERIES) * len(YEARS)} observations")

    def test_rejects_unreconciled_ohio_share(self):
        ohio = self.raw / "n3035oh4a.htm"
        ohio.write_bytes(ohio.read_bytes().replace(b">1.0</td>", b">1.9</td>"))
        self.assertEqual(read_annual(ohio)[2025], Decimal("1.9"))
        with self.assertRaisesRegex(ValueError, r"2025: .*published 1\.9%"):
            derive(self.raw)
        print("Injected 2025 Ohio share of 1.9% rejected by delivery reconciliation")


if __name__ == "__main__":
    unittest.main()
