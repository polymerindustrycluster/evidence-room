"""Derive the health story's annual jobs/workplaces comparison from held QCEW files.

No network calls. Invoked by derive_health.py --workplaces-only --source-dir PATH.
Writes only data/workplaces.json; the full health rebuild remains separate.

SAME COUNTIES IN EVERY YEAR (since the PIC-18 move, 2026-12-24). The bureau withholds plastics and
rubber jobs in some counties and years. A change between two years is only a change if both years
count the same places, so the region here is the PIC-18 counties whose jobs are published in every
year, and `left_out` names the rest with the years withheld. Workplace counts are published even
where jobs are not, so `left_out` carries those, and `all_counties` totals them for all eighteen.
"""
import argparse
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
YEARS = list(range(2015, 2026))
NEIGHBORS = {'18000': 'Indiana', '21000': 'Kentucky', '26000': 'Michigan',
             '42000': 'Pennsylvania', '54000': 'West Virginia'}


def withheld_years(rows, areas, industry):
    """{area: [years withheld or absent]} for the areas not published in every year."""
    shown = {(r['area'], r['year']) for r in rows
             if r['naics'] == industry and r['own'] == '5' and not r['disclosure'] and r['emp']}
    gaps = {a: [y for y in YEARS if (a, y) not in shown] for a in areas}
    return {a: ys for a, ys in gaps.items() if ys}


def cells_by_key(rows, areas, industry, peer=False):
    found = {}
    for r in rows:
        if r['area'] not in areas or r['naics'] != industry or r['year'] not in YEARS:
            continue
        # Legacy peer rows omit ownership after fetch_peers.py filters own_code=5.
        # If a later extract carries a code, it must not contradict that scope.
        if peer and any(str(r[k]) != '5' for k in ('own', 'own_code', 'ownership') if k in r):
            raise ValueError(f'Peer ownership is not private: {r["area"]} {r["year"]}')
        if not peer and r['own'] != '5':
            continue
        key = (r['area'], r['year'])
        if key in found:
            raise ValueError(f'Duplicate annual cell: {key} {industry}')
        if (r.get('suppressed') if peer else r['disclosure']) or r['emp'] is None or r['estabs'] is None:
            raise ValueError(f'Undisclosed annual cell: {key} {industry}')
        if r['emp'] <= 0 or r['estabs'] <= 0:
            raise ValueError(f'Nonpositive value requires adjudication: {key}')
        found[key] = {'area': r['area'], 'year': r['year'],
                      'jobs': r['emp'], 'establishments': r['estabs']}
    expected = {(a, y) for a in areas for y in YEARS}
    if set(found) != expected:
        raise ValueError(f'Missing annual cells: {sorted(expected - set(found))}')
    return found


def series(cells):
    return [{'year': y, **{k: sum(r[k] for r in cells.values() if r['year'] == y)
                           for k in ('jobs', 'establishments')}} for y in YEARS]


def change(rows, start, end):
    a, b = (next(r for r in rows if r['year'] == y) for y in (start, end))
    return {'start': start, 'end': end,
            **{k + '_pct': round((b[k] / a[k] - 1) * 100, 6)
               for k in ('jobs', 'establishments')},
            'jobs_per_establishment_pct': round((b['jobs'] / b['establishments']) /
                                                (a['jobs'] / a['establishments']) * 100 - 100, 6)}


