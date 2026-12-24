"""The wages and churn data files carry the 14 December 2026 corrections, and so do their producers.

Run: python -B _data/build/test_wages_churn_notes.py

derive_rest.py and fetch_mfg_baseline.py cannot run from a clone (build caches, network), so
wages_churn_notes_patch.py corrects the shipped files. This fails if a file is not corrected,
or if a producer would write the old wording or the withdrawn series again.
"""
import ast
import subprocess
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent


def strings(script):
    return {n.value for n in ast.walk(ast.parse((HERE / script).read_text(encoding="utf-8")))
            if isinstance(n, ast.Constant) and isinstance(n.value, str)}


class WagesChurnNotes(unittest.TestCase):
    def test_shipped_files_corrected(self):
        r = subprocess.run([sys.executable, "-B", str(HERE / "wages_churn_notes_patch.py"), "--check"],
                           cwd=HERE, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(r.stdout.count("already corrected"), 3, r.stdout)

    def test_producer_writes_the_same_row_text(self):
        tree = ast.parse((HERE / "wages_churn_notes_patch.py").read_text(encoding="utf-8"))
        rows = {t.id: ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign)
                for t in n.targets if isinstance(t, ast.Name) and t.id in ("WAGES_ROW", "CHURN_ROW")}
        self.assertEqual(sorted(rows), ["CHURN_ROW", "WAGES_ROW"])
        for name, script in (("CHURN_ROW", "derive_churn.py"), ("WAGES_ROW", "derive_wages.py")):
            self.assertIn(rows[name], strings(script), name)

    def test_producer_drops_the_withdrawn_series(self):
        self.assertNotIn('"national_326_trend": tide',
                         (HERE / "fetch_mfg_baseline.py").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
