# The Churn Engine

**Is this workforce stable, or only flat?**

Source: Census Quarterly Workforce Indicators, **not** seasonally adjusted, NAICS 326,
2012Q1–2025Q3, seventeen of the eighteen PIC-18 counties summed (since 24 December 2026;
the twelve PIC-12 counties before that). Erie is withheld in every quarter, so every regional
count is a floor. The figures come from the bureau's bulk files, release R2026Q4. The API path `timeseries/qwi/sa` is the
sex-by-age table, not seasonal adjustment; adjustment is the separate `seasonadj` parameter
and its default is `U`. Verified 2026-09-01 against the API: all 55 shipped quarters match
`seasonadj=U` exactly, and `seasonadj=S` returns HTTP 204 at this industry and geography.

**What a row is:** the Census source row is one (county, year, quarter) cell. The data file
publishes two series from it: each `quarters` row is one quarter summed across the seventeen
published counties, each `counties` row is one county across four quarters. `Emp` is a STOCK at quarter start;
hires and separations are FLOWS during the quarter, so they never share an axis with
employment.

```
index.html         page shell
styles.css         page-local CSS: figure chrome, county selector, translator, mobile re-layout
app.js             charts, selector, translator, appended methods blocks
data/churn.json    THE DATA (12 KB). Edit the builder, not this. `later` is 2025Q4, published
                   and not drawn; `richland` is that county's own series.
data/bench.json    THE COMPARATOR + the age structure (16 KB). Same instrument, one
                   parameter changed. Own producer: fetch_qwi_bench.py → derive_churn_bench.py.
claims.json        42 assertions, one per published number. `data` is a MAP of two files
                   (`ch` = churn.json, `b` = bench.json), so asserts read D['ch'][...].
```

**Two measures, two questions.** This page publishes two Census numbers for the same
industry over the same span and they do not agree: the flow ledger nets **+1,422**, the
headcount rises **772**. On PIC-12 they disagreed in sign. Both are right. Hires and separations are events counted through a
quarter; `Emp` is a headcount on one day at the start of it; the Census publishes them as
separate estimates and they are not required to reconcile. **The headcount is the one
that answers whether employment grew.** Say so wherever the two appear together, and never
restate +1,422 as a jobs gain. **All of the 772 is Richland County** (291 to 1,482 jobs);
outside it the headcount fell 419, so never print the 772 without the 419.

**Richland's record breaks.** 1,047 separations on 1,005 jobs in 2022Q3, then 1,530 hires on
116 jobs in 2023Q1. No other published county has a quarter in which a flow exceeds its jobs.
The cause is unknown. The page says so above the split chart and gives the average without
Richland, 11.0%. Huron's headcount also jumped, 879 to 1,143 at 2024Q1, without matching
hires; that one does not move a printed sentence.

## The argument, beat by beat

0. **Compared with what** (added 2026-09-01, and it goes FIRST because the hero asks the
   magnitude question in the first ten seconds). Same measure, same industry code, same
   four quarters: Ohio and the five other states with the largest plastics-and-rubber
   payrolls, published whole, against the seventeen counties summed. Three of the six churn
   faster than the region and three slower; the region runs below Ohio in four of the five windows
   tested, and just above it in 2012. The answer to "is a ninth a lot" is no. The answer to "is the DIRECTION
   ordinary" is also no: separations run ahead of hires in all seven and the region's
   margin is the second-widest. Two panels because the two quantities differ by an order
   of magnitude and one axis would hide the second.
1. **The flow.** 147,239 hires and 145,817 separations for a +1,422 flow ledger. Diverging
   bars around a shared zero, net drawn as a line in the same unit. **The axis is signed:**
   starts are positive, ends are negative, so the net line is the two bar heights added.
   Unsigned it read 4,000 / 2,000 / 0 / 2,000 / 4,000 and could not distinguish an outflow
   from a loss. Do not restore an unsigned mirror while the net series crosses zero
   (`churn-net-crosses-zero`).