def build(source_dir):
    raw = json.loads((source_dir / 'qcew.json').read_text(encoding='utf-8'))
    peers = json.loads((source_dir / 'peers.json').read_text(encoding='utf-8'))
    if not peers.get('meta', {}).get('row', '').startswith(
            'one (year, area, NAICS) annual-average cell, private ownership.'):
        raise ValueError('Peer extract must declare its legacy private ownership scope')
    wages = json.loads((HERE.parent / 'wages/data/wages.json').read_text(encoding='utf-8'))
    foot = wages['meta']['footprint']
    region = {r['area']: r['area_name'] for r in raw if r['area_name'] in foot['counties']}
    if len(region) != foot['n'] or set(region.values()) != set(foot['counties']):
        raise ValueError(f'{foot["label"]} footprint cannot be resolved exactly')
    gaps = withheld_years(raw, region, '326')
    areas = {a: n for a, n in region.items() if a not in gaps}
    local = cells_by_key(raw, areas, '326')
    group = f'{len(areas)} {foot["label"]} counties'
    groups = [{'name': group, 'naics': '326', 'series': series(local)}]
    for area, name in [('39000', 'Ohio'), ('US000', 'United States')]:
        groups.append({'name': name, 'naics': '326',
                       'series': series(cells_by_key(raw, [area], '326'))})
    for area, name in NEIGHBORS.items():
        groups.append({'name': name, 'naics': '326',
                       'series': series(cells_by_key(peers['rows'], [area], '326', True))})
    groups.append({'name': f'Manufacturing, same {len(areas)}', 'naics': '31-33',
                   'series': series(cells_by_key(raw, areas, '31-33'))})
    for g in groups:
        g['windows'] = [change(g['series'], a, b)
                        for a, b in [(2022, 2025), (2015, 2025), (2019, 2025),
                                     (2022, 2024), (2023, 2025), (2024, 2025)]]
    county = []
    for area, name in areas.items():
        a, b = local[area, 2022], local[area, 2025]
        county.append({'area': area, 'name': name, 'jobs_2022': a['jobs'],
                       'jobs_2025': b['jobs'], 'jobs_change': b['jobs'] - a['jobs'],
                       'establishments_2022': a['establishments'],
                       'establishments_2025': b['establishments'],
                       'establishments_change': b['establishments'] - a['establishments']})
    # Workplace counts survive where jobs are withheld, so the eighteen can be totalled on them.
    sites = {(r['area'], r['year']): r['estabs'] for r in raw
             if r['naics'] == '326' and r['own'] == '5' and r['area'] in region}
    if any((a, y) not in sites or sites[a, y] is None for a in region for y in (2022, 2025)):
        raise ValueError('A county has no workplace count; the all-county total cannot be stated')
    left_out = [{'area': a, 'name': region[a], 'years_withheld': gaps[a],
                 'establishments_2022': sites[a, 2022], 'establishments_2025': sites[a, 2025]}
                for a in sorted(gaps)]
    # Compare independently held by-area and by-industry extracts on identical keys.
    overlap = cells_by_key(peers['rows'], list(areas) + ['39000', 'US000'], '326', True)
    primary = cells_by_key(raw, list(areas) + ['39000', 'US000'], '326')
    differences = [{'area': a, 'year': y, 'measure': k, 'by_area': primary[a, y][k],
                    'by_industry': overlap[a, y][k]}
                   for a, y in primary for k in ('jobs', 'establishments')
                   if primary[a, y][k] != overlap[a, y][k]]
    if differences:
        raise ValueError(f'By-area and by-industry extracts disagree: {differences}')
    # Health's inherited wages series must agree cell-for-cell before the new view joins it.
    wage_lookup = {(r['area'], r['year']): r['emp'] for r in wages['trend']
                   if r['naics'] == '326' and r['area'] in areas}
    if any(wage_lookup.get(key) != row['jobs'] for key, row in local.items()):
        raise ValueError('Held QCEW employment differs from the published wages source')
    return {
        'meta': {'source': 'BLS QCEW annual-average files; held by-area and by-industry extracts',
                 'row': 'One private-ownership (own=5), NAICS 326 area-year; manufacturing benchmark NAICS 31–33 separately.',
                 'method': 'Annual-average jobs and establishments. Establishments are rounded averages of quarterly counts, not unique businesses or a panel of the same sites.',
                 'basis': f'The region is the {len(areas)} of {len(region)} {foot["label"]} counties whose plastics and rubber jobs are published in every year from {YEARS[0]} to {YEARS[-1]}. ' + ' and '.join(', '.join(region[a] for a in sorted(gaps)).rsplit(', ', 1)) + ' are left out of every year, because the bureau withholds their jobs in at least one.',
                 'limitations': f'Repeated aggregate observations cannot identify changes within surviving plants, productivity, automation, or labor shortages. State comparators are larger geographies; Ohio and the US include {foot["label"]}.',
                 'fetched': peers['meta']['fetched'],
                 'footprint': foot},
        'years': YEARS, 'base_year': 2022, 'ownership': '5', 'naics': '326',
        'groups': groups, 'counties': sorted(county, key=lambda r: r['jobs_change']),
        'left_out': left_out,
        'all_counties': {k: sum(sites[a, y] for a in region)
                         for k, y in (('establishments_2022', 2022), ('establishments_2025', 2025))},
        'source_cells': list(local.values()),
        'receipts': [{'file': name, 'sha256': hashlib.sha256((source_dir / name).read_bytes()).hexdigest()}
                     for name in ['qcew.json', 'peers.json']],
        'vintage_check': {'compared_cells': len(primary), 'differences': differences,
                          'note': 'Agreement between two held extracts is not a fresh upstream revision audit. Both extracts were downloaded on the fetched date.'},
        'annual_evidence': {'url': 'https://www.bls.gov/cew/downloadable-data-files.htm',
                            'rule': 'BLS provides annual averages only for entire years.',
                            'bulletin': 'https://www.bls.gov/cew/notices/',
                            'bulletin_2025_release': '2026-08-28'},
        'peer_selection': 'All five states bordering Ohio, selected geographically before inspecting changes. Stable state boundaries avoid the metro-definition break. These are context comparators, not matched industrial twins.',
    }


def census_left_out(doc, names):
    """The Census job count for each county left out: the mean of quarters 1 to 3 (2025 stops
    there), 2022 and 2025. A different source from the page's figures, read only to say which way
    the missing counties might move the comparison. A county the Census also withholds is null."""
    out = []
    for name in names:
        emp = {(q['year'], q['q']): q['emp']
               for c in doc['counties'] if c['name'] == name for q in c['quarters']}
        row = {'name': name}
        for y in (2022, 2025):
            vals = [emp.get((y, q)) for q in (1, 2, 3)]
            row[f'jobs_{y}'] = None if None in vals else round(sum(vals) / 3, 1)
        out.append(row)
    return {'source': doc['meta']['source'], 'release': doc['meta']['release'], 'naics': '326',
            'basis': 'Mean of the first three quarters of each year; not comparable with the BLS counts.',
            'counties': out}


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('--source-dir', required=True, type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = build(args.source_dir)
    qwi = args.source_dir / 'qwi_bench.json'      # written by _data/build/fetch_qwi_bench.py
    data['census_left_out'] = census_left_out(json.loads(qwi.read_text(encoding='utf-8')),
                                              [c['name'] for c in data['left_out']])
    data['receipts'].append({'file': qwi.name, 'sha256': hashlib.sha256(qwi.read_bytes()).hexdigest()})
    out = HERE / 'data/workplaces.json'
    if args.check:
        if json.loads(out.read_text(encoding='utf-8')) != data:
            raise SystemExit('FAIL: workplaces.json differs from held-source derivation')
        print('PASS: workplaces.json exactly matches held-source derivation')
    else:
        out.write_text(json.dumps(data, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
        print('WROTE', out)
    for group in data['groups']:
        print(group['name'], group['windows'][0])
    print('VINTAGE', data['vintage_check'])


if __name__ == '__main__':
    main()
