"""The Atlas data file carries the corrected method notes, and the patch proves its own work.

Run: python -B _data/build/test_atlas_notes.py

atlas/data/viz-data.json has no producer, so atlas_notes_patch.py corrects its notes. This fails
if the file still carries a retired wording, if --check does not catch it, or if the patch
changes any byte but the three notes.
"""
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
REL = "atlas/data/viz-data.json"
# (new text in the shipped file, the old text it replaced)
PAIRS = [
    (" 2024 is missing.", " Non-degree training is out of scope; 2024 is missing."),
    ("placed at a city centroid, stated per-dot in the hover; leaving the directory is not closing.",
     "placed at their city’s centroid, stated per-dot in the hover; leaving the directory is not "
     "closing, and the map caption says which of the seven actually closed."),
    ("carries no Puerto Rico inset.\"",
     "carries no Puerto Rico inset; it is named beside the map rather than dropped.\""),
    ("Dot radius follows the square root of lifetime completions plus a floor.",
     "Dot area scales with lifetime completions."),
]


def run(script, *args):
    return subprocess.run([sys.executable, "-B", str(script), *args], capture_output=True, text=True)


class AtlasNotes(unittest.TestCase):
    def test_shipped_file_corrected(self):
        r = run(HERE / "atlas_notes_patch.py", "--check")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("already corrected", r.stdout)
        text = (ROOT / REL).read_text(encoding="utf-8")
        for new, old in PAIRS:
            self.assertEqual(text.count(new), 1, new)
            self.assertNotIn(old, text)

    def test_check_catches_old_wording_and_patch_changes_three_notes(self):
        shipped = (ROOT / REL).read_text(encoding="utf-8")
        old = shipped
        for new, was in PAIRS:
            old = old.replace(new, was, 1)
        self.assertNotEqual(old, shipped)
        with tempfile.TemporaryDirectory() as tmp:
            tree = Path(tmp)
            (tree / "_data" / "build").mkdir(parents=True)
            shutil.copy(HERE / "atlas_notes_patch.py", tree / "_data" / "build")
            (tree / REL).parent.mkdir(parents=True)
            (tree / REL).write_text(old, encoding="utf-8")
            script = tree / "_data" / "build" / "atlas_notes_patch.py"
            r = run(script, "--check")
            self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
            self.assertIn("NOT corrected", r.stdout)
            self.assertEqual((tree / REL).read_text(encoding="utf-8"), old)
            r = run(script)
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            self.assertEqual((tree / REL).read_text(encoding="utf-8"), shipped)
            self.assertEqual(run(script, "--check").returncode, 0)


if __name__ == "__main__":
    unittest.main()
