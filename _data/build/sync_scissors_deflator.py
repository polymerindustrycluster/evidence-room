"""Ship the monthly CPI-U table cost-scissors divides each month's prices by, without
rebuilding the frozen nominal price series.

  --write --raw DIR   read the bureau's saved responses in DIR (SHA256SUMS, PROVENANCE.tsv
                      and the JSON files they name), check every hash, write the table
  --check             rebuild the deflator block and meta notes from the shipped table alone
                      and fail if the file differs; with --raw DIR, also compare the table
                      with the responses

Sends no request. Each month divides by CPI-U for that same month; a month the bureau did
not publish (October 2025) has no factor, and nothing fills it."""
import argparse
import copy
import csv
import datetime
import hashlib
import io
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SERIES = 'CUUR0000SA0'
BASE = '2019-01'


def read_raw(raw):
    """(values, unavailable, files) from a folder of saved BLS responses, hashes checked."""
    raw = Path(raw)
    sums = {}
    for line in (raw / 'SHA256SUMS').read_text(encoding='utf-8').splitlines():
        if line.strip():
            digest, name = line.split(None, 1)
            sums[name.lstrip('*')] = digest
    for name, digest in sums.items():
        if hashlib.sha256((raw / name).read_bytes()).hexdigest() != digest:
            raise ValueError(f'{name}: sha256 does not match SHA256SUMS')
    if 'PROVENANCE.tsv' not in sums:
        raise ValueError('SHA256SUMS does not cover PROVENANCE.tsv')
    rows = list(csv.DictReader(io.StringIO((raw / 'PROVENANCE.tsv').read_text(encoding='utf-8')),
                               delimiter='\t'))
    values, unavailable, files = {}, {}, []
    for row in rows:
        name = re.search(r"-o (\S+)", row['command']).group(1)
        request = json.loads(re.search(r"--data '([^']+)'", row['command']).group(1))
        if name not in sums or request.get('seriesid') != [SERIES]:
            raise ValueError(f'{name}: not hashed, or not a request for {SERIES} alone')
        doc = json.loads((raw / name).read_text(encoding='utf-8'))
        series = doc.get('Results', {}).get('series', [])
        if doc.get('status') != 'REQUEST_SUCCEEDED' or len(series) != 1 or series[0]['seriesID'] != SERIES:
            raise ValueError(f'{name}: not one successful {SERIES} response')
        for x in series[0]['data']:
            if not re.fullmatch(r'M(0[1-9]|1[0-2])', x['period']):
                continue                                     # M13 is an annual row, not a month
            month = f"{x['year']}-{x['period'][1:]}"
            if month in values or month in unavailable:
                raise ValueError(f'{month} appears twice in the responses')
            if x['value'] == '-':
                unavailable[month] = '; '.join(f['text'] for f in x['footnotes'] if f.get('text'))
            else:
                values[month] = float(x['value'])
        files.append({'file': name, 'sha256': sums[name], 'url': row['url'], 'request': request,
                      'fetched': row['fetch_time_utc']})
    if {n for n in sums if n.endswith('.json')} != {f['file'] for f in files}:
        raise ValueError('SHA256SUMS and PROVENANCE.tsv name different response files')
    return values, unavailable, files


def shipped(scissors):
    """(values, unavailable, files) as the data file carries them."""
    d = scissors['deflator']
    if d.get('base') != BASE or 'files' not in d:
        raise ValueError('the shipped deflator is not the monthly same-month table')
    return d['values'], d['unavailable'], d['files']


def months(first, last):
    y, m = map(int, first.split('-'))
    out = []
    while f'{y}-{m:02}' <= last:
        out.append(f'{y}-{m:02}')
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def long(month):
    return datetime.date.fromisoformat(month + '-01').strftime('%B %Y')


