# First In The Nation

**Where does Northeast Ohio actually rank, and what will BLS not tell us?**

Source: BLS QCEW *by-industry* files — every US county, metro and state for one
industry-year. This endpoint is what makes any peer comparison possible.

> **Footprint:** PIC-18 since 2026-12-24 (eighteen counties; PIC-12 before). Only the regional total and
> its county rows are scoped to it: every rank is national and did not move. Dated notes further down keep
> the PIC-12 wording they were written with.

**What a row is:** one (year, area, NAICS) annual-average cell, private ownership.
`emp` counts JOBS covered by unemployment insurance. Private ownership leaves out
government employers.

```
index.html      page shell
styles.css      page-local CSS: figure chrome, metro finder, mobile re-layout
app.js          four charts, each with a desktop and a phone rendering
data/peers.json THE DATA (65 KB). Edit the builder, not this.
claims.json     31 assertions, re-run by _data/build/verify_claims.py
shots/          desktop.png, mobile.png
```

## Rebuild

```
cd ../_data/build
python fetch_peers.py     # ~26 requests, writes peers.json (5.4 MB raw)
python derive_peers.py
```

Rebuilt 2026-12-24 from a fresh pull. Every cell in the previous file, dated 14 August 2026, came back
unchanged, so only the footprint, the county rows and the date moved. No page needs a frozen PIC-12 copy:
the others that read `peers.json` use its state, metro and disclosure figures only. The front page also
reads the regional total and carries the new one.

## Read before quoting anything from this page

- **The state claim covers all 50 states plus Puerto Rico.** All 51 state-level records
  disclose; DC is absent. The exact FIPS membership is asserted, not inferred from 51. Ohio is
  first in 2024 with 54,846 jobs, 10,248 clear of second-place Texas. This is the number to lead
  with in any funder conversation because it carries no asterisk.
- **The metro claim is a rank among the disclosed, and nothing more.** Cleveland is 4th
  and Akron 6th of the **155 metros that disclose**. 227 metros are withheld; their
  employment is unknown, not estimated, and they hold 6,142 establishments between them.
  The four words &ldquo;among the metros the bureau discloses&rdquo; are not removable.
- **Correction, 2026-08-28.** An earlier version of this README and of the page presented
  **&ldquo;6th to 16th&rdquo;** as the defensible statement, bounding Akron's rank by counting the
  suppressed metros with more establishments than Akron's 117. **That bound is invalid.**
  Establishment count does not bound employment: a suppressed metro with fewer but larger
  plants beats Akron on jobs. The page now states the disclosed-only rank and shows the
  withheld field on the scatter instead of printing a bound. Corrections here are dated and
  append-only; the previous wording is quoted above rather than deleted.
- **The regional total is a floor.** PIC-18 held at least 22,696 of Ohio's 54,846 jobs in 2024, 41%.
  BLS withholds Erie (1 establishment) and Richland (6), listed in `footprint_withheld`. Keep "at least".
  Team NEO's fourteen counties held at least 19,465, with the same two withheld. On PIC-12 the total was
  18,594, 34%, with all twelve published.
- **Suppression is not random.** BLS withholds cells that could identify an employer,
  which systematically removes large diversified metros. A ranking built on disclosed data
  alone leans toward mid-size specialized regions, which is exactly what Akron is. The
  155 disclosed metros hold 216,109 jobs, 30% of the 721,430 the 50 states and Puerto Rico add up to.
- **One passage on the page has no dataset behind it.** What Elkhart, Hickory, Erie and
  Greenville make is carried in `claims.json` as `quadrant-towns` with `verify: "manual"`,
  and the page says so in its own text. It needs one editor pass that opens each source
  and records the URL and date before publication. Until then it is a debt, not a check.

## Known data gaps

- **Cleveland crosses a boundary break.** C1746 (Cleveland-Elyria) discloses all nine
  2015–2023 values. The new C1741 boundary includes Ashtabula beginning 2024 and is
  shown as a separate point. This is not earlier-year suppression. Other lines are
  histories of reported areas, not independently rebuilt constant-county panels.
