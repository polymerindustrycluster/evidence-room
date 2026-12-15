"""The Patents data files carry the corrected row definition, and the patch proves its own work.

Run: python -B _data/build/test_patents_row.py

fetch_patents.py cannot run from a clone (USPTO key, live API), so patents_row_patch.py corrects
the shipped files. This fails if a file still says "metro", if --check does not catch the old
wording, or if the patch changes any byte but the one row string.
"""
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
FILES = ("patents/data/patents.json", "_data/patents.json")
OLD = "in each of the four metro anchor cities."
NEW = "in each of the four anchor cities."


def run(script, *args):
    return subprocess.run([sys.executable, "-B", str(script), *args], capture_output=True, text=True)


class PatentsRow(unittest.TestCase):
    def test_shipped_files_corrected(self):
        r = run(HERE / "patents_row_patch.py", "--check")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(r.stdout.count("already corrected"), 2, r.stdout)
        for rel in FILES:
            text = (ROOT / rel).read_text(encoding="utf-8")
            self.assertNotIn("metro", text.lower(), rel)
            self.assertEqual(text.count(NEW), 1, rel)

    def test_check_catches_old_wording_and_patch_changes_one_string(self):
        with tempfile.TemporaryDirectory() as tmp:
            tree = Path(tmp)
            (tree / "_data" / "build").mkdir(parents=True)
            shutil.copy(HERE / "patents_row_patch.py", tree / "_data" / "build")
            shipped = {}
            for rel in FILES:
                shipped[rel] = (ROOT / rel).read_bytes()
                (tree / rel).parent.mkdir(parents=True, exist_ok=True)
                (tree / rel).write_bytes(shipped[rel].replace(NEW.encode(), OLD.encode()))
            script = tree / "_data" / "build" / "patents_row_patch.py"
            r = run(script, "--check")
            self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
            self.assertEqual(r.stdout.count("NOT corrected"), 2, r.stdout)
            r = run(script)
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            for rel in FILES:
                self.assertEqual((tree / rel).read_bytes(), shipped[rel], rel)
            self.assertEqual(run(script, "--check").returncode, 0)


if __name__ == "__main__":
    unittest.main()
