"""Check the withheld-cell comparison against held BLS annual files.

WHAT IT ADDS
  Recounts released, flagged and absent cells and the establishment counts on flagged rows.

WHAT ONE ROW IS
  One private-sector county and industry code in one year.

TRAPS
  Absent rows have no disclosure flag. Code 332 includes 3327.
"""
import argparse
from collections import Counter
import csv
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from derive_unanswered import PAGE, WITHHELD_COUNTS, pinned
from footprints import PIC12, PIC18

CODES = {'polymer': ('3252', '3255', '326'), 'metalworking': ('3327', '3335', '332')}
COLUMNS = ('area_fips', 'own_code', 'industry_code', 'agglvl_code', 'size_code', 'year',
           'qtr', 'disclosure_code', 'annual_avg_estabs')
PINS = {
    ('2024', '3252'): ('2026-12-02-er',
        '2eeb7691b621baf07b101d86be09ac47727a7b2a80e607ffe5beebc4f4c49eef'),
    ('2024', '3255'): ('2026-12-02-er',
        '84cc8e9b68859605a88365437ef8c3d823b0493674df0aa82cc37d9b60ff3456'),
    ('2024', '326'): ('2026-12-02-er',
        '3fe57abd3e94279729c25a1872b149359696487b1d0e891ad7f9ce08c97cfa05'),
    ('2024', '3327'): ('2026-12-05-er',
        'eb76f51c68f3c63b09d21bf7cd548dca01eb5032516371311f2842739104898b'),
    ('2024', '3335'): ('2026-12-05-er',
        'aa4c76320a2293f5c087cd0dbb0998fd010cd590df5b4d9855727a32de5c6a1d'),
    ('2024', '332'): ('2026-12-05-er',
        'a2ea1f198bfcf3ce7f2b1ffd84d04977854be85371d8e34731cbe99fa1791885'),
    ('2025', '3252'): ('2026-12-05-er',
        '58a505287bb30f810df01359f806fee86371192d04c1717b5b405513bfa97cd0'),
    ('2025', '3255'): ('2026-12-05-er',
        'accecdb894110eac3d723772c868910e43ef497f58d2f70bfb8e3bd78479cb44'),
    ('2025', '326'): ('2026-12-05-er',
        'c71a79af10f4ca18dbe0d7990fa8be4fe76822e3bd2c84d054da41f6075c445b'),
    ('2025', '3327'): ('2026-12-05-er',
        'a9dee26521bdf5856fa1db06809d71a2cb8518812434e326b73bdacaf38b9896'),
    ('2025', '3335'): ('2026-12-05-er',
        '0b42286a13e0f4aa563265fd982e6f7f78edb7e591239517014c62930c8c4a14'),
    ('2025', '332'): ('2026-12-05-er',
        '5491ee0945df45530fcb9cb8542c964bc022414ca495875b732a7cf604a02f22'),
}
EXPECTED_PIC12 = {
    '2024': {
        'polymer': {'expected': 36, 'released': 23, 'flagged': 11, 'absent': 2,
            "establishments": {'1': 4, '2': 3, '3': 3, '8': 1}},
        'metalworking': {'expected': 36, 'released': 35, 'flagged': 1, 'absent': 0,
            "establishments": {'2': 1}},
    },
    '2025': {
        'polymer': {'expected': 36, 'released': 24, 'flagged': 10, 'absent': 2,
            "establishments": {'1': 4, '2': 2, '3': 3, '4': 1}},
        'metalworking': {'expected': 36, 'released': 35, 'flagged': 1, 'absent': 0,
            "establishments": {'2': 1}},
    },
}


def read_counties(raw, year, code):
    day, digest = PINS[year, code]
    file = pinned(raw / 'bls-qcew' / day / f'{year}-industry-{code}.csv', digest)
    rows = {}
    with file.open(encoding='utf-8', newline='') as stream:
        reader = csv.DictReader(stream, strict=True)
        fields = reader.fieldnames or []
        if tuple(fields[:len(COLUMNS)]) != COLUMNS or len(set(fields)) != len(fields):
            raise ValueError(f'{file.name}: bad columns')
        for row in reader:
            if None in row or None in row.values():
                raise ValueError(f'{file.name}:{reader.line_num}: wrong number of fields')
            county = row['area_fips']
            if county not in PIC18 or row['own_code'] != '5':
                continue
            scope = tuple(row[field] for field in ('year', 'qtr', 'industry_code', 'size_code', 'agglvl_code'))
            flag, count = row['disclosure_code'], row['annual_avg_estabs']
            if scope != (year, 'A', code, '0', str(72 + len(code))) or county in rows:
                raise ValueError(f'{file.name}:{reader.line_num}: bad scope or repeated county {county}')
            if flag not in ('', 'N') or not (count.isascii() and count.isdecimal()):
                raise ValueError(f'{file.name}:{reader.line_num}: bad flag or establishment count')
            rows[county] = (flag, int(count))
    return rows


def tally(counties, by_code):
    cells = [rows.get(county) for rows in by_code for county in counties]
    histogram = Counter(cell[1] for cell in cells if cell is not None and cell[0] == 'N')
    flagged = sum(histogram.values())
    absent = cells.count(None)
    result = {'expected': len(cells), 'released': len(cells) - flagged - absent,
              'flagged': flagged, 'absent': absent,
              'establishments': {str(k): histogram[k] for k in sorted(histogram)}}
    return result


def check(raw):
    payload = {}
    for year in ('2024', '2025'):
        payload[year] = {}
        for group, codes in CODES.items():
            by_code = [read_counties(raw, year, code) for code in codes]
            for counties, expected in ((PIC12, EXPECTED_PIC12), (PIC18, WITHHELD_COUNTS)):
                result = tally(counties, by_code)
                histogram = [(int(k), v) for k, v in result['establishments'].items()]
                print(len(counties), year, group, result['expected'], result['flagged'], result['absent'], histogram)
                if result != expected[year][group]:
                    raise ValueError(f'{len(counties)} counties {year} {group}: recount differs: {result}')
                if counties is PIC18:
                    payload[year][group] = result
    data = json.loads((PAGE / 'data/questions.json').read_text())
    entries = [q for q in data['questions'] if q['id'] == 'U16']
    if len(entries) != 1 or entries[0]['counts'] != payload or data['meta']['as_of'] != '2026-12-05':
        raise ValueError('Published withheld-cell counts or retrieval date differ from the pinned releases')
    print('withheld-cells matches')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', required=True)
    parser.add_argument('--raw-dir', type=Path, required=True)
    check(parser.parse_args().raw_dir)
