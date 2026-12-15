"""cluster-health's health.json carries the 14 December 2026 geography sentence, and so does its producer.

Run: python -B _data/build/test_cluster_health_notes.py

derive_health.py cannot rebuild health.json without undoing later patches, so
cluster_health_notes_patch.py corrects the shipped file. This fails if the file is not
corrected, or if the producer would write a different geography text than the file holds.
"""
import ast
import json
import subprocess
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]


class ClusterHealthNotes(unittest.TestCase):
    def test_shipped_file_corrected(self):
        r = subprocess.run([sys.executable, "-B", str(HERE / "cluster_health_notes_patch.py"), "--check"],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_producer_writes_the_shipped_text(self):
        shipped = json.loads((ROOT / "cluster-health/data/health.json").read_text(encoding="utf-8"))["meta"]["geography"]
        tree = ast.parse((ROOT / "cluster-health/derive_health.py").read_text(encoding="utf-8"))
        found = {n.value for n in ast.walk(tree) if isinstance(n, ast.Constant) and isinstance(n.value, str)}
        self.assertIn(shipped, found)
        self.assertFalse(any(s.startswith("Every employment, wage and contracting") for s in found))


if __name__ == "__main__":
    unittest.main()
