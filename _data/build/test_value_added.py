"""Check the implied US totals, withheld weights, coverage and a changed ZIP."""
from collections import Counter
import csv
from contextlib import redirect_stdout
from fractions import Fraction
from hashlib import sha256
import io
import json
import os
from pathlib import Path
from shutil import copy, copyfile
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZIP_DEFLATED, ZipFile

HERE = Path(__file__).resolve().parent
if sys.flags.isolated:
    sys.path.insert(0, str(HERE))
from derive_value_added import OUT, WEIGHTS, available, capital_spending, check_hourly_rank, derive_year, measures
from fetch_value_added import (CODES, COUNTY_ROWS, FILE_COUNTS, PINS, check_coverage, check_county_rows,
                               extract, read_archive)


class ValueAddedTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # shortcut: CI holds no Census archives, so these run only where VALUE_ADDED_RAW_DIR names the raw store.
        if "VALUE_ADDED_RAW_DIR" not in os.environ:
            raise unittest.SkipTest("VALUE_ADDED_RAW_DIR unset: the Census archives are not on this machine")
        cls.raw_dir = Path(os.environ["VALUE_ADDED_RAW_DIR"])
        cls.rows = {year: extract(year, cls.raw_dir)[0] for year in PINS}

    def test_implied_us_value_added(self):
        for year, rows in self.rows.items():
            for depth in (4, 6):
                codes = sorted(c for c in CODES if len(c) == depth)
                for field in WEIGHTS:
                    with self.subTest(year=year, depth=depth, field=field):
                        implied = sum(Fraction(int(rows["39", c][field]) * int(rows["00", c]["VALADD"]),
                                               int(rows["00", c][field])) for c in codes)
                        gap = int(rows["39", "326"]["VALADD"]) / implied - 1
                        self.assertEqual(gap, measures(rows, "39", codes, field)[2])
                        print(f"{year} {depth}-digit {field} implied-total gap: {float(gap):.2%}")

    def test_ohio_withheld_weights_fail(self):
        for year, rows in self.rows.items():
            for depth in (4, 6):
                codes = sorted(c for c in CODES if len(c) == depth)
                for code in [*codes, "326"]:
                    for field in WEIGHTS:
                        changed = rows | {("39", code): {**rows["39", code], field + "_F": "D"}}
                        with self.subTest(year=year, code=code, field=field):
                            with self.assertRaisesRegex(ValueError, rf"39 NAICS {code} {field} unavailable \(D\)"):
                                measures(changed, "39", codes, field)
        print("PASS: withholding any required Ohio EMP or HOURS cell fails in both years")

    def test_coverage_rejects_missing_rows(self):
        for year, rows in self.rows.items():
            for key, message in [(("54", "326"), "state coverage"),
                                 (("39", "326191"), "industry coverage"),
                                 (("06", "326199"), "state industry rows")]:
                with self.subTest(year=year, key=key):
                    changed = dict(rows)
                    del changed[key]
                    with self.assertRaisesRegex(ValueError, message):
                        check_coverage(year, changed, FILE_COUNTS[year], FILE_COUNTS[year])
            bad_count = FILE_COUNTS[year] | {"02": FILE_COUNTS[year]["02"] - 1}
            with self.assertRaisesRegex(ValueError, "geography yield mismatch"):
                check_coverage(year, rows, bad_count, FILE_COUNTS[year])
        print("PASS: dropped state, industry, and geography count each fail")

    def test_county_row_finer_than_three_digits_fails(self):
        for year in PINS:
            check_county_rows(year, Counter(naics_326=COUNTY_ROWS[year]))
            for changed in (Counter(naics_326=COUNTY_ROWS[year], finer=1), Counter(naics_326=COUNTY_ROWS[year] - 1)):
                with self.subTest(year=year, changed=dict(changed)):
                    with self.assertRaisesRegex(ValueError, "county rows for NAICS 326"):
                        check_county_rows(year, changed)
        print("PASS: a county row finer than three digits, or a dropped county row, fails in both years")

    def test_cohort_and_six_digit_ranks(self):
        output = json.loads(OUT.read_text(encoding="utf-8"))["years"]
        for year, rank in (("2017", 6), ("2022", 7)):
            four = output[year]["hourly_rank"]["4"]
            six = output[year]["hourly_rank"]["6"]
            self.assertEqual(four["included"][7]["fips"], "39")
            self.assertEqual(four["excluded"], [])
            self.assertEqual(six["ohio"], {"rank_low": rank, "rank_high": rank, "of": 10})
            self.assertEqual(len(six["included"]), 10)
            self.assertEqual({r["fips"] for r in four["included"]}, {r["fips"] for r in six["included"]})

        states = {r["fips"]: r for r in output["2017"]["hourly_rank"]["6"]["included"]}
        wisconsin = states["55"]
        self.assertTrue(wisconsin["exact"])
        self.assertEqual((wisconsin["cells_published"], wisconsin["unassigned_hours"]), (15, 0))
        texas = states["48"]
        self.assertFalse(texas["exact"])
        self.assertEqual((texas["cells_published"], texas["unassigned_hours"]), (14, 1_315_000))
        self.assertTrue(all(available(self.rows[2017], "48", c, "EMP") for c in CODES if len(c) == 6))

    def test_rank_guards_reject_mutations(self):
        output = json.loads(OUT.read_text(encoding="utf-8"))["years"]
        for year in output:
            states = output[year]["hourly_rank"]["6"]["included"]
            bounds = {r["fips"]: (r["gap_low_pct"], r["gap_high_pct"]) for r in states}
            cohort = set(bounds)
            dropped = dict(bounds)
            del dropped["37"]
            crossed = bounds | {"37": (-10, 0)}
            top_half = bounds | {"42": (-30, -30)}
            if year == "2022":
                top_half["55"] = (-30, -30)
            for changed, message in [(dropped, "must cover all ten states"),
                                     (crossed, "overlap Ohio's gap"),
                                     (top_half, "reaches the top half at rank 5")]:
                with self.subTest(year=year, defect=message):
                    with self.assertRaisesRegex(ValueError, message) as failure:
                        check_hourly_rank(changed, cohort)
                    print(f"{year} mutation rejected: {failure.exception}")

    def test_withheld_texas_hours_filled_with_zero_fail(self):
        rows = self.rows[2017]
        key = ("48", "326211")
        self.assertEqual((rows[key]["HOURS"], rows[key]["HOURS_F"]), ("0", "D"))
        changed = rows | {key: {**rows[key], "HOURS_F": ""}}
        with redirect_stdout(io.StringIO()):
            with self.assertRaisesRegex(ValueError, "six-digit hourly bounds differ") as failure:
                derive_year(2017, changed, {})
        print(f"2017 mutation rejected after filling Texas 326211 HOURS with zero: {str(failure.exception).split(':')[0]}")

    def test_capital_spending_rejects_mutations(self):
        rows = self.rows[2022]
        for key, flag, message in (
            (("39", "326"), "CEXTOT_F", "39 NAICS 326 CEXTOT unavailable"),
            (("00", "326199"), "CEXTOT_F", "00 NAICS 326199 CEXTOT unavailable"),
            (("00", "326199"), "EMP_F", "00 NAICS 326199 EMP unavailable"),
            (("39", "326199"), "EMP_F", "39 NAICS 326199 EMP unavailable"),
        ):
            with self.subTest(key=key, flag=flag), redirect_stdout(io.StringIO()):
                changed = rows | {key: {**rows[key], flag: "D"}}
                with self.assertRaisesRegex(ValueError, message):
                    capital_spending(2022, changed)
        key = ("39", "326")
        changed = rows | {key: {**rows[key], "CEXTOT": "900000"}}
        with redirect_stdout(io.StringIO()):
            with self.assertRaisesRegex(ValueError, "six-digit hourly capital spending gap"):
                capital_spending(2022, changed)
        print("PASS: withheld required cells and a spending increase past the hourly stop are rejected")

    def test_changed_zip_rejected_by_hash_and_figure_check(self):
        with TemporaryDirectory(dir=HERE.parents[1]) as tmp:
            root = Path(tmp)
            build = root / "_data/build"
            build.mkdir(parents=True)
            for name in ("fetch_value_added.py", "derive_value_added.py", "contact.py", "footprints.py"):
                copy(HERE / name, build)
            snapshot = root / "value-per-worker/data" / OUT.name
            snapshot.parent.mkdir(parents=True)
            copyfile(OUT, snapshot)
            archive = root / "econ-census/2026-12-02-er/EC1731BASIC.zip"
            command = [sys.executable, "-I", "_data/build/derive_value_added.py", "--check", "--raw-dir", str(root)]
            result = subprocess.run(command, cwd=root, capture_output=True, text=True)
            self.assertEqual(result.returncode, 1, result.stderr)
            self.assertIn(f"No such file or directory: '{archive}'", result.stderr)
            print("PASS: missing archive in raw store rejected")
            data, receipt = read_archive(2017, self.raw_dir)
            source = csv.DictReader(io.StringIO(data.decode("utf-8-sig")), delimiter="|")
            stream = io.StringIO(newline="")
            writer = csv.DictWriter(stream, fieldnames=source.fieldnames, delimiter="|")
            writer.writeheader()
            changed = 0
            for row in source:
                geo = row.get("GEOTYPE", row.get("#GEOTYPE"))
                if geo == "01" and row["GEOCOMP"] == "00" and row["NAICS2017"] == "3261":
                    row["VALADD"] = str(int(row["VALADD"]) + 10_000_000)
                    changed += 1
                writer.writerow(row)
            self.assertEqual(changed, 1)
            archive.parent.mkdir(parents=True)
            with ZipFile(archive, "w", ZIP_DEFLATED) as zipped:
                zipped.writestr(receipt["member"], stream.getvalue().encode("utf-8"))
            result = subprocess.run(command, cwd=root, capture_output=True, text=True)
            self.assertEqual(result.returncode, 1, result.stderr)
            self.assertIn("EC1731BASIC.zip SHA-256 mismatch", result.stderr)
            print("PASS: changed ZIP rejected by SHA-256")
            # Repin only the scratch copy to exercise the figure check past the digest.
            fetch = build / "fetch_value_added.py"
            fetch.write_text(fetch.read_text().replace(PINS[2017], sha256(archive.read_bytes()).hexdigest()), encoding="utf-8")
            result = subprocess.run(command, cwd=root, capture_output=True, text=True)
            self.assertEqual(result.returncode, 1, result.stderr)
            self.assertIn("2017 4-digit spec figures differ", result.stderr)
            print(result.stderr.strip())


if __name__ == "__main__":
    unittest.main()