- Three of the 24 series carry a one- or two-year gap where that metro's cell was
  withheld. The line connects across the gap; the trend table's note says so.
- **Wording fix, 2026-08-28.** The trend lede called these &ldquo;the 24 metros with a full
  decade in this file&rdquo;, which contradicted the sibling claim that three of the 24 miss
  a year. It now says 24 metros *in this extract*; the counts never moved.

## Reporting we have not done

The page has two human-scale beats and neither came from anyone we spoke to. The first is
sourced from company and trade-body statements (Elkhart, Hickory, Erie, Greenville). The
second is arithmetic: Akron's 6,910 jobs across 117 establishments, about 59 a site,
guarded as `akron-per-site`. That is a rung-3 vignette and it ships as one; it is an
average across sites of every size, never evidence about a particular employer. The rung-1
ask that would replace both, drafted and unsent:

> To the Greater Akron Chamber and to one plant manager at a molder in Summit or Portage
> County: seven metro areas in the country carry 4,000 or more plastics and rubber jobs at
> twice the national concentration, and Akron is one of them, alongside Elkhart, Erie,
> Hickory, Greenville, Scranton and Greensboro. What does that company keep look like from
> inside a plant here? Who do you lose people to, and who do you win them from?

## Composition pass, 2026-08-28

A visual review at 1:1 found the apparatus competing with the findings. What moved, and
where it went, so nothing reads as deleted:

- Hero cut to kicker, headline, a 53-word standfirst and a byline. The four-term glossary
  now sits at the end of band 1 as a `.terms` aside at footnote scale; the first chart
  starts at 1,244px on desktop and 1,570px at 375px, down from roughly 1,600 and 2,200.
- Source lines cut to source, period and one limitation, at or under 45 words each, with
  no bold. The overflow moved INSIDE each figure's existing table disclosure (`.tnote`):
  the top-20 share, the corner thresholds, the trend extract's gaps.
- The footprint banner is one line; the county list, the wider fourteen-county definition
  and the rejected 6th-to-16th bound are in the methodology box. The banner no longer names
  another footprint by its internal label.
- The methodology's data-dictionary strings are re-set in reader words on the way in,
  because the committed `meta.row` and `meta.derived_note` carry backticks that rendered as
  literal characters. Fix the builder to remove them at source and this override can go.

## W4 reader furniture, 2026-10-07

Peers is the worked example for the shared template (DECISIONS.md, W4). The eyebrow is the
hub's question, "Where does Ohio rank?". The #1 figure carries the scope chip from
`oh-rank-1`'s `scope`. The twelve-county figure, now third in the hero row, links to the hub's
job-count table. The how-we-checked box carries the `quote` from claims.json. The `.terms`
aside became the shared "Words on this page" block, written as static HTML where it sat
by `_data/build/render_static.py`; its Akron sentences are `glossary.notes` in claims.json.

Since the W4 content PR the eyebrow reads the hub card's short kicker, and an "If you run a
plant here" box after the closer carries three sentences from `plant` in claims.json, each
bound to the claim it names (akron-lq, metro-visibility, akron-per-site).

## Run and publish

```
cd .. && python -m http.server 8899     # http://localhost:8899/peers/
node ../tools/bundle.mjs peers          # → ../dist/peers.html
python ../_data/build/verify_claims.py peers
```

## Rebuild to the Freight standard, 12 December 2026

The page now follows the one-key-figure template: no figure tiles in the hero, so the #1
figure's scope chip is gone. `oh-rank-1` keeps its scope with an `unchipped` reason, and its
`key_figure` lives in claims.json for the hub. The standfirst carries the 54,846 and the
Texas margin. The hero opens on the state chart; the twelve-county total and its job-count
link sit in `#picnote` under it. Concentration multiples are muted, and bold only for the
three states that beat Ohio's 2.14×. The scatter lost its in-plot plates: "US 1×" sits at the
axis edge. Plant item 2 now points to state figures first and names the county gap (703 of
1,838 county areas published). `pitch.json` records reader, stakes, idea and headline.
