"""Checks for changes that would misstate a question or its figure."""
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from derive_unanswered import PAGE, validate


class QuestionsTest(unittest.TestCase):
    def setUp(self):
        self.questions = json.loads((PAGE / "data/questions.json").read_text())["questions"]
        self.claims = json.loads((PAGE / "claims.json").read_text())["claims"]
        self.values = {"old-form-narrow": 16, "old-form-wide": 28, "award-narrow": 12.5, "award-wide": 40.25}

    def inject(self, field, value, figure=False):
        validate(self.questions, self.claims, self.values)
        target = (next(q for q in self.questions if q["id"] == "U15")["figures"][0]
                  if figure else self.questions[0])
        target[field] = value
        with self.assertRaises(ValueError):
            validate(self.questions, self.claims, self.values)
        print(self.id().split(".")[-1], "clean=pass injected=FAIL")

    def test_banned_verdict(self):
        self.inject("checked", "We found no effect.")

    def test_unregistered_source(self):
        self.inject("sources", {"unregistered": "Commuting flows"})

    def test_unapproved_reason(self):
        self.inject("reason", "Missing.")

    def test_small_count(self):
        self.inject("checked", "There were 8 decisions.")

    def test_same_count_substitution(self):
        self.inject("question", "Did new hires earn more in warehouses?")

    def test_public_id_swap(self):
        self.inject("id", "U17")

    def test_unrelated_claim(self):
        self.inject("claim", "old-form-wide", figure=True)

    def test_changed_printed_value(self):
        self.inject("value", 13, figure=True)

    def test_withheld_cell_cannot_replace_absent_row(self):
        validate(self.questions, self.claims, self.values)
        subprocess.run(["node", "unanswered/check-withheld.mjs"], cwd=PAGE.parent, check=True)
        entry = next(q for q in self.questions if q["id"] == "U16")
        cells = entry["counts"]["2025"]["polymer"]
        cells["absent"] -= 1
        cells["flagged"] += 1
        cells["establishments"]["0"] += 1
        with self.assertRaisesRegex(ValueError, "counts differ"):
            validate(self.questions, self.claims, self.values)
        print(self.id().split(".")[-1], "clean=pass injected=FAIL")
