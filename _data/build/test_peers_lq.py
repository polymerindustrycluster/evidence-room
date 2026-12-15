"""Peers prints BLS's location quotient; its definition must describe the bureau's basis.

Run: python -B _data/build/test_peers_lq.py

THE DEFECT (2026-10-04). The peers methods defined concentration as "the industry's share
of an area's private jobs divided by its share of private jobs nationwide". The numbers the
page prints are not that. fetch_peers.py stores QCEW's own `lq_annual_avg_emplvl` column on
the own_code 5 industry rows, and the bureau computes that column with private industry jobs
over ALL jobs in the area, every ownership, and the same ratio nationally (the sources page
works Summit 2025 both ways: 3.272 on the bureau's basis, 3.124 private over private).

THE FIXTURE. Akron's printed 4.69 is rebuilt from components on the documented basis: the
Akron metro is exactly Summit and Portage (peers akron-sum claim), whose private plastics and
rubber jobs and all-ownership totals location-quotient/data/lq.json carries; the national
share is pinned by Ohio's cell in the same file, which is computed on the same basis and
reproduces the bureau's column. Then the definition on the page is held to that basis.
"""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PEERS = json.loads((ROOT / "peers/data/peers.json").read_text(encoding="utf-8"))
LQ = json.loads((ROOT / "location-quotient/data/lq.json").read_text(encoding="utf-8"))
REG = json.loads((ROOT / "sources/data/registry.json").read_text(encoding="utf-8"))
CELL = {(c["year"], c["area"], c["naics"]): c for c in LQ["cells"]}
YEAR = PEERS["cross_year"]


def peers_app():
    return re.sub(r"\s+", " ", (ROOT / "peers/app.js").read_text(encoding="utf-8"))


def definitions():
    src = (ROOT / "peers/app.js").read_text(encoding="utf-8")
    m = re.search(r"definitions:\s*`(.*?)`\}\);", src, re.S)
    return re.sub(r"\s+", " ", m.group(1)) if m else ""


class PeersLocationQuotient(unittest.TestCase):
    def test_peers_reads_the_bureau_column(self):
        fetch = (ROOT / "_data/build/fetch_peers.py").read_text(encoding="utf-8")
        self.assertIn('"lq": num(r["lq_annual_avg_emplvl"])', fetch)
        self.assertIn('r["own_code"] != "5"', fetch)
        # the same published column, read twice: peers' Ohio cell and lq.json's
        ohio = CELL[(YEAR, "39000", "326")]
        self.assertEqual(PEERS["states"]["326"]["subject_lq"], ohio["lq_published"])

    def test_bureau_basis_is_all_ownership(self):
        b = REG["lq"]["basis"]
        self.assertEqual(round(b["bls_basis"], 2), b["bls_published"])
        self.assertNotEqual(round(b["same_basis"], 2), b["bls_published"])

    def test_akron_printed_lq_reproduces_on_the_documented_basis(self):
        ohio = CELL[(YEAR, "39000", "326")]
        national = ohio["emp"] / ohio["local_total"] / ohio["lq"]
        summit, portage = CELL[(YEAR, "39153", "326")], CELL[(YEAR, "39133", "326")]
        jobs = summit["emp"] + portage["emp"]
        every_job = summit["local_total"] + portage["local_total"]
        m = PEERS["metros"]["326"]
        self.assertEqual(jobs, m["subject_emp"])
        self.assertEqual(f"{jobs / every_job / national:.2f}", f"{m['subject_lq']:.2f}")
        self.assertEqual(f"{m['subject_lq']:.2f}", "4.69")

    def test_definition_states_the_bureau_basis(self):
        d = definitions()
        self.assertTrue(d, "peers/app.js definitions block not found")
        self.assertIn("every job in the area, public and private", d)
        self.assertNotRegex(d, r"divided by its share of private jobs nationwide")

    def test_dot_tip_names_the_jobs_rank(self):
        # rankOf ranks by jobs, and Akron's jobs rank is not its rank on concentration (6th, 8th),
        # so the tip beside "× the national share" must name the jobs rank (audit, 14 Dec 2026)
        src = peers_app()
        m = PEERS["metros"]["326"]
        self.assertIn("p.emp > SC.find(q => q.area === a).emp", src)
        self.assertNotEqual(m["rank_emp"], m["rank_lq"])
        tip = re.search(r"function dotTip\(p\) \{(.*?)`; \}", src).group(1)
        self.assertIn("jobs rank <span", tip)
        self.assertNotRegex(tip, r"(?<!jobs )rank <span")

    def test_withheld_establishments_are_not_called_withheld(self):
        # BLS withholds jobs; the establishment count of a withheld area is published (Chicago's 518)
        src = peers_app()
        self.assertTrue(all(x["estabs"] for x in PEERS["metros"]["326"]["could_displace"]))
        self.assertIn('"Establishments in areas with jobs withheld"', src)
        self.assertNotIn('"Establishments withheld"', src)
        self.assertIn("areas with jobs withheld hold <span", src)
        self.assertNotIn("withheld areas hold <span", src)

    def test_only_the_regional_total_is_pic12(self):
        # the disclosure table counts 1,838 county areas, nearly all outside the twelve
        self.assertNotRegex(peers_app(), r"every county on this page is")


if __name__ == "__main__":
    unittest.main()
