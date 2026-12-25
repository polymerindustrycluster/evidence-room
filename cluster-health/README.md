# Cluster Health

**Was the region's plastics and rubber job loss since 2022 a local slide or part of
a national one?** Written for a Northeast Ohio economic-development director. Three charts:
private NAICS 326 jobs against workplaces, indexed to 2022; the 2022–2025 change against
Ohio, the US, the bordering states and all manufacturing in the same counties; and the change in each
county.

**Short shape, 13 December 2026.** The page no longer draws the five-measure view (the
standing and movement charts, the five tiles, the stat band and the list of what would
change each measure). Its two tables stay on the page, and every other figure it printed is
in the "Five measures (CSV)" download, which `app.js` builds from `data/health.json` and
`data/tide.json`: one row per figure, with the measure, the part of the view, the sentence
that carried it, the basis and the data date. Nothing was withdrawn. The update contract
below still governs `derive_health.py` and the five measures.

Sources: no fetches. The five measures are recomputed from the shipped `data/*.json` of six
pages. The jobs/workplaces story derives held QCEW by-area and by-industry annual files.

## Region: PIC-18 since 24 December 2026

The page covers PIC-18, the eighteen counties PIC adopted on 3 November 2026. The jobs and
workplaces comparison counts the same fifteen counties in every year. BLS withholds NAICS 326
jobs in Columbiana (2022 and 2023), Erie (every year) and Richland (every year but 2023), so
those three are left out of every year; `workplaces.json` lists them in `left_out`.

