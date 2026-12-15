"""The Revisions and Cost-scissors data files carry the 14 December 2026 corrections, and so does the producer.

Run: python -B _data/build/test_revisions_cost_notes.py

derive_rest.py cannot run from a clone (a build cache), so revisions_cost_notes_patch.py
corrects the shipped files. This fails if a file is not corrected, or if the producer would
write the old row wording again.
"""
import ast
import subprocess
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent


class RevisionsCostNotes(unittest.TestCase):
    def test_shipped_files_corrected(self):
        r = subprocess.run([sys.executable, "-B", str(HERE / "revisions_cost_notes_patch.py"), "--check"],
                           cwd=HERE, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(r.stdout.count("already corrected"), 2, r.stdout)

    def test_producer_row_does_not_claim_every_value(self):
        found = {n.value for n in ast.walk(ast.parse((HERE / "derive_rest.py").read_text(encoding="utf-8")))
                 if isinstance(n, ast.Constant) and isinstance(n.value, str)}
        self.assertIn("one (series, reference month) with the versions on record for it", found)
        self.assertEqual([s for s in found if "ever published" in s], [])


if __name__ == "__main__":
    unittest.main()
