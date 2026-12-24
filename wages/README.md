# Where factory pay was higher

In 2025, chemical manufacturing paid more per job than private manufacturing outside
both industry groups in 14 of 15 comparable Northeast Ohio counties. Plastics and rubber
products did so in three. Erie and Richland have no published plastics and rubber payroll,
and Trumbull has no published chemical payroll.

To reproduce the comparison, start with each county’s private manufacturing totals
(NAICS 31–33) in `data/mfg.json`. Subtract both chemicals (325) and plastics and rubber
products (326) from annual wages and from annual average employment. Divide the remaining
payroll by the remaining jobs. Compare each group’s own payroll per job with that figure.
This calculation uses the payroll and jobs retrieved on 24 December 2026.

The later charts use published average weekly pay in `data/wages.json`. The separate
check that includes both groups in factory pay uses the manufacturing averages in
`data/mfg.json`. Both files were retrieved on 24 December 2026.

For the share of private manufacturing jobs, sum `mfg_emp` across the eighteen counties
in `data/mfg.json`. The two broad groups in `data/wages.json` cover at least 38,899 of those
255,118 jobs, about 15 percent. Three county groups are withheld, so that count is a floor. Count each broad group once in each county.

Move to PIC-18, 2026-12-24: the page covers eighteen counties instead of twelve. The last
twelve-county file is kept in `_data/reference/wages-pic12.json`, which Cluster health and
Sources still read. Figures in the dated notes below are for the twelve counties.

Revision, 2026-09-12: the 2025 annual averages were re-read from the bureau on 11 September
2026 after the first publication was found to have been revised. The job totals on this page
moved by one to three jobs each, and no printed ratio moved. The entry in CORRECTIONS.md
records the change.

Correction, 2026-09-08: the employment-weighted median is **1.26× across group-average
wage ratios**, not median individual job/worker pay. QCEW aggregate means and headcounts
cannot identify the wage distribution within those groups. The broad NAICS325 +326
cover includes chemistry outside PIC's narrower 3252 +3255 +326 register. The broad
cover contains 33,529 jobs; the narrow cover contains 24,032 and its employment-weighted
median group-average ratio is **1.17×** the county all-jobs wage, beside broad **1.26×**.
Both statistics weight industry group means, not individual wage observations. The median
of 51 county-industry wage ratios is **0.99× county private manufacturing**, versus
**1.21× the county all-ownership, all-industry average**. Neither establishes causality
or controls for occupational mix or hours. Historical revision notes below describe the
previous framing and are superseded on this point.

Source: BLS QCEW annual averages, 2015–2025. Coverage: the PIC-18 footprint — eighteen
Northeast Ohio counties (Ashland, Ashtabula, Columbiana, Cuyahoga, Erie, Geauga, Huron, Lake,
Lorain, Mahoning, Medina, Portage, Richland, Stark, Summit, Trumbull, Tuscarawas, Wayne).

**What a row is:** one (year, area, NAICS) cell, where the area is a county or `US000`, the
national benchmark; `weekly_wage` is average weekly wage per covered job — not a salary and
not per person

```
index.html         story, chart descriptions and sources
styles.css         figures, tables, county selector and footer
app.js             comparisons, charts and county lookup
data/wages.json    county and national concentrations, wages and jobs
data/mfg.json      manufacturing averages, payroll and jobs
claims.json        checks on each comparison
```

## Rebuild the data

`_data/build/fetch_mfg_baseline.py` supplies the private payroll and employment rows.
`python3 _data/build/derive_wages.py <qcew.json>` derives the weekly comparisons from a saved QCEW pull.
Run the checks from the repository root with `python3 _data/build/verify_claims.py wages`.

## Which factories enter the comparison

The opening counts use private manufacturing outside both broad industries. In the
weekly comparison, the private manufacturing average includes both. Its median ratio
to the all-jobs county average across the eighteen counties is 1.25×. Of 67 published
pairings, 24 of 30 chemical pairings and 5 of 37 plastics and rubber pairings beat that
broader factory average. The six codes are 325, 3252, 3255, 326, 3261 and 3262.