def synchronized(scissors, values, unavailable, files):
    """The scissors file with its deflator block and meta notes rebuilt from a monthly table."""
    last = max(s['now']['date'][:7] for s in scissors['series'])
    need = months(BASE, last)
    table = {m: values[m] for m in need if m in values}
    gone = {m: unavailable[m] for m in need if m in unavailable}
    if set(table) & set(gone):
        raise ValueError(f'{sorted(set(table) & set(gone))} carry both a value and an unavailability note')
    missing = [m for m in need if m not in table and m not in gone]
    if missing or BASE not in table:
        raise ValueError(f'no CPI-U value or unavailability note for {missing or [BASE]}')
    for m, v in table.items():
        if type(v) not in (int, float) or not math.isfinite(v) or v <= 0:
            raise ValueError(f'{m}: CPI-U value {v!r} is not a positive number')
    factor = lambda m: table[m] / table[BASE]
    product = next(s for s in scissors['series'] if s['label'] == 'PPI: plastics and rubber products manufacturing')
    resin = next(s for s in scissors['series'] if s['label'] == 'PPI: plastics material and resin manufacturing')
    now = product['now']['date'][:7]
    if resin['now']['date'][:7] != now:
        raise ValueError('the two makers’ indexes end in different months')
    holes = ', '.join(long(m) for m in gone)
    caution = (f'{holes} has no published CPI-U value, so that month has no real figure; '
               'nothing fills it.' if len(gone) == 1 else
               f'{holes} have no published CPI-U value, so those months have no real figure; '
               'nothing fills them.' if gone else '')
    result = copy.deepcopy(scissors)
    result['deflator'] = {
        'index': 'CPI-U, all items, U.S. city average, not seasonally adjusted, same month',
        'source': 'BLS public API responses named under files, read without a new request',
        'base': BASE,
        'purpose': scissors['deflator']['purpose'],
        'caution': caution, 'values': table, 'unavailable': gone, 'files': copy.deepcopy(files)}
    # The masthead shows the newest retrieval the file carries (masthead.newest_date).
    result['meta']['as_of'] = max([scissors['meta']['fetched'][:10]] + [f['fetched'][:10] for f in files])
    result['meta']['nominal'] = (
        'Every price on the line, ladder and gap charts is nominal, indexed to January 2019 without adjustment for '
        'general inflation. The after-inflation section divides each month’s price index by CPI-U for the '
        f'same month, both on January 2019 = 100: consumer prices rose {100 * (factor(now) - 1):.1f}% from '
        f'{long(BASE)} to {long(now)}. After inflation, finished products are up about '
        f'{product["now"]["index"] / factor(now) - 100:.0f}% rather than {product["now"]["index"] - 100:.0f}%, '
        f'and resin reads {resin["now"]["index"] / factor(now):.0f} against {resin["now"]["index"]:.0f} in cash. '
        + caution + ' The claims recompute the real peak month and the share of each rise given back. '
        'Those three charts stay nominal because their retracement and gap measures are defined on the '
        'nominal series. The monthly table and the hashes of the responses it came from ship under deflator.')
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', action='store_true')
    mode.add_argument('--write', action='store_true')
    parser.add_argument('--raw', help='folder of saved BLS responses with SHA256SUMS and PROVENANCE.tsv')
    args = parser.parse_args()
    if args.write and not args.raw:
        parser.error('--write needs --raw DIR')
    target = ROOT / 'cost-scissors/data/scissors.json'
    current = json.loads(target.read_text(encoding='utf-8'))
    if args.check:
        expected = synchronized(current, *shipped(current))
        if current != expected:
            raise SystemExit('FAIL: cost-scissors deflator notes disagree with its shipped monthly table; run --write')
        if args.raw:
            values, unavailable, files = read_raw(args.raw)
            if synchronized(current, values, unavailable, files) != current:
                raise SystemExit('FAIL: the shipped CPI-U table differs from the saved responses; run --write')
        print('PASS: cost-scissors CPI-U table is month-matched and its notes match it'
              + (', and it equals the saved responses' if args.raw else ''))
    else:
        expected = synchronized(current, *read_raw(args.raw))
        target.write_text(json.dumps(expected, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print('Wrote the monthly CPI-U table; nominal series and unrelated metadata preserved')


if __name__ == '__main__':
    main()
