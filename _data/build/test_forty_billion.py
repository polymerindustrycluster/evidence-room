"""Check the shipped data in CI and exercise the two corpus defects when mounted."""
import json
import os
from pathlib import Path
import unittest

from derive_forty_billion import OUT, pages, scan_state, check_reference, bind_figures


class Shipped(unittest.TestCase):
    def test_printed_figures(self):
        page = (OUT.parents[1]/'index.html').read_text()
        data = json.loads(OUT.read_text())
        self.assertEqual(page, bind_figures(page, data))
        wrong = page.replace('996</span> workplaces', '966</span> workplaces', 1)
        self.assertNotEqual(page, wrong)
        self.assertNotEqual(wrong, bind_figures(wrong, data))
        # Only the corrections mount may hold a hand-written number.
        for before in ('</main>', '<p class="foot-more">'):
            self.assertEqual(page.count(before), 1)
            with self.assertRaisesRegex(ValueError, 'number outside'):
                bind_figures(page.replace(before, '<p>7</p>' + before), data)

    def test_figures(self):
        data = json.loads(OUT.read_text())
        f = data['figures']
        self.assertEqual((f['chemicals']['value'] + f['plastics']['value']) * f['share']['value']/100,
                         data['revenue_calculation'])
        self.assertEqual(data['revenue_calculation'], 42.375)
        for key in ['products', 'three', 'proxy']:
            self.assertEqual(f[key]['unit'], 'billion current dollars')
        for key in ['chemicals', 'plastics', 'revenue']:
            self.assertEqual(f[key]['unit'], 'billion dollars (price basis unstated)')
        for row in data['bea']['years'].values():
            total = None if None in (row['325'], row['326']) else round(row['325'] + row['326'], 1)
            self.assertEqual(total, row['sum'])
        claims = json.loads((OUT.parents[1]/'claims.json').read_text())['claims']
        def holds():
            return all(eval(c['assert'], {'D': data}) for c in claims)
        self.assertTrue(holds())
        f['three']['value'] += 1
        self.assertFalse(holds())


class Held(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(os.environ.get('CORPUS', ''))
        if not os.environ.get('CORPUS') or not cls.root.is_dir():
            print('SKIP corpus mutations: set CORPUS to the held document directory')
            raise unittest.SkipTest('held corpus unavailable')

    def test_value_added(self):
        path, = self.root.glob('02*/*2019-06.pdf')
        pp = pages(path)
        pp[79] = pp[79].replace('$10,290', '$40,290')
        with self.assertRaisesRegex(ValueError, 'PDF 80: Ohio industry'):
            scan_state(pp)
        print('Injected $40.290 billion: rejected')

    def test_footnote(self):
        path, = self.root.glob('01*/2022-03*.pdf')
        page = pages(path)[11]
        check_reference(page)
        with self.assertRaisesRegex(ValueError, 'missing PDF figure or citation'):
            check_reference(page.replace('GDP23.', 'GDP22.'))
        print('Injected footnote 22: rejected')
