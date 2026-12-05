"""Rebuild the figures on the unanswered questions page.

WHAT IT ADDS
  Counts of historical certification decisions and annual research award rows under two screens.

WHAT ONE ROW IS
  One disclosure decision or one award record. Neither identifies a graduate's employment or an award conversion.

TRAPS
  The old form covers national decisions. Award rows span all phases. Both screens depend on words in the record.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess

PAGE = Path(__file__).resolve().parents[2] / 'unanswered'
QUESTIONS = [
    "How far do polymer workers travel to jobs in Summit County?",
    "Which large plastics and rubber plants lack a nearby technician classroom?",
    "Did the local plants that cut jobs also increase capital spending?",
    "How often does a local polymer research grant lead to a locally owned patent?",
    "Are local polymer plants opening faster than they close?",
    "Do jobs turn over at a different rate in local polymer plants than in other factories?",
    "How many people do polymer work outside the core manufacturing industries?",
    "How many polymer technician openings are there per graduate compared with other trades?",
    "Do workers at local polymer employers earn more TechCred credentials than local colleges award polymer technician qualifications?",
    "Is the share of jobs held by older workers higher in polymer manufacturing across the cluster’s 18 counties than elsewhere in Ohio or in other local factories?",
    "Does the decline in polymer patent filings persist when each year has the same time to become public?",
    "Do trucks carry a larger share of the value and weight of plastics and rubber leaving the Cleveland–Akron–Canton zone than entering it?",
    "Do employer-sponsored graduates of local polymer programs work in the cluster’s 18 counties?",
    "How many plastics and rubber plants open in Ohio?",
    "How often do early Ohio polymer research awards reach the next phase compared with awards nationwide?",
    "How many polymer and metalworking jobs does the bureau withhold in the 18 counties?"
]
REASONS = [
    "The source does not hold the field or the place",
    "Two sources cannot be joined to answer it",
    "The records do not separately identify polymer work, openings or employers",
    "The records lack the fields and the link the question needs",
    "The two sources count different things",
    "The source prints no error for the figure",
    "Withheld data leave the direction of the gap open",
    "Measured, and the result met neither test set in advance",
    "The test is unfinished"
]
BANNED = re.compile(r'\b(no difference|no effect|no evidence of|not significant|too small|too uncertain to call)\b', re.I)


WITHHELD_ENTRY = {
    'id': 'U16',
    'anchor': 'withheld-cells',
    'month': 'December 2026',
    'lookup': True,
    'reason': 'Withheld data leave the direction of the gap open',
    'sources': {'qcew': 'Quarterly Census of Employment and Wages'},
    'checked': (
        'In 2025, the Bureau of Labor Statistics withheld a larger share of polymer cells than of '
        'comparable metalworking cells in the 18 counties. It flagged 18 of 54 polymer cells and '
        'four of 54 metalworking cells. Seven polymer cells had no row. All 54 metalworking cells '
        'had rows. In 2024, it flagged 19 of 54 polymer cells and four of 54 metalworking cells. '
        'Seven polymer cells had no row that year, and all 54 metalworking cells had rows. The '
        'published annual average establishment counts for the withheld polymer rows ranged from '
        'zero to six in 2025.'
    ),
    'limits': (
        'A cell pairs one county with one industry code for one year. We used private-sector rows '
        'for polymer codes 3252, 3255 and 326 and metalworking codes 3327, 3335 and 332. Code 332 '
        'includes 3327. Each code counts as its own cell. An N flag marks a withheld row. A missing '
        'row has no flag to read. The bureau publishes annual averages of quarterly establishment '
        'counts on flagged rows. It withholds jobs and wages when necessary to protect employers’ '
        'identities. These cell counts leave the number of withheld jobs open.'
    ),
    'reopen': 'Public employment figures covering the same county and industry cells in both years.',
    'claims': ['withheld-cell-counts'],
}
WITHHELD_COUNTS = {
    '2024': {
        'polymer': {'expected': 54, 'released': 28, 'flagged': 19, 'absent': 7,
            "establishments": {'1': 9, '2': 5, '3': 3, '6': 1, '8': 1}},
        'metalworking': {'expected': 54, 'released': 50, 'flagged': 4, 'absent': 0,
            "establishments": {'1': 1, '2': 3}},
    },
    '2025': {
        'polymer': {'expected': 54, 'released': 29, 'flagged': 18, 'absent': 7,
            "establishments": {'0': 1, '1': 7, '2': 5, '3': 3, '4': 1, '6': 1}},
        'metalworking': {'expected': 54, 'released': 50, 'flagged': 4, 'absent': 0,
            "establishments": {'1': 1, '2': 3}},
    },
}


def pinned(path, digest):
    with path.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != digest:
            raise ValueError(f'Changed release: {path.name}')
    return path


def rebuild(raw):
    book = pinned(raw / 'dol-oflc/2026-12-02-er/PERM_Disclosure_Data_FY2024_Q4.xlsx',
                  '57fd1d69396113d04f1a02bb05baa3c0c1f2a393e3ad6bb9b69fa2b55291bee2')
    path = str(book).replace("'", "''")
    query = rf"""WITH majors AS (
      SELECT trim(regexp_replace(lower(FOREIGN_WORKER_INFO_MAJOR), '[^a-z0-9]+', ' ', 'g')) major,
             trim(regexp_replace(lower(FOREIGN_WORKER_EDUCATION), '[^a-z0-9]+', ' ', 'g'))
               IN ('associate s','bachelor s','master s','doctorate') degree
      FROM read_xlsx('{path}', all_varchar=true)
    ), screens AS (
      SELECT *, regexp_matches(major, '(polymers?( and plastics)?|plastics( and polymers?)?) (science and )?engineering|polymer chemistry|plastics and polymer engineering technology') narrow,
             regexp_matches(major, '\b(polymer[a-z]*|macromolecular sciences?|plastics?|rubber|elastomers?)\b') extra
      FROM majors
    ) SELECT count(*) total, countif(degree AND narrow)::INTEGER n, countif(degree AND (narrow OR extra))::INTEGER w FROM screens"""
    row = json.loads(subprocess.check_output(['duckdb','-init','/dev/null','-json','-c',query]))[0]
    # Independent row counts from the workbook's used range and a second CSV parser.
    if row['total'] != 92258:
        raise ValueError('Incomplete workbook')
    awards = pinned(raw / 'sbir/2026-12-02-er/award_data.csv',
                    '81e1662648f81e83b9571c91ee7c5baadcc92a96097de1fafcee7969ef46ea1d')
    narrow = re.compile(r'\b(polymer(s|ic|ization)?|copolymers?|thermoplastics?|thermosets?|elastomer(s|ic)?|polyethylene|polypropylene|polyurethane|polystyrene|epox(y|ies))\b', re.I)
    extra = re.compile(r'\b(composites?|resins?|rubber|plastics?|hydrogels?|silicones?|membranes?|adhesives?|coatings?)\b', re.I)
    n = w = total = 0
    csv.field_size_limit(10000000)
    with awards.open(encoding='utf-8-sig', newline='') as stream:
        for award in csv.DictReader(stream):
            total += 1
            if (award['Program'] not in ('SBIR','STTR') or award['State'].strip().upper() not in ('OH','OHIO')
                    or not '2020' <= award['Award Year'] <= '2023'):
                continue
            words = award['Award Title'] + ' ' + award['Abstract']
            hit = bool(narrow.search(words))
            n += hit
            w += hit or bool(extra.search(words))
    if total != 207731:
        raise ValueError('Incomplete award file')
    return {'old-form-narrow':row['n'], 'old-form-wide':row['w'], 'award-narrow':n / 4, 'award-wide':w / 4}


def validate(questions, claims, values):
    expected = {f'U{i:02}': q for i, q in enumerate(QUESTIONS, 1)}
    if len(questions) != len(expected) or {q['id']: q['question'] for q in questions} != expected:
        raise ValueError('Public questions changed')
    registry = json.loads((PAGE.parent / '_data/SOURCES.json').read_text())
    linked = {key for row in questions for key in row['sources']}
    if linked != set(registry['by_artifact']['unanswered']) or linked - registry['sources'].keys():
        raise ValueError('Linked sources differ from the public register')
    guards = {c['id']: c for c in claims}
    for q in questions:
        if not all(q[k] for k in ('sources','checked','reopen','month')) or type(q['lookup']) != bool:
            raise ValueError('Incomplete entry')
        if not isinstance(q['sources'], dict) or not all(q['sources'].values()):
            raise ValueError('Missing source labels')
        prose = ' '.join([v for v in q.values() if isinstance(v, str)] + list(q['sources'].values()))
        if q['reason'] not in REASONS or BANNED.search(prose) or re.search(r'(?<!\w)[0-9](?!\w)', prose.replace('Table 2', 'Table two')):
            raise ValueError('Invalid entry wording')
        keys = {'U13':['old-form-narrow','old-form-wide'], 'U15':['award-narrow','award-wide']}.get(q['id'], [])
        if [f['claim'] for f in q.get('figures', [])] != keys:
            raise ValueError('Figure attached to the wrong claim')
        if q['id'] == 'U16':
            if any(q.get(k) != v for k, v in WITHHELD_ENTRY.items()):
                raise ValueError('Withheld-cell entry differs from the approved copy')
            if q.get('counts') != WITHHELD_COUNTS:
                raise ValueError('Withheld-cell counts differ from the approved recount')
            claim = guards.get('withheld-cell-counts', {})
            credit = q['sources']['qcew'] + ' (qcew), private annual PIC-18 cells, 2024–2025'
            if (claim.get('text') != q['checked'] or claim.get('source') != credit
                    or json.dumps(q['counts'], separators=(',', ':')) not in claim.get('assert', '')):
                raise ValueError('Withheld-cell claim differs from its source or counts')
        elif q.get('anchor') == WITHHELD_ENTRY['anchor']:
            raise ValueError('Withheld-cell anchor is reused')
        for f in q.get('figures', []):
            key = f['claim']
            if f['value'] < 10 or f['value'] != values[key] or json.dumps(f, separators=(',', ':'), ensure_ascii=False) not in guards[key]['assert']:
                raise ValueError(f'Figure differs from its source or guard: {key}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', required=True)
    parser.add_argument('--raw-dir', type=Path, required=True)
    values = rebuild(parser.parse_args().raw_dir)
    validate(json.loads((PAGE/'data/questions.json').read_text())['questions'],
             json.loads((PAGE/'claims.json').read_text())['claims'], values)
    for key, value in values.items():
        rows = '92,258 / 92,258' if key.startswith('old-form') else '207,731 / 207,731'
        print(f'{key}: {value:g}, rows parsed / independent count: {rows}')
