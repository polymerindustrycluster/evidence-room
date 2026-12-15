"""The Laborshed source line and two occupation labels carry the 14 December 2026 corrections.

Run: python -B _data/build/test_laborshed_occupations_notes.py

fetch_lodes.py and fetch_oews.py write the old strings, so laborshed_occupations_notes_patch.py
corrects the shipped files. This fails if a file is not corrected.
"""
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
        self.assertEqual(r.stdout.count("already corrected"), 2, r.stdout)


if __name__ == "__main__":
    unittest.main()
