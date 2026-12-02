"""Reject a changed survey estimate, overlapping ranges and missing coverage."""
from decimal import Decimal
from hashlib import sha256
from io import StringIO
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
if sys.flags.isolated:
    sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import derive_freight as freight

HEADER = "GEO_ID|DDESTGEO|DMODE|COMM|YEAR|VAL|TON|VAL_S|TON_S|VAL_F|TON_F|VAL_S_F|TON_S_F"
FROM_ZONE = f"{freight.CFS_ZONE}|0100000US|00|24|2022|16404|3210|8.2|11.8||||"
TO_ZONE = f"0100000US|{freight.CFS_ZONE}|00|24|2022|10602|3098|4.1|8.6||||"
WITHIN = f"{freight.CFS_ZONE}|{freight.CFS_ZONE}|00|24|2022|2454|423|17.9|24.2||||"


class FreightTest(unittest.TestCase):
    def test_survey_mutations(self):
        snapshot = json.loads(freight.OUT.read_text(encoding="utf-8"))
        names = {freight.FAF_ZONE: snapshot["meta"]["zone"]["official_name"]}
        cases = [
            ("control", (FROM_ZONE, TO_ZONE, WITHIN), None),
            ("changed value", (FROM_ZONE.replace("|16404|", "|16405|"), TO_ZONE, WITHIN),
             "Check 1: survey value"),
            ("value gap below bound", (FROM_ZONE.replace("|16404|", "|12000|"), TO_ZONE, WITHIN),
             r"Check 4: survey 90% ranges overlap.*value gap 1398 does not exceed the upper margin"),
            ("weight gap above bound", (FROM_ZONE.replace("|3210|", "|3500|"), TO_ZONE, WITHIN),
             "Check 4: survey absolute weight gap 402 exceeds the lower margin"),
            ("short file", (FROM_ZONE, TO_ZONE), "Check 3: CF2200A17.zip row count mismatch"),
        ]
        name = freight.CFS_FILE
        directory, url, _ = freight.INPUTS[name]
        with TemporaryDirectory(dir=HERE.parents[1]) as scratch:
            archive = Path(scratch) / directory / name
            archive.parent.mkdir(parents=True)
            fixture_output = Path(scratch) / "freight.json"
            fixture_output.write_text(freight.OUT.read_text(encoding="utf-8"), encoding="utf-8")
            for label, rows, error in cases:
                with self.subTest(label=label):
                    with ZipFile(archive, "w") as fixture:
                        fixture.writestr("CF2200A17.dat", "\n".join((HEADER, *rows, "")))
                    fixture_pin = sha256(archive.read_bytes()).hexdigest()
                    with (patch.object(sys, "argv", [str(HERE / "derive_freight.py"), "--check",
                                                    "--raw-dir", scratch]),
                          patch.object(freight, "CFS_ROWS", 3),
                          patch.object(freight, "OUT", fixture_output),
                          patch.object(freight, "geography", return_value=(set(), names)),
                          patch.object(freight, "zone_jobs",
                                       return_value=snapshot["footprint"]["zone_jobs_share_bounds_pct"]),
                          patch.object(freight, "framework", return_value=snapshot["framework"])):
                        with self.assertRaisesRegex(SystemExit, "SHA-256 mismatch"):
                            freight.main()
                        with patch.dict(freight.INPUTS, {name: (directory, url, fixture_pin)}):
                            # Use the fixture's receipt and row count for the control comparison.
                            snapshot["meta"]["sources"][name]["sha256"] = fixture_pin
                            snapshot["meta"]["rows_read"][name] = 3
                            fixture_output.write_text(json.dumps(snapshot), encoding="utf-8")
                            if error is None:
                                freight.main()
                                with patch.object(freight, "T_90", Decimal("1.645")):
                                    with self.assertRaisesRegex(SystemExit, "Check 1: survey value 90% ranges") as failure:
                                        freight.main()
                                    print(f"Rejected old multiplier: {failure.exception}")
                            else:
                                with self.assertRaisesRegex(SystemExit, error) as failure:
                                    freight.main()
                                print(f"Rejected {label}: {failure.exception}")

    def test_framework_true_end_gap(self):
        names = {str(zone): str(zone) for zone in range(101, 108)}
        header = "dms_orig,dms_dest,sctg2,value_2022,tons_2022,trade_type"
        rows = ["392,101,24,200,1,2", "101,392,24,100,1,3", "392,392,24,1,1,3"]
        for zone in range(102, 108):
            rows.extend((f"392,{zone},24,3,1,1", f"{zone},392,24,2,1,1"))
        with patch.object(freight, "FAF_ROWS", len(rows) + 1):
            with patch.object(freight, "records", return_value=StringIO("\n".join(
                    (header, *rows, "392,392,24,3,1,2", "")))):
                result = freight.framework(Path("."), names)
                self.assertEqual(result["by_true_end"], {
                    "starts_value_millions": 19, "ends_value_millions": 15,
                    "starts_weight_thousand_short_tons": 7, "ends_weight_thousand_short_tons": 7,
                })
                for side in ("leaves", "arrives"):
                    partners = result["top_domestic_partners"][side]
                    self.assertEqual([partner["zone"] for partner in partners], list(map(str, range(102, 108))))
                print("Rejected port legs from domestic rankings in both directions")
            with patch.object(freight, "records", return_value=StringIO("\n".join(
                    (header, *rows, "392,392,24,30,1,2", "")))):
                with self.assertRaisesRegex(ValueError, "true-end value gap has a different sign") as failure:
                    freight.framework(Path("."), names)
                print(f"Rejected opposite true-end gap: {failure.exception}")

    def test_framework_shortfall(self):
        with self.assertRaisesRegex(ValueError, "Check 3: FAF6.0.zip row count mismatch") as failure:
            freight.check_yield(freight.FAF_FILE, freight.FAF_ROWS - 1, freight.FAF_ROWS)
        print(f"Rejected framework shortfall: {failure.exception}")

    def test_zone_missing_county(self):
        county_zones = {county: "399" if county in freight.OUTSIDE else "392"
                        for county in freight.FOOTPRINT}
        county_zones["39019"] = "392"
        freight.check_zone(county_zones)
        del county_zones["39005"]
        with self.assertRaisesRegex(ValueError, r"unmatched \['39005'\]") as failure:
            freight.check_zone(county_zones)
        print(f"Rejected missing county: {failure.exception}")


if __name__ == "__main__":
    unittest.main()
