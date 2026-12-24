# The Other Federal Money

**How large are the seven Tech Hub grants beside federal orders?** Prime contracts
under chemical, plastics and rubber manufacturing codes average **$41.7 million a year in
2025 dollars** across FY2019–FY2025 in PIC-18. The seven direct grants total
$51.3 million at those prices, about **1.2 average years**. Finished years range from $21.0 million to $60.3 million.
The average alone says little about next year’s orders.

Both the industry-year series and the company register were downloaded on 24 December 2026.

## Move to PIC-18, 24 December 2026

The page covers eighteen counties instead of twelve. The last twelve-county file is kept in
`_data/reference/federal-pic12.json`, which Cluster health, Scorecard, Accountability, Sources and
the front page's county check still read. Figures in the dated notes below are for the twelve counties.

The twelve-county download was repeated first. Of 200 industry totals in finished years, five had
been revised since 8 September, none by more than $3,000, and the average fell by about $370. The other changes are fiscal 2026 orders reported since. In the register, every contract
of $500,000 or more matched the 31 August snapshot to the dollar; the count grew by 178 smaller contracts.

**Fiscal 2026 is still left out of the average.** The fiscal year ended on 30 September 2026, but on
24 December 2026 a separate all-Ohio query of prime contracts by action date returned nothing from the
Defense Department after 25 September: $0 for 26 to 30 September, against $271.3 million for those days in
2024 and $261.5 million in 2025, while other agencies showed $117.8 million. Defense is 92% of this page's register. Add the year once
those last days appear.

