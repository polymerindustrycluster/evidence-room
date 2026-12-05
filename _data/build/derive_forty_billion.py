"""WHAT IT ADDS
Read the held editions for the Ohio polymer GDP citation check.

WHAT ONE ROW IS
One printed figure, with its measure, scope and page, or one year of Ohio GDP.

TRAPS
GDP, manufacturing value added and revenue have different bases. A12 uses hundreds
of millions. The statewide GDP series includes all chemicals. Suppressed cells
cannot be summed. The June report's cover code differs from its archived URL.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess
from decimal import Decimal
from datetime import date

OUT = Path(__file__).resolve().parents[2] / 'forty-billion/data/forty-billion.json'
THREE = ['326', '32521', '325991']
BILLIONS = 'billion current dollars'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def pages(path):
    raw = subprocess.check_output(['pdftotext', '-q', '-layout', path, '-']).decode()
    pp = raw.split('\f')
    info = subprocess.check_output(['pdfinfo', path]).decode()
    n = int(re.search(r'^Pages:\s+(\d+)', info, re.M)[1])
    require(pp.pop() == '' and len(pp) == n, f'{path.name}: incomplete PDF')
    print(f'{path.name}: {len(pp)}/{n} pages')
    return pp


def match(page, pattern):
    m = re.search(pattern, ' '.join(page.split()))
    require(m, f'missing PDF figure or citation: {pattern}')
    return m


def check_reference(page):
    match(page, r'72,000 employees in 996 companies contributing \$40\+ billion to the Ohio GDP\s*23\.')


def scan_state(pp):
    """Read the Ohio industry columns, excluding national and all-industry totals."""
    def check(values, scale, page, count):
        require(len(values) == count, f'PDF {page}: expected {count} cells, read {len(values)}')
        values = [float(v.replace(',', '')) / scale for v in values]
        require(max(values) < 40, f'PDF {page}: Ohio industry GDP or manufacturing value added reaches $40B')
        print(f'PDF {page}: {len(values)}/{count} Ohio cells; max {max(values):g} billion')
        return max(values)

    peaks = []
    for page, count in [(80, 21), (81, 15)]:
        body = pp[page-1].split('Notes:')[0]
        rows = [line for line in body.splitlines() if '$' in line and '2017 GDP:' not in line]
        peaks.append(check([re.search(r'\$([\d,]+)', r)[1] for r in rows], 1000, page, count))
    for page, scale, count in [(88, 1, 21), (89, 1, 21), (92, 10, 19)]:
        rows = re.findall(r'^\s*\d{4}\*?\s+\$([\d.]+)', pp[page-1], re.M)
        peaks.append(check(rows, scale, page, count))
    ohio = pp[89].split('Ohio:')[1].split('U.S.:')[0]
    peaks.append(check(re.findall(r'\$([\d,]+)', ohio), 1000, 90, 48))
    for page in [8, 26, 27, 44, 45, 46, 47]:
        for value in re.findall(r'\$([\d,.]+)\s+billion', pp[page-1], re.I):
            require(float(value.replace(',', '')) < 40, f'review GDP/value-added prose on PDF {page}')
    return max(peaks)


def build(root):
    documents, figures = {}, {}
    def document(pattern):
        hits = sorted(root.glob(pattern))
        require(len(hits) == 1, f'expected one document for {pattern}, found {len(hits)}')
        path = hits[0]
        documents[path.name] = hashlib.md5(path.read_bytes()).hexdigest()
        return path

    def figure(key, value, measure, unit, year, codes, path, pdf, printed):
        figures[key] = dict(value=value, measure=measure, unit=unit, year=year, industries=codes,
                            document=path.name, pdf_page=pdf, printed_page=printed)

    path = document('02*/*2019-06.pdf')
    pp = pages(path)
    match(pp[0], 'June 2019')
    peak = scan_state(pp)
    # A change to prose, an illustration or a new table also requires fresh review.
    require(documents[path.name] == '6991bcf118899dc4d135044528286ed3', 'June 2019 edition changed; review all pages')
    for key, page, pattern, measure, unit, year, codes, divisor in [
        ('jobs', 82, r'996 (72,581)', 'employees', 'people', 2016, THREE, 1),
        ('sites', 82, r'(996) 72,581', 'establishments', 'workplaces', 2016, THREE, 1),
        ('products', 88, r'2017\* \$(6\.03) \$645.82', 'GDP', BILLIONS, 2017, ['326'], 1),
        ('three', 27, r'\$(10\.29) billion of value was added during 2012', 'manufacturing value added', BILLIONS, 2012, THREE, 1),
        ('proxy', 90, r'Ohio: 3252\+326: Three-Group Sum .*?\$(11,911) \$9,980', 'manufacturing value added', BILLIONS, 2016, ['326', '3252'], 1000),
    ]:
        value = Decimal(match(pp[page-1], pattern)[1].replace(',', '')) / divisor
        figure(key, int(value) if value == int(value) else float(value), measure, unit, year, codes, path, page, page-7)
    # Table A3 gives the Ohio industries behind the rounded 2012 total.
    table = pp[79].partition('2012 Data:')[2]
    parts = re.findall(r'^\s*(326|325211|325212|325991)\s+[^\n$]*\$([\d,]+)', table, re.M)
    require(sorted(code for code, _ in parts) == ['325211', '325212', '325991', '326'],
            'PDF 80: expected four distinct Ohio industries in Table A3')
    require(sum(int(v.replace(',', '')) for _, v in parts) == round(figures['three']['value'] * 1000),
            'PDF 80: industry rows differ from 2012 manufacturing value added')
    print(f'PDF 80: {len(parts)}/4 component rows sum to the 2012 total')
    figures['three']['scope'] = 'Products, resins, synthetic rubber and custom compounding'
    match(pp[30], r'72,581')
    match(pp[30], r'996')
    editions = []
    for date, claim, ref in [('2022-03', 12, 59), ('2022-04', 12, 59), ('2023-04', 13, 58)]:
        path = document(f'01*/{date}*.pdf')
        pp = pages(path)
        check_reference(pp[claim-1])
        match(pp[ref-1], r'23\. Ohio .*?June 2019')
        for key, offset, pattern, value, measure, unit, year, codes in [
            ('claim', 0, r'\$40\+ billion to the Ohio GDP', 40, 'claimed GDP floor', 'billion dollars (price basis unstated)', None, []),
            ('chemicals', 2, r'\$429 billion', 429, 'US market revenue', 'billion dollars (price basis unstated)', 2020, ['selected 325']),
            ('plastics', 3, r'\$249 billion', 249, 'US market revenue', 'billion dollars (price basis unstated)', 2020, ['326']),
            ('share', 4, r'6\.25%', 6.25, 'estimated Ohio market share', 'percent', 2020, ['selected 325', '326']),
            ('revenue', 4, r'annual revenue of \$42\.3 billion', 42.3, 'Ohio revenue estimate', 'billion dollars (price basis unstated)', 2020, ['selected 325', '326']),
        ]:
            page = claim + offset
            if date == '2023-04' and key == 'plastics':
                page = 15
            match(pp[page-1], pattern)
            if date == '2022-03':
                figure(key, value, measure, unit, year, codes, path, page, page)
        editions.append(dict(document=path.name, edition=date, claim_page=claim, reference_page=ref, footnote=23))
    notes = document('14*/raw/SAGDP2_ohio_notes.txt')
    match(notes.read_text(), r'SAGDP2 .*?Last updated: April 9, 2026')
    path = document('14*/tidy/SAGDP2_ohio.csv')
    series = {}
    with path.open() as f:
        for row in csv.DictReader(f):
            if row['line_code'] not in ('32','33'):
                continue
            require(row['geo_fips']=='39000' and row['unit']=='Millions of current dollars' and row['table']=='SAGDP2', 'unexpected SAGDP2 basis')
            year = row['year']
            code = {'32':'325','33':'326'}[row['line_code']]
            values = series.setdefault(year, {})
            require(code not in values, f'duplicate {year} {code}')
            values[code] = None if row['suppressed']=='TRUE' else float(row['value_clean'])
    require(sorted(series) == list(map(str, range(1997,2026))), 'missing BEA years')
    for year, values in series.items():
        require(set(values)=={'325','326'}, f'incomplete {year}')
        values['sum'] = None if None in values.values() else round(sum(values.values()), 1)
    print(f'SAGDP2: {len(series)*2}/58 Ohio cells')
    return dict(meta=dict(status='PUBLISHED', as_of='2026-12-03'), figures=figures,
                report_edition='2019-06', jobs_prose=dict(printed_page=24, pdf_page=31), quoted_job_floor=72000,
                editions=editions, documents=documents, max_ohio_billions=peak,
                revenue_calculation=(figures['chemicals']['value']+figures['plastics']['value'])*figures['share']['value']/100,
                bea=dict(document=path.name, release='2026-04-09', measure='GDP', unit='million current dollars', years=series))


def bind_figures(html, data):
    """Fill the story's static number spans for readers with or without scripting."""
    f = data['figures']
    values = {key: format(row['value'], ',') for key, row in f.items()}
    values.update({key + '-year': str(row['year']) for key, row in f.items() if row['year']})
    for key in ('claim', 'products', 'three', 'proxy', 'chemicals', 'plastics', 'revenue'):
        values[key] = '$' + values[key]
    values['claim-plus'] = values['claim'] + '+'
    values['share'] += '%'
    march = data['editions'][0]
    checked = date.fromisoformat(data['meta']['as_of'])
    values.update({
        'report-edition': date.fromisoformat(data['report_edition']+'-01').strftime('%B %Y'),
        'first-edition': date.fromisoformat(march['edition']+'-01').strftime('%B %Y'),
        'claim-publication': march['edition'][:4],
        'check-date': f"{checked.day} {checked:%B %Y}",
        'quoted-jobs': format(data['quoted_job_floor'], ','),
        'reference': str(march['footnote']),
        'three-scope': f['three']['scope'].lower(),
        'range': f"${round(f['three']['value'])}–{round(f['proxy']['value'])}",
        'calculation': '$' + str(data['revenue_calculation']),
    })
    span = re.compile(r'<span data-figure="([a-z-]+)">[^<>]*</span>')
    def render(m):
        key = m[1]
        return f'<span data-figure="{key}">{values[key]}</span>'
    # The shared renderer owns its marked regions, including dates in the byline.
    authored = re.sub(r'<!-- pv:static .*?<!-- /pv:static -->', '', html, flags=re.S)
    # A dated correction note is hand-written history: its date is not a figure.
    authored = re.sub(r'<div id="footcorr"[^>]*>.*?</div>', '', authored, count=1, flags=re.S)
    unbound = re.sub(r'<[^>]*>', '', span.sub('', authored))
    require(not re.search(r'\d', unbound), 'number outside a data-figure span')
    return span.sub(render, html)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--corpus-dir', required=True, type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = build(args.corpus_dir)
    page = OUT.parents[1] / 'index.html'
    rendered = bind_figures(page.read_text(), data)
    if args.check:
        require(rendered == page.read_text(), 'printed figures differ from corpus')
        require(data == json.loads(OUT.read_text()), 'committed data differ from corpus')
    else:
        page.write_text(rendered)
        OUT.write_text(json.dumps(data, indent=2)+'\n')