2. **The rate.** The trailing four-quarter average ends at 9.8% against 8.9% in 2012, and it
   has sat above the 2012 level in 51 of the 52 quarters it covers. It has also fallen in
   every one of the 13 quarters since its 2022Q2 peak of 17.1%, so the beat is "higher than
   2012 and easing", never "has not come back down" (`churn-easing-off-the-peak`).
3. **Which side moved** (the payoff). The separation rate is up about 1.7 points; the hire
   rate has barely moved. On a four-quarter average, leaving has run ahead of hiring in all
   seven quarters since 2024Q1 (all eleven since 2023Q1 without Richland). Drawn as a derived spread around zero, not as a second pair of
   lines, so it cannot read as a repeat of beat 2.
4. **By county.** Rate against employment, seventeen dots; Erie is withheld and has no dot.
   Only Huron, Trumbull, Mahoning and Summit are named; the rest are in the table. Huron
   runs 13.3% on 1,188 jobs and Trumbull 13.2% on 410 (434 job events), too close to rank;
   Summit runs 8.2% on 4,035 (2,635 events, about 6.1 times Trumbull's).
4b. **Who is nearest the door** (added 2026-09-01). The eight QWI age bands for the same
   seventeen counties. 55-and-older holds 26.2% of the jobs the Census discloses by age,
   between 25.4% and 28.7% of all of them, up from 20.3% in 2012 with brackets that do not
   overlap. The hire rate falls nearly ninefold from the 19-to-21 band to the 55-to-64
   band. The 14-to-18 band is NOT drawn (about two jobs in a thousand, 21 of 68 possible county-quarter
   cells, 77.8% hire rate): it is named in the figure subtitle and kept in the table. This beat is
   what licenses the two caveats the page needed, below.
5. **On a shop floor.** 11.3% at a 150-person plant is about seventeen starts and seventeen
   departures a quarter, six of each in a month, 68 replacement hires a year. The headcount
   input recomputes the same arithmetic for any payroll; the default state is guarded.

## Where the sentences live

Claim-carrying text is STATIC in `index.html` and the script that used to write it is gone,
so there is exactly one copy of each sentence and the page still says what it found with
JavaScript off: hero stat row, all four figure titles, the split and shop-floor ledes, the
closer. `app.js` fills only what is genuinely computed or per-rendering — the county
verdict, the figure subtitles, source lines and the note box.
`claims.json` is what stops those static strings drifting from the data.

Every scale on this page is a CONSTRUCTED unit (a share, a gap in
percentage points), so each of those axis titles carries direction and each reference line
is labeled by what crossing it means, never by its value alone. The arithmetic that builds
the unit lives in the source line, not the axis and not the lede: `ratesrc` holds the churn
formula, `splitsrc` holds the subtraction. Do not move a formula back up into a caption.
The narrow reference labels are end-anchored at the plot edge, so their character count is
what keeps them off the dots; lengthening one is a layout change, and `collide.mjs` is the
check.

Every chart draws its column layout at every width (12 December 2026), so each carries one
title and one subtitle.

## Read before quoting anything from this page

- 2025Q4 is published and not drawn. The page stops at 2025Q3 so the move from twelve
  counties to eighteen can be read on one period, and says under the first chart that the
  yearly average rose about 0.1 points in 2025Q4. Drawing it is owed.
- QWI counts jobs, not people. A person moving between two plants in the same county appears
  as one separation and one hire, so churn includes movement *within* the cluster.
- Every quarter carries the same seventeen counties. Erie is withheld in all of them, so
  every regional count is a floor. `counties` and `missing` on each `quarters` row are the check.
- The flow-derived net (+1,422) is not the change in the employment stock, which reads 22,268
  in 2012Q1 against 23,040 in 2025Q3. The Census publishes the headcount and the flows as
  separate estimates and they do not add up to one another. Aligning the
  flows to the 54 quarters those two stock readings bracket does not close the gap: the
  ledger goes to +1,598, further from the stock, not nearer. Quarter by quarter the two point
  opposite ways in 5 of 54 comparisons. **Which one answers "did employment grow": the
  headcount.**
- The outside benchmark is against **whole states**, and that is licensed by a measurement,
  not by assumption: summing every disclosed Ohio county for this industry in 2025Q2 gives
  a 10.4% hire rate against the 10.5% Ohio publishes as one unit, and the county sum
  falls SHORT of the state total rather than exceeding it. It does NOT license a comparison
  against a single county, where a cross-boundary move loses one of its two ends.
- **9.8% is not the rate on any particular kind of job.** Age bands inside it run from 31.5%
  a quarter to 4.9%, and QWI carries no occupation dimension at all, so this page cannot
  say which occupations churn. Do not quote 9.8% as an operator's turnover rate. The
  peer chart prints 9.7% for the region: its four quarters pooled, like the states', where
  9.8% averages the four quarterly rates. The chart's subtitle says so.
- **59 replacement hires a year is a PLANT'S burden, not regional training demand.** This
  series cannot say how much of it is refilled from inside the industry. If everyone reaching
  65 retired and every one of those jobs were refilled, age would account for about three of
  the 59 and about 480 of the region's 8,743 annual hires. That 480 is NOT a floor: the same
  four quarters recorded 9,438 separations and 8,743 hires, so some departures were not
  refilled. Industry exits need Census Job-to-Job
  Flows, a different product this page does not carry.
- **The age-65 figure is an estimate, never a measurement.** It estimates the jobs whose
  holders reach 65, assuming the 55-to-64 band is spread evenly over ten single-year cohorts, and it is a
  count of retirements only if each of them retires. QWI records separations and cannot
  see retirement.

## What this page still owes

- **PAID 2026-09-01: the same-method outside comparator.** `churn-no-comparator` required
  that the moment a second series entered the pull, the page publish the comparison rather
  than say it had none. `fetch_qwi_bench.py` fetched it, the beat above publishes it, and
  that claim was retired and replaced by `churn-comparator`,
  `churn-comparator-persistence`, `churn-comparator-direction`, `churn-michigan-absent`
  and `churn-aggregation-check`.
- **A CROSS-INDUSTRY comparator, still owed.** The state comparison answers "is this region
  unusual for plastics and rubber". It does not answer "is plastics and rubber unusual for
  this region". That needs the identical series with `industry=00` and `industry=31-33` on
  the same eighteen county FIPS, requesting `Emp,HirA,Sep`; `fetch_qwi_demand.py` already
  pulls `industry=00` but only `Emp,EarnBeg`.
- **Job-to-Job Flows, for the pipeline number.** The age-65 count is the only
  replacement demand this page can estimate, and only on two assumptions it cannot check:
  that everyone reaching 65 retires and that each of those jobs is refilled. Separations
  exceed hires, so not every departure need be refilled and the 480-a-year figure is not a floor; industry
  exits need a different Census product, so it is not a total either. The page says both
  where the figure is used.
- **The reason the ledger and the headcount part company.** Verified 2026-09-01 on the twelve
  PIC-12 counties against the API, not repeated on PIC-18, and NOT publishable from this pull: inside every one of the 55 quarters the identity
  closes exactly, `Emp + HirA − Sep = EmpEnd`, with a largest residual of 5 jobs. The gap
  opens at the seams, where the next quarter's `Emp` does not resume from this quarter's
  `EmpEnd`; those 54 seams sum to about 1,089 jobs, which with the within-quarter residual
  is the whole distance between the ledger's +376 aligned net and the 719-job headcount
  fall. Saying so on the page needs `EmpEnd` in `fetch_qwi_bench.py` and in `derive_churn.py`
  so a claim can guard it. Until then the page states the mismatch and not its cause.
- **A revision magnitude.** One vintage has been compared: from release R2026Q3 to R2026Q4
  all 55 twelve-county quarters moved, the average from 10.8% to 10.75%. A range needs more
  archived releases. Until then the 0.8-point rise is reported as an
  estimate and the caveat sits beside the chart it affects.
- **PAID 2026-12-24: a dateline of the churn file's own.** Both data files now come from one
  pull and carry its date and the Census release.
- **2025Q4.** The pull holds it (`later` in churn.json); the charts do not draw it yet.
- **One reported voice.** The human-scale beat ships at rung 3 (a translated vignette). The
  interview ask, if reporting happens: call a PIC member plant's HR lead in Portage or
  Summit; ask (1) how many hires they made last year against headcount, (2) how many of
  those were backfills for people who left inside twelve months, (3) what a 10% quarter
  costs them in overtime and scrap. The quote slots into the "On a shop floor" beat, ahead
  of the translator.

## Corrections

- **2026-12-24.** The page moved from PIC-12 to PIC-18: see the repo-root `CORRECTIONS.md`.
- **2026-08-29.** Three, all in the repo-root `CORRECTIONS.md`. (1) The page published a
  flow ledger and a headcount that disagree in sign and never said which question each
  answered; a reader finished it unsure whether jobs had grown. Both numbers stand. The
  standfirst, the `+168` hero card, the flow table's column heads, a new note under that
  table, the source line, the methodology and the closer now all say the headcount is the
  growth answer. (2) The flow chart's axis carried no minus sign below zero while the net
  line was drawn on it; ends are now plotted negative. (3) The span was stated as
  "14 years" for 55 quarters (13.75); everything counts quarters now.
- **2026-08-28.** `meta.note` in `data/churn.json` said `counties_counted says how many of 14
  are in each sum` on a page whose footprint is PIC-12 and whose field is named `counties`.
  It was published in the methodology box as a limitation. Corrected to name the twelve and
  the real field. The derivation script named in the rebuild command below is missing from
  `_data/build/`, so this is a hand correction to the derived file and has to be re-applied
  if the derivation is restored.

## Rebuild the data

```
cd ../_data/build
python fetch_qwi_bench.py           # counties, age bands and states, from the bureau's bulk
                                    # files at lehd.ces.census.gov. No key. About 5 minutes.
python fetch_qwi_bench.py --check   # verify only, write nothing
python derive_churn.py              # data/churn.json (derive_rest.py calls it too)
python derive_churn_bench.py        # data/bench.json
```

## W4 reader furniture, 2026-10-07

The eyebrow is the hub's question, "How much churn is behind the headcount?". The +168 card
carried the scope chip from `churn-net`'s `scope` (PV.scopeChip, since the hero row is static
markup); it is the one card whose row has room for the line. The other three cards carry no
chip: each would push the first chart past its cold-open ceiling (John to decide). The 17,725
total links to the hub's job-count table from just after the flow chart's source line, which
prints it. The how-we-checked box carries the `quote`; the "Words on this page" block and
"If you run a plant here" are declared in claims.json.

## Run and publish

```
cd .. && python -m http.server 8899     # http://localhost:8899/churn/
node ../tools/bundle.mjs churn          # → ../dist/churn.html
node ../tools/verify.mjs churn && node ../tools/collide.mjs churn
python ../_data/build/verify_claims.py churn
node ../tools/columns.mjs churn && node ../tools/centres.mjs ..
node ../tools/textsize.mjs --mobile churn
```

## Rebuild to the house standard, 12 December 2026

The page opens on the quarterly rate with its 11.3% average drawn as a dashed line, the
headline's own measure. The flow chart, the payroll calculator and the key-figure tile are
gone: the standfirst states the average, and `key_figure` in claims.json carries it to the
hub. The headcount now sits in the sentence under the first chart's table view, and
the job-count link follows that sentence (`#headcount`). The split chart is a gap in
percentage points with the zero label in the margin. The four beats are: more jobs ended
than started since 2024, six large plastics states, the age bands, and the counties. Every
chart draws at column width (`.chart.narrow`). The pitch record is `pitch.json`.