**Newer assistance codes.** USAspending now files some assistance under codes F001 to F010. The
all-type county context left them out until this pull. `fetch_fed_contracts.py` groups them as the
[award type list](https://api.usaspending.gov/api/v2/references/award_types/) does. No figure on
the page uses that context.

**Inflation index.** BLS refused the index request on 24 December because its daily limit was used
up, so the build reused the index read on 8 September (`--cpi-from`). It changes no closed year unless
BLS has revised one.

## Short shape, 13 December 2026

The page now answers one question for one reader, a board member weighing the Tech Hub grants:
how big are the grants beside these contracts? The table of all recipients, the 73 contracts of
$500,000 or more, the National Science Foundation awards and the figures the longer page printed
in its folds are now CSV downloads on the page, built in `app.js` from the files below, each
opening with lines that state its basis. The on-page tables keep the fiscal years, all 37
industries, the five largest recipients and the seven grants. No figure was withdrawn.

## Sources and units

- `data/federal.json`: one signed transaction-obligation total per fiscal year and
  industry code. The primary NAICS rows and contracting comparator both use prime
  contract award types A–D, reported place of performance in PIC-18, FY2019–FY2026.
  The seven-year average omits partial FY2026. Including it moves all other rubber
  products ahead of tires. Together they account for 58% through partial FY2026.
- `data/awards.json`: a prime award's **whole-life obligation**, including obligations
  outside the FY2019–FY2026 activity window. It holds $333.6M, 6,893 contracts and 204 companies.
  They are never added to the annual series.
- `data/techhub.json`: seven EDA implementation awards reaggregated from
  `funding-map/data/funding.json`, totaling $51,001,413; $7.2M partner match is excluded.
  Its 2025-dollar total uses the CPI-U in `data/federal.json`.
- `claims.json`: runnable guards for the quantities the article prints.
- `app.js` draws bars for the seven finished years, the five largest industries,
  the five largest recipients and all seven grant leads. The tables include all 37
  industries and the five largest recipients; all 204 recipients and the 73 contracts of
  $500,000 or more are CSV downloads.
  Industry and recipient rankings use different periods and prices.

An obligation is a commitment, not an outlay. The transaction series keeps negative
de-obligations, which reduce the sum. Zero amounts and an absent category row are distinct.
Place of performance is a reported field, not a direct observation of local economic activity.
The 325*/326* scope includes chemistry beyond the narrower cluster measurement register.

## Inflation adjustment

The fiscal-year charts use the `real` column. Nominal dollars remain in the tables for
source reconciliation. BLS CPI-U, all items, U.S. city average, not seasonally adjusted
(CUUR0000SA0), supplies the monthly observations. The producer computes each calendar-year
mean from those observations.

The **2025 index is 321.943, based on eleven published months**. BLS marks October 2025
unavailable because of the lapse in appropriations. The held CPI file had incorrectly
labelled this as twelve months, and the former federal derivation separately hardcoded
322.132. The article now discloses the missing month. Calendar-year CPI approximates
prices over federal fiscal years, which begin the preceding October. FY2026 is carried
at the 2025 index rather than extrapolated; it is partial and excluded from the headline
average.

## Correction, 12 December 2026

The opening comparison mixed the $51,001,413 face value of seven direct grants with
contract commitments in 2025 dollars. For the chart, table and ratios, adjust the
$9,721,802 under 2024 award IDs with the 2025 to 2024 price ratio. Leave the other
five awards at their original values. This gives $51,257,220 in 2025 dollars.
The earlier $8.9 million gap in fiscal 2019 should be **$8.6 million** at those prices.
The awards and the contract obligations share one measure, dollars committed.
They fund different activities.

Sum `naics[].real` by fiscal year from 2019 through 2025. The $289,475,308 total
gives a $41,353,615 annual mean. The grants equal 1.24 years, about 1.2.
Two years exceeded them. Repeating the calculation in original dollars with
`naics[].amount` and `techhub.json`’s `award` gives 1.40 years and no year above them.

Fiscal 2019 totaled $59,892,432 in 2025 dollars. Subtract $51,257,220 for a difference
of $8,635,212. Of the annual total, $21,692,819 went under code 326122, leaving
$38,199,613 without it. The register lists an HDT air conditioner contract under
that pipe code. Its $35,136,100 covers 2014 through 2020 in original dollars.
The industry totals cannot isolate that contract’s share in fiscal 2019.

## Acquisition and rebuild

Raw acquisition writes into an explicitly chosen private directory and refuses to replace
an existing compiled pull. Each request/response receipt records the filter, page, timestamp,
response hash and terminal pagination. Category rows are filtered only after the last page.
Malformed responses, missing amounts, duplicate category codes, invalid next-page pointers
and request failures stop the build.

The private compiled inputs retain each page's response text with its SHA256 and request
receipt. The producer replays those bytes, verifies every page and filter, and reproduces
the category rows and award-type totals before inflation adjustment. Only pagination
summaries enter the public data file. The acquisition's 0.01% residual threshold and the
producer's 10-to-100 comparator band are coarse review triggers; they do not establish
reconciliation or validate the displayed figure. The residual is disclosed separately,
and the article claim checks the printed one-in-31 contracting comparison.

From the repository root, with a fresh directory selected:

```powershell
$raw = "<fresh-private-directory>"
$env:FEDERAL_RAW_DIR = $raw
python _data/build/fetch_rest.py usaspending
python _data/build/fetch_fed_contracts.py --output-dir $raw
python _data/build/fetch_federal_cpi.py --output-dir $raw
python _data/build/fetch_federal_research.py --output-dir $raw
python _data/build/derive_federal.py --raw-dir $raw   # add --cpi-from FILE to reuse a shipped index
python federal-money/derive_techhub.py
python -m unittest discover -s _data/build -p test_federal_categories.py -v
python -B _data/build/verify_claims.py federal-money
python -B _data/build/verify_series.py federal-money
```

`derive_rest.py` calls the same federal producer for full-site builds. The dedicated
producer avoids rebuilding unrelated articles. The registry, `_data/SOURCES.json`,
records the endpoints and filters.

The award-register producer remains `fetch_fed_awards.py` → `derive_fed_awards.py`.
Both read `_data/build/fed_awards.json`, which is not committed. The separate annual acquisition cannot check that register. A new award pull is a new source
vintage and must be reviewed before replacing those company amounts.

## Correction: 8 September 2026

The old category fetch stopped at its first 100 results, then filtered for chemistry
and polymers. Completing every year expands the retained series from 39 industry-year
rows across eight industries to 224 rows across 37 industries. FY2023's complete total
is $19,379,051.30 nominal, including $1,175,828.84 of tire manufacturing. The former
claim that no tire obligation appeared was false.

The revised series totals $278.6M nominal and $313.6M in 2025 dollars, up from $248.8M
and $279.3M. Completing pagination, correcting CPI, and incorporating current ledger
revisions raises the finished-year mean from $36.6M to $41.4M and changes the award ratio
from 1.4 to 1.2 years. FY2019 and FY2021 both exceed the award. The two leading rubber
codes now account for 58%, previously 65%.

Tire obligations decline from $20.2M to $1.2M in 2025 dollars between FY2022 and FY2023,
accounting for about 71% of the $26.5M regional decline. Excluding all-other rubber
reduces the finished-year mean to $29.8M (1.7 award-years); excluding tires too gives
$18.1M (2.8 years). These are sensitivity checks, not alternate definitions of the headline.

## What changed in fiscal 2025

In 2025 dollars, prime contract commitments rose from $25.0M in fiscal 2024
to $41.2M in fiscal 2025. The gain for tires alone was $18.3M, more than the
$16.2M increase across both industry groups. Excluding tires, commitments
fell from $12.2M to $10.2M. Compute the differences before rounding.

The separate whole-contract register attributes about 99% of tire dollars to
Goodyear. Its largest contract names a Foreign Military Sales case for Israel.
The place of performance field records where the contractor reported the work.
The register cannot attribute the fiscal 2025 increase to a company or buyer.
See `fed-2025-tire-swing`, `fed-2025-ex-tire-falls` and `fed-tire-code-one-company`.

## Correction: 4 October 2026

The page labelled its 325*/326* totals "polymer" (the H1, both chart descriptions and both
table captions). That scope is all chemical manufacturing plus plastics and rubber, wider
than the cluster register (3252 + 3255 + 326), so every surface now reads "chemical,
plastics and rubber manufacturing". The fiscal-year chart's dashed reference line moved
from the eight-year mean that includes partial FY2026 ($39.2M) to the seven finished-year
mean the headline uses ($41.4M); the eight-year figure stays as a named secondary basis in
the figure note and the table. No figure, filter or code changed. Guarded by
`fed-scope-label` and `fed-reference-line-basis` in `claims.json`.

## Comparator and current limits

The contracting denominator is $9.9B in 2025 dollars; chemical, plastics and rubber
manufacturing work is about one dollar in every 31. Both sides use the same award types and fiscal-year window.

The separately acquired all-type county context is $271.6B in 2025 dollars. It includes
grants, loans, direct payments and other assistance as well as contracts. Its six separately
queried award groups add up to the $245.2B nominal unfiltered total with nothing left over.
Direct payments and other assistance are about 86% of that nominal total. The historical September 1 correction retains its original $235.5B
vintage; it is not the refreshed current total.

The prime-contract award-type filter excludes research grants. The National Science Foundation named Ohio State University on award 2330145 for TARDISS. Its address outside the eighteen counties cannot locate the research. The records cannot allocate company shares of a particular
fiscal year's total or establish who would win a future procurement.

TARDISS is excluded by the prime-contract award-type filter. The former article text
incorrectly implied that natural rubber falls outside NAICS 325/326. The
[2022 Census NAICS manual, industry group 3262](https://www.census.gov/naics/reference_files_tools/2022_NAICS_Manual.pdf#page=210)
includes products made from natural, synthetic, or reclaimed rubber. This source-scope
explanation was corrected on 8 September 2026; no numerical series changed.

Also corrected on 8 September 2026: the metadata formerly asserted that a university
files under 61xxxx or 5417xx. That universal coding claim was unsupported.
[FAR 19.102(b)](https://www.acquisition.gov/far/19.102) assigns contract NAICS by the
principal purpose of the supplies or services acquired. A recipient's identity does
not determine the contract code, and its address does not establish manufacturing
activity in PIC-18. The producer and rebuilt metadata now state these limits.

## Key figure

“What do federal contracts bring in?” asks about the $41.7 million annual average
in 2025 dollars for fiscal 2019–2025. The $51.0 million figure belongs to the
one-time grant as awarded. The first chart uses separate labels for each and
the text version preserves both.

## Preview and release checks

```powershell
python -m http.server 8899
# http://localhost:8899/federal-money/
node tools/bundle.mjs federal-money
node tools/verify.mjs federal-money
node tools/collide.mjs federal-money
```

Read the page at desktop and 375px, including keyboard-accessible marks and tables.
A passing arithmetic guard cannot establish correct source acquisition; the pagination
regression deliberately places a tire category after page one, where the old extractor
loses it, and tests invalid pagination and the missing CPI month.
