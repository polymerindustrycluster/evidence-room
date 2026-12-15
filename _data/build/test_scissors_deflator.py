"""Cost-scissors divides each month by CPI-U for that same month, and the producer fails closed."""
import copy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from sync_scissors_deflator import read_raw, shipped, synchronized

ROOT = Path(__file__).resolve().parents[2]
PRODUCT = 'PPI: plastics and rubber products manufacturing'


class ScissorsDeflatorTest(unittest.TestCase):
    def setUp(self):
        self.current = json.loads((ROOT / 'cost-scissors/data/scissors.json').read_text(encoding='utf-8'))

    def test_july_2026_divides_by_july_2026(self):
        # Bureau values, CUUR0000SA0: January 2019 251.712, July 2026 333.918. Dividing by the
        # 2019 and 2025 annual means instead gives about 111, not 105.
        product = next(s for s in self.current['series'] if s['label'] == PRODUCT)
        cpi = self.current['deflator']['values']
        self.assertEqual((cpi['2019-01'], cpi['2026-07']), (251.712, 333.918))
        real = product['now']['index'] / (cpi[product['now']['date'][:7]] / cpi[self.current['deflator']['base']])
        self.assertAlmostEqual(real, 139.76 / (333.918 / 251.712), places=9)
        self.assertEqual(f'{real - 100:.0f}', '5')

    def test_every_month_has_its_own_value_or_none(self):
        d = self.current['deflator']
        self.assertEqual(d['unavailable'], {'2025-10': 'Data unavailable due to the 2025 lapse in appropriations'})
        self.assertNotIn('2025-10', d['values'])
        self.assertEqual(len(d['values']) + len(d['unavailable']), 91)   # January 2019 to July 2026

    def test_shipped_table_reproduces_the_file(self):
        self.assertEqual(synchronized(self.current, *shipped(self.current)), self.current)
        stale = copy.deepcopy(self.current)
        stale['meta']['nominal'] = 'The real-terms paragraph uses a separate annual-CPI approximation.'
        stale['meta']['sentinel'] = 'Preserve unrelated corrections'
        rebuilt = synchronized(stale, *shipped(stale))
        self.assertNotEqual(rebuilt, stale)
        self.assertEqual(rebuilt['series'], self.current['series'])
        self.assertEqual(rebuilt['meta']['sentinel'], 'Preserve unrelated corrections')
        self.assertEqual(rebuilt['meta']['nominal'], self.current['meta']['nominal'])

    def test_filled_or_missing_month_fails_closed(self):
        filled = copy.deepcopy(self.current)
        filled['deflator']['values']['2025-10'] = 324.5
        with self.assertRaises(ValueError):
            synchronized(filled, *shipped(filled))
        gap = copy.deepcopy(self.current)
        del gap['deflator']['values']['2026-03']
        with self.assertRaises(ValueError):
            synchronized(gap, *shipped(gap))
        annual = copy.deepcopy(self.current)
        annual['deflator'] = {'base_year': '2019', 'values': {'2019': 255.657, '2025': 321.943}}
        with self.assertRaises(ValueError):
            shipped(annual)

    def test_raw_folder_is_read_by_hash(self):
        with tempfile.TemporaryDirectory() as tmp:
            raw = Path(tmp)
            data = [{'year': '2019', 'period': 'M01', 'value': '251.712', 'footnotes': [{}]},
                    {'year': '2019', 'period': 'M13', 'value': '255.657', 'footnotes': [{}]},
                    {'year': '2025', 'period': 'M10', 'value': '-',
                     'footnotes': [{'code': 'X', 'text': 'Data unavailable due to the 2025 lapse in appropriations'}]}]
            (raw / 'cpi.json').write_text(json.dumps({'status': 'REQUEST_SUCCEEDED', 'Results': {
                'series': [{'seriesID': 'CUUR0000SA0', 'data': data}]}}), encoding='utf-8')
            (raw / 'PROVENANCE.tsv').write_text(
                'url\tfetch_time_utc\tcommand\tnote\n'
                'https://api.bls.gov/publicAPI/v1/timeseries/data/\t2026-12-15T21:28:41Z\t'
                'curl -X POST --data \'{"seriesid":["CUUR0000SA0"],"startyear":"2019","endyear":"2025"}\' -o cpi.json\tx\n',
                encoding='utf-8')
            sha = lambda n: hashlib.sha256((raw / n).read_bytes()).hexdigest()
            (raw / 'SHA256SUMS').write_text(f"{sha('cpi.json')}  cpi.json\n{sha('PROVENANCE.tsv')}  PROVENANCE.tsv\n",
                                            encoding='utf-8')
            values, unavailable, files = read_raw(raw)
            self.assertEqual(values, {'2019-01': 251.712})
            self.assertEqual(list(unavailable), ['2025-10'])
            self.assertEqual(files[0]['fetched'], '2026-12-15T21:28:41Z')
            (raw / 'cpi.json').write_text((raw / 'cpi.json').read_text().replace('251.712', '251.713'))
            with self.assertRaises(ValueError):
                read_raw(raw)


if __name__ == '__main__':
    unittest.main()
