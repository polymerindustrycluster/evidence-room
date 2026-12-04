"""The credit check distinguishes calls, delegated fetches and offline repairs."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from verify_consistency import script_makes_request


class ScriptCredits(unittest.TestCase):
    def test_fetch_paths(self):
        build = Path(__file__).resolve().parent
        for name in ("fetch_fed_contracts", "fetch_freight", "derive_atlas"):
            with self.subTest(name=name):
                self.assertTrue(script_makes_request(build / (name + ".py")))
        self.assertFalse(script_makes_request(build / "repair_chain.py"))

    def test_url_and_unused_import_are_not_calls(self):
        with TemporaryDirectory() as directory:
            script = Path(directory) / "cached.py"
            script.write_text('"""https://example.org/"""\nfrom urllib.request import urlopen\n')
            self.assertFalse(script_makes_request(script))


if __name__ == "__main__":
    unittest.main()