## Read before quoting anything from this page

- The all-jobs comparison uses each county's own all-ownership average. It supplies
  local context; it does not statistically control for prices, hours or worker mix.
  The manufacturing comparison uses private ownership on both industry sides.
- Average weekly wage moves with hours and occupational mix, not only pay rates. A plant on
  overtime looks like a pay rise.
- Withheld cells are absent, not zero, which is why 2025 has 67 rows and not 108 (6 tracked
  industries × 18 counties); across 2015–2025 a year carries 64–74 rows.
- **Parent/child overlap:** the data ship industry families (325 chemical mfg, 326 plastics &
  rubber) alongside their disclosed sub-industries (3252, 3255, 3261, 3262), so a county can
  appear at both levels and the 67 cells are not 67 separate places. Counted at each
  county’s finest disclosed level, 38 of 47 pay above the county average, or 81%.
  Across all published pairings, 54 of 67 do, also 81%. The finer cut drops jobs
  where only some subgroups have published figures.
- Weekly pay fell short of the national private average for the same industry in
  59 of 67 cases. The median ratio across all 67 was 0.83×.

## What a paycheck comparison tells us

The weekly chart puts Lake County chemical jobs at $2,474 a week and Stark
County rubber product jobs at $853 a week. The latter average covers only
30 jobs. The annual equivalents in the Lake example multiply weekly averages
by 52 and round to the nearest thousand dollars. No interviews underlie
these figures. They cannot tell a worker what a particular plant would offer.

## Reading the figures

Circles mark chemical pay and diamonds mark plastics and rubber pay. Shape keeps
the groups distinct in grayscale. The weekly pay chart opens with the three highest
and three lowest ratios. Choosing a county shows its published rows. The full table
includes weekly pay, both comparisons and the overlapping job counts.
The national comparison groups the same rows by which averages they exceed.
The last chart gives each pairing one vote. Its shaded band contains the middle half,
using the quartile position `p × (n + 1)` and linear interpolation.

## Revision log

- **2026-08-29 (the hierarchy, published as a hierarchy)** — a naive reader found the same
  defect wearing two faces, and was right both times. (1) The Jobs column silently
  double-counted: he checked Summit plastics 2,486 + rubber 1,338 against plastics & rubber
  3,824 and got it exactly, then learned 400 lines later, in the methodology, that "one
  county can be counted twice". 326 IS 3261 + 3262 to the rounding; 325 holds 3252 and 3255
  plus chemistry the disclosure threshold never splits out, so the column sums to 54,375
  where the six industries hold **33,529** jobs counted once, an overstatement of 1.62 (he
  guessed "roughly double", which is right for the products side and too high overall). The
  disclosure moved to the point of contact: the table caption, which is also the collapsed
  summary; the column header, which now reads "Jobs (groups overlap, do not add)"; every
  row's industry cell, which says "(group)" or "(in the chemical group)"; the chart
  tooltips; and the source line under the chart. Guarded by `jobs-counted-once`, which also
  asserts that no part row is published in a county whose group is withheld, because the
  tooltip and the group-level cover both depend on that. (2) The H1 read "The typical
  polymer job pays 1.2 times", and 1.21× is a median over PAIRINGS whose heaviest members
  sit below it (Cuyahoga plastics & rubber, 0.87× on 2,037 jobs). The unit is now in the
  headline ("The middle polymer pairing..."), defined in the standfirst's first clause, and
  named on the card ("median premium, over pairings"). The job-weighted version IS
  computable, because the group-level cover carries employment on every row: it is
  **1.26×**, ABOVE the pairing median, so the headline understates rather than overstates,
  which is the only reason the pairing figure can stay the headline honestly. It is printed
  on the same card, in the closer and in the methodology, guarded by `job-weighted-median`.
  Two job totals now appear on the page and both are labelled: the finest-level set's
  26,403 is explicitly not the headcount (it drops the 7,126 chemical jobs 325 holds beyond
  its published parts), and the narrower 3252 + 3255 + 326 list gives 24,032 for the same
  counties, printed so that two correct totals cannot read as one wrong one. Also: the cold
  open's key said "chemistry side" roughly 1,300px above the sentence defining it, and now
  names the industries ("chemicals, resin, paint"); and the chart-1 source line states the
  nesting BEFORE the 72-possible-pairings arithmetic instead of after it.

