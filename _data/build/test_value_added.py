"""Check the implied US totals, withheld weights, coverage and a changed ZIP."""
import csv
from fractions import Fraction
from hashlib import sha256
import io
import json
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
from derive_value_added import OUT, WEIGHTS, measures
from fetch_value_added import CODES, FILE_COUNTS, PINS, check_coverage, extract, read_archive


class ValueAddedTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = {year: extract(year)[0] for year in PINS}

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

    def test_cohort_and_six_digit_ranks(self):
        output = json.loads(OUT.read_text(encoding="utf-8"))["years"]
        expected = {
            "2017": (["17", "06", "42", "39", "37", "18"], {"26", "48", "55", "13"}),
            "2022": (["06", "42", "39", "37"], {"48", "26", "17", "18", "13", "55"}),
        }
        for year, (included, excluded) in expected.items():
            four = output[year]["hourly_rank"]["4"]
            six = output[year]["hourly_rank"]["6"]
            self.assertEqual(four["included"][7]["fips"], "39")
            self.assertEqual(len(four["included"]), 10)
            self.assertEqual(four["excluded"], [])
            self.assertEqual([r["fips"] for r in six["included"]], included)
            self.assertEqual({r["fips"] for r in six["excluded"]}, excluded)
            self.assertEqual({r["fips"] for r in four["included"]}, set(included) | excluded)

    def test_changed_zip_rejected_by_hash_and_figure_check(self):
        with TemporaryDirectory(dir=HERE.parents[1]) as tmp:
            root = Path(tmp)
            build = root / "_data/build"
            build.mkdir(parents=True)
            for name in ("fetch_value_added.py", "derive_value_added.py", "contact.py"):
                copy(HERE / name, build)
            snapshot = root / "value-per-worker/data" / OUT.name
            snapshot.parent.mkdir(parents=True)
            copyfile(OUT, snapshot)
            for year in PINS:
                data, receipt = read_archive(year)
                if year == 2017:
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
                    archive = root / (receipt["table"] + ".zip")
                    with ZipFile(archive, "w", ZIP_DEFLATED) as zipped:
                        zipped.writestr(receipt["member"], stream.getvalue().encode("utf-8"))
                else:
                    # The mutated 2017 figures fail before the 2022 input is read.
                    break
            command = [sys.executable, "-I", "_data/build/derive_value_added.py", "--check", "--raw-dir", str(root)]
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
