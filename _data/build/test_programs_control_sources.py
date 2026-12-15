"""The Programs data file names the peer-trade control as a comparison set, and the patch proves its own work.

Run: python -B _data/build/test_programs_control_sources.py

derive_programs.py cannot run from a clone (it reads a sibling census checkout), so
programs_control_sources_patch.py corrects the shipped file. This fails if the file or the
deriver still says "the same IPEDS pull", if the file's refetch note still opens "same rule", if
--check does not catch either old wording, or if the patch changes any byte but those strings.
"""
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
REL = "programs/data/viz-data.json"
OLD = "the same IPEDS pull re-run for six peer technician CIPs as a control"
NEW = "an IPEDS comparison set from six peer technician CIPs"
NOTE_OLD = '"note": "same rule, different pull dates (census'
NOTE_NEW = '"note": "different pull dates (census'


def run(script, *args):
    return subprocess.run([sys.executable, "-B", str(script), *args], capture_output=True, text=True)


class ProgramsControlSources(unittest.TestCase):
    def test_shipped_file_and_deriver_corrected(self):
        r = run(HERE / "programs_control_sources_patch.py", "--check")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("already corrected", r.stdout)
        for rel in (REL, "_data/build/derive_programs.py", "programs/app.js"):
            text = (ROOT / rel).read_text(encoding="utf-8")
            self.assertNotIn("same IPEDS pull", text, rel)
            self.assertEqual(text.count(NEW), 1, rel)
        data = (ROOT / REL).read_text(encoding="utf-8")
        self.assertNotIn("same rule, different pull", data)
        self.assertEqual(data.count(NOTE_NEW), 1)

    def test_check_catches_old_wording_and_patch_changes_one_string(self):
        with tempfile.TemporaryDirectory() as tmp:
            tree = Path(tmp)
            (tree / "_data" / "build").mkdir(parents=True)
            shutil.copy(HERE / "programs_control_sources_patch.py", tree / "_data" / "build")
            shipped = (ROOT / REL).read_bytes()
            (tree / REL).parent.mkdir(parents=True)
            script = tree / "_data" / "build" / "programs_control_sources_patch.py"
            for pairs in ([(NEW, OLD)], [(NOTE_NEW, NOTE_OLD)], [(NEW, OLD), (NOTE_NEW, NOTE_OLD)]):
                planted = shipped
                for fixed, old in pairs:
                    planted = planted.replace(fixed.encode(), old.encode())
                self.assertNotEqual(planted, shipped)
                (tree / REL).write_bytes(planted)
                r = run(script, "--check")
                self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
                self.assertIn("NOT corrected", r.stdout)
                r = run(script)
                self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
                self.assertEqual((tree / REL).read_bytes(), shipped)
                self.assertEqual(run(script, "--check").returncode, 0)


if __name__ == "__main__":
    unittest.main()
