"""Two occupation labels carry the 14 December 2026 correction, and derive_laborshed.py writes the
Laborshed source line it corrected.

Run: python -B _data/build/test_laborshed_occupations_notes.py

fetch_oews.py writes the old labels, so laborshed_occupations_notes_patch.py corrects the shipped
file. This fails if the file is not corrected.
"""
import ast
import json
import subprocess
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent


class LaborshedOccupationsNotes(unittest.TestCase):
    def test_shipped_files_corrected(self):
        r = subprocess.run([sys.executable, "-B", str(HERE / "laborshed_occupations_notes_patch.py"), "--check"],
                           cwd=HERE, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(r.stdout.count("already corrected"), 1, r.stdout)

    def test_laborshed_source_line_is_the_scripts(self):
        tree = ast.parse((HERE / "derive_laborshed.py").read_text(encoding="utf-8"))
        line = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign)
                    and n.targets[0].id == "SOURCE")
        shipped = json.loads((HERE / "../../laborshed/data/laborshed.json").read_text(encoding="utf-8"))
        self.assertEqual(shipped["meta"]["source"], line)


if __name__ == "__main__":
    unittest.main()