**The finding weakened.** The fifteen fell 8.3%, Ohio 7.1%. The Census, which publishes
Richland and Columbiana, has Richland rising from 936 to 1,495 jobs between the first three quarters
of 2022 and 2025 and Columbiana falling from 825 to 639. Together that is enough to close the
1.2-point gap (`census_left_out` in `workplaces.json`, from the Churn page's `qwi_bench.json`). Do not write that the region fell faster than Ohio
without naming the fifteen counties. Claim `richland-could-close-the-ohio-gap` holds this.
Huron's gain of 265 is the other sensitive cell: without it the other fourteen fell 9.9%.

**Why the old files did not rebuild.** On the twelve-county inputs every number in
`health.json` already matched; `mirror_fix_patch.py` had added text after each run, and no
script wrote `tide.json`. `derive_health.py` now writes both whole. The fresh pull of
24 December 2026 matched all 132 twelve-county job and workplace pairs. It moved three 2025
cells in states not re-read in September: Indiana jobs 37,826 to 37,829, Kentucky workplaces
312 to 316, and Michigan workplaces 816 to 812.

## Jobs and workplaces, updated 24 December 2026

**Re-read 12 September 2026.** The Bureau of Labor Statistics revised its 2025 annual
averages after first publication. The 2025 rows for Ohio, the United States and the first
twelve counties were re-read from the bureau on 11 September 2026. 80 of 154 cells moved. The five
bordering states were not re-read until 24 December 2026. `CORRECTIONS.md` carries the full entry.

Private NAICS 326, fifteen PIC-18 counties, annual averages: 22,918 jobs and 401
establishments in 2022; 21,016 jobs and 405 establishments in 2025. Jobs fell 8.3%,
establishments rose 1.0%. In all eighteen counties establishments went from 412 to 420.
The complete 2015–2025 series contains 165 disclosed county-year observations.
Over the full decade, both jobs and establishments fell (22,483 / 419 in 2015).
Both also fell in 2024–2025. “Roughly stable workplaces” describes the recent three-year
window, not a continuous rise or the full decade.

2022 is the job peak across all eleven observations; the establishment minimum is 394
in 2021. The recent window starts three consecutive annual job declines. From the
pre-pandemic 2019 baseline to 2025, jobs fell 7.4% and establishments moved from 402 to
405. The page exposes both windows and the full decade, rather than treating 2022 as a
neutral long-run baseline. Establishment growth of 1.0% in 2022–2025 trails Ohio
(8.1%) and the United States (4.3%).

The same industry lost jobs in Ohio (7.1%) and nationally (6.2%) over 2022–2025, while
establishments increased. All five states bordering Ohio are shown as geographic context,
selected before inspecting their changes; stable state geography avoids metro-boundary
changes. Jobs in the fifteen counties fell faster than each of them. This is not a matched-peer or causal
experiment. A separate NAICS 31–33 row shows manufacturing jobs in the same fifteen counties fell 1.7%.

Nine counties lost jobs and six gained. Summit's decline was largest: 4,340 to 3,824,
with establishments rising 74 to 76. This is a county total, not a panel of the same plants.
Establishments are rounded annual averages of quarterly counts, not unique companies.
County establishment gains and losses are shown beside the regional net; they are
changes in county totals, not firm churn. Industry reclassification and multi-unit
employer reporting changes can also affect QCEW counts.
Jobs per establishment does not measure productivity. No automation, labor-shortage,
surviving-plant, or causal national-tide claim follows from these records.

```powershell
python cluster-health/derive_health.py --workplaces-only --source-dir PATH_TO_HELD_BUILD
python cluster-health/derive_health.py --workplaces-only --source-dir PATH_TO_HELD_BUILD --check
python -m unittest discover -s cluster-health -p test_workplaces.py
```

This mode writes only `data/workplaces.json`. Source-specific transformation lives in
`derive_workplaces.py`; it fails on missing, duplicate, withheld or nonpositive required
cells and checks local jobs against `wages/data/wages.json`. Source hashes, county cells, six alternate
windows per comparator, and selection rules ship in the derived file. By-area and
by-industry extracts agree on 187 overlapping area-years for jobs and establishments.
Both were downloaded on 24 December 2026.

[BLS annual-file documentation](https://www.bls.gov/cew/downloadable-data-files.htm)
states annual averages are provided only for entire years. The 2025 annual bulletin
was released 2026-08-28 according to [BLS notices](https://www.bls.gov/cew/notices/).
The held annual extract is not a year-to-date series; these release facts do not imply
the held snapshot contains every subsequent revision.

Correction: the former national-tide note treated a ratio of growth rates as the share
of regional decline accounted for by national conditions. The matched descriptive
comparison remains; the causal attribution has been removed.

**What a row is:** one measure in one year, carrying its level, the baseline it is read
against, and every year-over-year change the same measure has made in its published
history.

```
index.html          page shell, headline, section prose, figure chrome
styles.css          page-local CSS: the tile rows, the four-across hero, mobile re-layout
app.js              the standing chart, the movement chart, the five tiles, the closer
derive_health.py    THE DERIVATION. Reads six pages' data files, writes data/health.json
data/health.json    DERIVED. Edit derive_health.py, never this file
claims.json         Falsifiable assertions, all re-run on every build
```

## The five measures, and where each one comes from

Federal integration corrected 8 September 2026, figures on PIC-18 since 24 December 2026: FY2025 prime-contract obligations are
$41.24M, against $25.33M in FY2024, up $15.91M (63%) in 2025 dollars. The closed-year
FY2019–FY2025 average is $41.7M, with a $21.03M low in FY2023 and a $60.33M high in
FY2019. The signed awards, $51.3M in 2025 dollars ($51.0M at face value), are therefore 1.2 years of ordinary contract
obligations. The latest move is 1.05 times the median earlier annual move and beats
three of five earlier moves. Three of the five health measures now move more than their
own prior median; pay and degrees are the exceptions.

These replace $38.98M for FY2025, $22.54M for FY2024, a $36.6M baseline and a 1.4-year
award comparison. Complete federal category pagination and the corrected CPI input
changed the figures. The producer reads `federal-money/data/federal.json`; the
[federal-money article](../federal-money/) documents acquisition and inflation changes.
Scope is prime contracts, award types A–D, NAICS 325 and 326, reported place of
performance in PIC-18. These are signed obligations including de-obligations, not
outlays. Calendar-year CPI approximates fiscal-year prices; the 2025 index uses eleven
published months because October is unavailable, and FY2026 carries that index.
FY2026 remains excluded from the closed-year average and standing.

| Tile | Measure | Source page | Source file |
| --- | --- | --- | --- |
| Scale | Jobs in NAICS 3252 + 3255 + 326, PIC-18 | `wages/` | `data/wages.json` |
| Distinctiveness | Employment share against the national share | `location-quotient/` | `data/lq.json` |
| Job quality | Pay against the county, and against the same industry nationally | `wages/` | `data/wages.json` |
| Talent supply | Polymer degree completions at two universities (Akron, Case Western) | `occupations/` | `data/viz-data.json` |
| Capital | Federal awards written into signed awards, and routine contracting | `funding-map/`, `federal-money/` | `data/funding.json`, `data/federal.json` |

The revision calibration in the tinted band comes from `revisions/data/revisions.json`.

## W4 reader furniture, 2026-10-07

The eyebrow is the hub's question, "Are jobs and workplaces moving together?". The 21,016
total links to the hub's job-count table from inside the table block under the first chart,
because on its hero card, or after the lede above the chart, the link would push the first
chart past its cold-open ceiling (no headroom at 1440). The hero cards carry no scope chip
and the page has no quote yet: at this page's four-column card width a chip wraps to three
lines and would move the first chart down, and the quote needs a claim that carries a chip
(John to decide). The "Words on this page" block and "If you run a plant here" are declared
in claims.json (`glossary`, `plant`).

## Rebuild

```
python3 derive_health.py          # from anywhere; writes data/health.json and data/tide.json
node ../tools/bundle.mjs cluster-health
```

`derive_health.py` alone reproduces the shipped files since 24 December 2026. It reads the
corrected degree series and its `source_correction` note from the occupations file, so no
patch step follows it. It stops if the wages, concentration and federal files are not all on
the same region.

`derive_health.py` fetches nothing and reads nothing outside this repository. If a source
page's data changes, re-run it, then re-run the claims: **the assertions re-derive their
figure from the SOURCE page's file, not from `health.json`**, so a stale derived file
fails the gate rather than shipping.

## Read before quoting anything from this page

- **The usual-move yardstick is a HISTORY measure, not a REVISION measure.** It says how
  far a series has moved between published years. It does not say how far the year just published will
  move once the agency restates it. This repository has measured that for exactly three
  producer-price indexes, on the revisions page (median 0.15% of the level, largest
  1.42%), and for none of the employment, degree or spending series here. Do not carry
  the price-index numbers across to the others; the revisions page retracted a weaker
  version of exactly that claim.
- **No tile reports distance from a target, because PIC has set none.** Every baseline on
  the page is either the measure's own past or the national share. If PIC ever sets a
  target, that is a new field and a new sentence, not a re-reading of these.
- **Two of the five tiles read their LEVEL and their MOVEMENT on different bases, and say
  so.** Scale reports every county figure the bureau published (28,256) and measures the
  move on the counties published in every year (26,705). Distinctiveness does the same
  from 2026-09-01: the level is the published composite (5.72x) and the move and the range
  are the five counties published in all eleven years (7.68x). The two are readings on
  different geographies, neither is a correction of the other, and neither may be quoted
  without its basis. **Why it changed:** `lq.json`'s composite divides the jobs of the
  counties that report by the workforce of all eighteen, because BLS withholds an industry
  cell and never a county's total employment. So the published ratio sags whenever
  disclosure thins, and this tile had been reading that sag as economics. Paint's 2025
  "fall" from 6.13x to 5.72x is Lorain going withheld; on the counties published in both
  years the composite rose, and on the fixed five it reached an eleven-year high. The
  movement chart's longest bar was that artefact and is now employment.
- **STANDING and MOVEMENT are two questions and the page keeps them in two bands.** The
  standing chart puts each level on its own published range, lowest year at the left and
  highest at the right, and marks which end is the better one for the region. The movement
  chart says how far this year's step was against how far that measure usually steps. A
  reader who was given only the second came away with a volatility meter: bar length was
  the size of a move, colour was rose-or-fell, and the longest bar belonged to the one
  measure the page itself says has no better end. Neither chart may be described as a
  verdict on the cluster, and the five are never combined into one, because a composite
  needs weights nobody has set.
- **A position in a range is not a grade, and Job quality is the standing proof.** It sat
  at the top of its own eleven-year range on PIC-12, stands fourth highest on PIC-18, and its median county-industry average wage
  ratio is below national industry parity
  in every one of those years. Claim `standing-pay-range-is-not-parity` fails the
  build if the ratio ever reaches 1.0, at which point the note that uses this row as its
  worked example has to be rewritten rather than left standing.
- **Pay ratios describe county-industry averages, not a typical worker.** The unweighted
  medians use the 29 published pairings for NAICS 3252, 3255 and 326: 1.21 times the county
  all-industry average and 0.86 times the national industry average. Twenty-four pairings exceed
  their county baseline; five meet or exceed their national industry baseline. The linked
  wages story uses six tracked codes and has a different median.
- **Merit direction is DECLARED in `derive_health.py`, never inferred from the data.**
  Four measures carry `better_end: "high"`; Distinctiveness carries `None` and is drawn
  grey. Claim `standing-merit-is-declared-not-inferred` fails if a fifth appears or if any
  measure's better end becomes the low one, because the axis states the rule once for the
  whole chart.
- **Two totals for one year, both correct, each labelled.** `28,256` is every county
  figure BLS published for 2025; `26,705` is the 24 figures published in every year since
  2015, and it is the only basis that supports the three-year fall. A level and a trend
  need different bases. Neither is a correction of the other and neither may travel
  without its basis named; claim `two-bases-for-the-same-year` holds both.
- **Three of the five measures are built from county cells that BLS withholds.** The
  disclosed set changes year to year, so the SCALE direction is read from the balanced
  panel (the 24 industry-county cells present in all eleven years), never from the raw
  annual totals. The level printed is the disclosed total and is a floor.
- **The resin driver on the Scale tile is partly a disclosure event.** A county returned
  to disclosure between the two years, from four to five, so part of the +465 is the
  bureau publishing more rather than employers hiring more. The claim
  `scale-drivers` guards the disclosed-county counts precisely so that sentence cannot
  survive the counts changing.
- **The Talent tile never divides completions by openings.** The completions are three
  named universities; the only openings estimate available is a state projection for its
  JobsOhio Northeast region. Two footprints, so the ratio is a fiction and the tile prints
  both levels side by side instead. Graduates can work anywhere, so do not compute the ratio.
- **IPEDS 2019 and 2020 carry an identical count for every one of the thirteen programs.**
  That is a property of the source file, not of the schools. Claim
  `talent-two-years-identical` holds it, and it should be resolved upstream in
  `occupations/` rather than smoothed over here.
- **Capital is money SIGNED AND ASSIGNED, and this page states no disbursed amount at
  all — not even a zero.** `$51.0M` is what is written into signed awards naming
  organizations; `$54.1M` is the announced federal total; the difference is a workforce
  award with no published recipient breakdown. How much has been DRAWN DOWN is a different
  quantity, and no public record covers the whole of it. Corrected 2026-09-01: this
  paragraph used to say drawdown is not published at all, which was wrong. USAspending
  publishes an outlay on each of the federal award lines and *accountability* now carries
  them; the state grant publishes none, so the whole-total figure this tile would need
  still does not exist and this page carries no part of it. The page shipped "signed,
  none of it spent",
  which a reader finished believing was a measured zero. `_data/FIGURES.json` registers
  `award_disbursed` as NOT PUBLICLY OBSERVABLE, `tools/figures.mjs` fails the build on any
  page that gives it a value, and claim `no-disbursed-amount-anywhere` guards the derived
  file the page renders from.
- **FY2026 is a partial year** and is excluded from every average, and from the capital
  standing rail. When it closes, the seven-closed-year baseline becomes eight and claims
  `capital-baseline` and `standing-capital` fail on purpose.
- **The contracting figures are printed to hundredths of a million because the subtraction
  is on the page.** At one decimal the tile read "rose to $39.0M from $22.5M ... up
  $16.4M", and both ends were correctly rounded while 39.0 minus 22.5 is 16.5. A reader
  ran the only check available to them and the sentence failed it. Claim
  `capital-move-subtracts` asserts that the three printed figures close at the precision
  they are printed at; if a revision breaks that, rewrite the sentence, do not re-round
  it.

## The update contract (archetype 4)

This page is a maintenance commitment. Four things have to happen on every refresh:

1. **Re-derive, never edit.** Run `derive_health.py`, then the gates. No figure on this
   page is authored; if a number needs changing, the script or a source page changes.
2. **Re-run the claims and read the failures as a work list.** A failing claim is either a
   sentence that has gone stale or a source page that has moved. `capital-baseline` and
   `how-many-moved-more-than-usual` are the two designed to fail on schedule.
3. **Log an UPDATE, not a correction.** A routine refresh that moves a figure is an
   update with a data-vintage stamp. Only a figure that was WRONG goes in
   `CORRECTIONS.md`. Treating refreshes as corrections teaches readers to ignore the
   corrections log.
4. **Re-check the verdict counts by eye.** Three sentences print how many measures moved
   more than usual (standfirst, chart title, `how-many-moved-more-than-usual`). They are
   all generated from one field, so they cannot drift from each other, but they CAN drift
   from the argument: if the count reaches five, the movement band's framing is no longer
   the finding and the band needs rewriting rather than re-rendering. Check the standing
   band the same way: its lede and legend state that four of the five have a better end
   and that the better end is the right-hand one for all four, which is one sentence
   covering five rows and stops being true the moment a merit direction changes.

Version this page's method, not just its data: the movement-band rule (median of the
earlier absolute changes, the largest of them, and the count of earlier moves this one
beats) is the product. Any change to it is dated and explained here, never silent.

## Known gaps

- **The source registry is `_data/SOURCES.json`.** Its current cluster-health row names
  `qcew`, `ipeds`, `odjfs`, `usaspending` and `fred`, matching the source families used
  here. Source-page links and the QCEW held-file receipt provide the narrower filters.
- **No measure of output, productivity, exports, private investment or company
  formation.** No page in this room ships one yet, and five measures are not the health of
  an economy. The page says so in its own limitations.
- **The local half of the Job quality tile has no shipped history.** `wages/data/wages.json` carries
  the county all-industry ratio for the latest year only, so only the national side gets a
  movement band. Adding the ratio to the wages trend rows would close it.
- **The revision band for employment, degrees and spending is unmeasured.** Assembling
  archived QCEW and QWI vintages is the highest-value single addition to this page, and it
  is already the revisions page's closing ask.

## Two things this page holds by hand, not by gate

- **The movement chart's normalised axis.** Five measures in five units cannot share a
  value axis, so the axis is "how far this measure usually moves in a year" and each bar
  is this year's change divided by that. The bar's own right-hand label is in the
  measure's native unit and never a percent: five percents off five denominators on one
  chart invite a comparison that is not available.
- **Direction is separated by luminance, not only hue.** `UP` and `DOWN` in `app.js` are
  `#0C6473` and `#C85F0C`, relative luminance 0.104 against 0.205. Any recolour has to
  keep roughly that 2:1 ratio, or up and down become one gray in grayscale. The verdict
  pill states its reading in words for the same reason.
- **Those two hues are the CHART's, and nothing else on the page may spend them.** The
  driver-strip values used `--ink`, which is the UP teal, so two falls printed in the
  colour the legend assigns to a rise. They are neutral now, and the verdict pill is the
  reference line's charcoal rather than the DOWN rust, so "notable" and "which way" stay
  visually independent.
- **The record mark is an upright, never a band.** It used to be a filled region from zero
  to the widest earlier move, which every bar sits inside by construction, so its caption
  read as "nothing unusual here" against row labels saying the opposite. A single mark
  carries the same fact with no inside or outside to misread.
- **The axis carries no `×`.** That glyph is spent on the row labels, where it means
  multiples of a national share or wage. The axis is multiples of a normal year's move,
  which is a different quantity, so it is written in words.
