"""Check the export parser and the shipped cohort and rank bounds."""

from fractions import Fraction
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
from derive_exports_per_job import OUT, STATES, job_ratios, ohio_rank, read_trade, select_states


class ExportsPerJobTest(unittest.TestCase):
    def test_missing_export_cell(self):
        header = ["ALL_VAL_YR", "YEAR", "MONTH", "COMM_LVL", "E_COMMODITY", "CTY_CODE", "STATE"]
        rows = [["1", "2025", "12", "HS2", "40", "-", state] for state in STATES.values()]
        self.assertEqual(len(read_trade(json.dumps([header, *rows]), 2025, "40")), 50)
        with self.assertRaisesRegex(ValueError, "missing export cells"):
            read_trade(json.dumps([header, *rows[:-1]]), 2025, "40")

    def test_shipped_cohort_and_ranks(self):
        data = json.loads(OUT.read_text())
        cohort, floor, outsider = select_states(data["state_jobs_2024"])
        self.assertEqual(set(cohort), set(data["cohort"]))
        self.assertEqual((floor, outsider), (34897, 33813))
        for row in data["years"].values():
            ratios = {state: job_ratios(item["exports"], item["jobs"])
                      for state, item in row["states"].items()}
            self.assertEqual(ohio_rank(ratios), row["ohio_rank"])
            for state, (low, high) in ratios.items():
                self.assertEqual([int(low + Fraction(1, 2)), int(high + Fraction(1, 2))],
                                 row["states"][state]["per_job"])
        ohio = data["years"]["2024"]["states"]["OH"]
        ratios = {state: job_ratios(item["exports"], item["jobs"])
                  for state, item in data["years"]["2024"]["states"].items()}
        ratios["OH"] = job_ratios(ohio["exports"], [1, ohio["jobs"][1]])
        with self.assertRaisesRegex(ValueError, r"Ohio rank changed to \[1, 7\]"):
            ohio_rank(ratios)
