"""Challenge the published-file check with synthetic SBA records."""
from copy import deepcopy
import unittest
from unittest.mock import patch

import derive_defense_awards as build


class AwardChecks(unittest.TestCase):
    def setUp(self):
        self.records = []
        self.directory = {y: 180 for y in build.YEARS}
        for y in build.YEARS:
            for state, defense_count in (("OH", 45), ("IN", 20), ("MN", 12)):
                for i in range(60):
                    self.records.append({"Award Year": y, "Program": "SBIR", "State": state,
                        "Agency": "Department of Defense" if i < defense_count else "Other",
                        "Award Amount": "1", "Company": str(i), "Abstract": "",
                        "Award Title": "epoxy" if y == "2020" and (i < 27 or i >= 45) else ""})
        for r in self.records:
            if r["Award Year"] == "2021" and r["State"] == "OH" and r["Company"] in map(str, range(45, 53)):
                r["Award Title"] = "epoxy"
        self.records.append(dict(self.records[0], **{"Award Year": "2024"}))
        self.baseline = self.derive()
        build.check(self.baseline, self.baseline)

    def derive(self):
        return build.derive(self.records, self.directory)

    def rejected(self):
        with self.assertRaises(ValueError):
            build.check(self.derive(), self.baseline)

    def test_including_2024(self):
        self.directory["2024"] = 1
        with patch.object(build, "YEARS", (*build.YEARS, "2024")):
            self.rejected()

    def test_state_swap(self):
        for row in self.records:
            row["State"] = {"IN": "MN", "MN": "IN"}.get(row["State"], row["State"])
        self.rejected()

    def test_agency_label(self):
        self.records[0]["Agency"] = "Defense"
        self.rejected()

    def test_polymer_text(self):
        self.records[0]["Award Title"] = ""
        for result, expected in ((self.baseline, (27, 50)), (self.derive(), (26, 49))):
            self.assertEqual((result["polymer"]["defense"], result["polymer"]["rows"]), expected)
        self.rejected()

    def test_annual_gap(self):
        for r in self.records[:25]:
            r["Agency"] = "Other"
        data = self.derive()
        with self.assertRaisesRegex(ValueError, "2020 gap below five"):
            build.check(data, data)

    def test_plotted_state_and_year_swaps(self):
        for collection, key, a, b in (("states", "share", 1, 2), ("years", "gap", "2020", "2021")):
            data = deepcopy(self.baseline)
            if collection == "years":
                self.records[0]["Agency"] = "Other"
                data = self.derive()
            published = deepcopy(data)
            x, y = published[collection][a], published[collection][b]
            x[key], y[key] = y[key], x[key]
            with self.assertRaisesRegex(ValueError, collection):
                build.check(data, published)
