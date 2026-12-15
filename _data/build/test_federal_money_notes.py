"""federal-money's awards file and its producer carry the 14 December 2026 correction.

Run: python -B _data/build/test_federal_money_notes.py

derive_fed_awards.py cannot run from a clone (its input, fed_awards.json, is a live pull that
is not committed), so federal_money_notes_patch.py corrects the shipped file. This fails if the
file is not corrected, or if the producer would write the old sentence again.
"""
import ast
import subprocess
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent


class FederalMoneyNotes(unittest.TestCase):
    def test_shipped_file_corrected(self):
        r = subprocess.run([sys.executable, "-B", str(HERE / "federal_money_notes_patch.py"), "--check"],
                           cwd=HERE, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("already corrected", r.stdout)

    def test_producer_writes_the_same_basis(self):
        patch = ast.parse((HERE / "federal_money_notes_patch.py").read_text(encoding="utf-8"))
        basis = next(ast.literal_eval(n.value) for n in patch.body if isinstance(n, ast.Assign)
                     and any(getattr(t, "id", "") == "BASIS" for t in n.targets))
        tree = ast.parse((HERE / "derive_fed_awards.py").read_text(encoding="utf-8"))
        strings = {n.value for n in ast.walk(tree) if isinstance(n, ast.Constant) and isinstance(n.value, str)}
        self.assertIn(basis, strings)

    def test_producer_keeps_no_claim_about_the_check(self):
        text = (HERE / "derive_fed_awards.py").read_text(encoding="utf-8")
        self.assertNotIn("stops saying so", text)


if __name__ == "__main__":
    unittest.main()