- **2026-08-28 (naive-reader pass)** — a reader who saw only the rendered page could not
  make three things close, so those went first. (1) The methodology called 27/35 and 40/51
  "the same roughly three-in-four share" while a hero card rounded the same idea to 78%:
  three roundings of one fact. Both percentages are now computed and printed side by side,
  77% against 78%, guarded by `dedup-reconciles-headline`. (2) The 78% employment-weighted
  hero card was unverifiable (no job count appeared anywhere on the page) and sat one
  rounding away from 40/51 = 78.4%, so it read as the headline said twice. It came out of
  the hero row; the employment totals it rests on (20,464 of 26,403) are printed in the
  methodology, and its slot went to the page's own counterweight, 44 of 51, whose card
  states the 33 overlap so that 40 + 44 − 33 = 51 closes (`hero-counts-reconcile`). (3) The
  de-duplicated 27 of 35 moved up into hero card 1's detail line, beside the number it
  corrects. Chart 1's title claimed a range whose low end was never printed as a ratio:
  it now reads "down to about three-quarters of it" and 0.77× is printed in the bracket and
  the fig-sub (`premium-range-ends`). Both scatter and trend axes stopped labelling before
  the data ended; headroom now puts the outermost tick past the outermost dot on every
  scale, and the mobile chart-1 axis, which printed nothing below 1.0×, carries the same
  0.25 step as desktop. Vertical axes lost their left-right arrows for ↑. QCEW is spelled
  out in the byline, "covered" glossed in the lede, and NAICS plus all six industry codes
  named in the methodology (`industry-codes-listed`). Both charts gained a dot-size key
  drawn by the same radius function as the marks. The empty fourth quadrant is now labelled
  0 pairings on both widths. The h2 "2.09× is a life, not a ratio" was a banned contrastive
  inversion and is now "The top of the chart is a $129,000 job".
- **2026-08-28 (plain-reading pass)** — the ratio is the page's only unit, and it was being
  handed to the reader as arithmetic. Chart 1's how-to-read line said "average weekly wage ÷
  the county's all-industry average" and left the reader to work out that right meant better;
  it now states the reading, and the formula moved to the source line. Every axis on a ratio
  scale carries direction (chart 1 mobile, both trend variants, which had none), and every
  reference line is labelled by what crossing it means rather than by what the line is.
  `0.88×`, `1.35×`, `1.01×` and the 1.12–1.25 band now lead with a plain equivalent at first
  use. Terms of art translated at first contact: *pairing* (defined by doing it, in the
  standfirst), *cell* → group, *disclosed/withheld* → published / too small to publish,
  *25th–75th percentile* → the middle half. Dropped the "one side of the house" metaphor,
  which named nothing a first-time reader could hold. Claim `text` fields re-worded to quote
  the sentences that now ship; all asserts unchanged and passing.
- **2026-08-28** — fix round against the visual review. Mobile scatter y-axis was printing
  0.75/1.00/1.25 as "0.8/1.0/1.3" (equal pixel gaps asserting unequal spans); now on a 0.2
  step with the page's no-round-lie formatter. Footprint banner removed from above the hero
  (it opened on apparatus and used tracker shorthand); geography moved onto every figure and
  into the methods box. Byline and footer added. Band tints deepened and the methods act given
  its own ground. Chart 1 gained a top tick row and gridlines. Em-dashes cleared from page
  prose per the house syntax ban. **Byline date is hand-set and must be re-set at each
  revision** (claim `byline-date`).

## Key figure

The standfirst states the county count. The hub and Key figures read the same
quantity from `key_figure` in `claims.json`. The link beside the job count explains
why other pages use different industry lists.

## Run and publish

```
cd ..
node tools/bundle.mjs wages
node tools/standard.mjs wages
node tools/pitch.mjs wages
```
