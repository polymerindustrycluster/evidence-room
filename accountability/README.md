# accountability — what PIC promised, what has landed, who is in the coalition

**Status: unreviewed draft. Not linked from any index (see `.unlisted`).** Built from
`SPEC-public-scorecard.md`, publication mode INSTITUTIONAL, archetype 4 (a maintained data
product). The page answers one question: of the $106.3 million PIC reports securing, how
much sits on award lines naming PIC's own organisation, what has PIC committed to in
writing, and what can no public record say.

Today it computes: **$4,149,515** attributed (4.9% of $85,335,784 awarded), **18** dated
commitments (1 numeric outcome, 12 milestones, 5 award-period ends; 8 PIC-owned, 10
partner-owned), **27** award lines, **26** of them executed (the 27 span **21** recipients
and **8** award IDs), **11** lines carrying **95.5%** of assigned money, **3** targets on the board and **0**
owners, **7** rows no public record can fill, and **n = 0** resolved commitments, so no
keeping rate renders.

## Pre-publication audit corrections — 29 September 2026

Seven statements failed the data in the 2026-09-29 audit; each carries a dated in-page
correction and a CORRECTIONS.md entry. Band A said all $75,020,661 on other recipients'
lines never passes through PIC (only the $48,351,413 of EDA money does not: USAspending
confirms $42,380,608 of it obligated directly to five of the six other leads, and Huntsman's
$5,970,805 is on a signed Notice of Award with no USAspending record), and "signed
for $7.6 million" had no source for its scope. Band D said the record of published dates
opens on the day the page ships, left F04 reading "the date has not arrived" after 9
September, and printed eight year- or quarter-precision dates as stand-in days. Band E put a
day on a year-precision event. Band F quoted the scorecard's old caution, dated every line to
the scorecard's build, and the closer said PIC set no target for any date (it set four
dates; none is a numeric target). The derive script now computes the passed-date reason and
the date precision, and fixes list 2's `defined_on` at 2026-08-28. Guards:
`acc-licenses-mechanism`, `acc-register-dates`, `acc-restatement-share`, and new conjuncts
on `acc-reconcile`, `acc-reconcile-apex` and `acc-negative-list2`. The masthead now links to
the hub; the page stays unlisted and carries no hub card.

A second review found five more, each with a dated note and a CORRECTIONS.md paragraph. The
coalition source line called two programme recipients "two rows"; they hold three
(`acc-aggregates`). The Limitations and list 2's membership line denied any member record,
though the chain page publishes a member flag (`acc-member-provenance`). List 2 promised a
fill date and delivered conditions; the field is now `fill_when` and holds exactly one of a
condition or a permanent reason (`acc-negative-list2`). Rows dated to a year, quarter or
month that has begun now say so rather than "the date has not arrived", using the derive
script's `period_start` beside `period_end` (`acc-register-dates`). The closer counted
eighteen dates; the eighteen commitments fall on twelve dates (`acc-promises`).

## Move to PIC-18 — 24 December 2026

The page's two county-scoped figures cover eighteen counties instead of twelve. The closing
comparison averages $41.7M a year, not $41.4M. The workplace count beside the membership goal is
420, not 365, so 150 is a little over a third of it, not roughly two in five. The count comes
from Cluster health's file. The concentration file reads 412, because it drops a county whole when
BLS withholds its jobs (Erie, 2 workplaces, and Richland, 6).

Before the move, a rebuild differed from the file committed on 30 September in four cells, none
of them a data change: the build date; the masthead date, once the scorecard file it reads
carried a newer one; and the reason on two promise rows, F11 (9 October has passed, and it is
unread) and F16 (its quarter, October to December 2026, has begun). The script reads today's
date for the first and the last two, so a rebuild after 31 December 2026 will change F16 and the
year-dated rows again. The Peers move had already committed the four rebuilt cells.

## Federal-context correction — 8 September 2026

Was: the closing comparison printed $34.9M a year across FY2019–FY2026, including
unfinished FY2026, and retained an outdated federal source limitation.
Is: $41.4M a year in 2025 dollars across the seven completed fiscal years
FY2019–FY2025; the three federal limitations are copied from the current source files.
Cause: the upstream category query stopped at its first page, its CPI base was wrong,
and the prior comparison included a partial fiscal year. The mean establishes scale;
it does not establish recurring demand or additionality.

`python accountability/derive_accountability.py --federal-only` updates only the federal
context fields and their three source limitations. It preserves every other published
field, including historical talent corrections. Run after the scorecard's federal-only
refresh, then `python -B _data/build/verify_claims.py accountability`.
The article retains its original attribution and credits the federal-context update
to Codex (OpenAI).

## Files

```
index.html                 page shell; house anatomy (mast, draft banner, hero, bands, closer, footer)
styles.css                 page-local only; shared column system untouched
app.js                     charts, tables and the promise register, bespoke per house practice
derive_accountability.py   writes data/accountability.json from shipped upstream files
data/accountability.json   GENERATED, committed
data/promises.json         the promise register; seeded once by hand, append-only
data/recipient_types.json  the recipient typing funding.json does not yet carry
claims.json                30 guarded assertions, each re-run against the SOURCE page's data
UPDATES.md                 the update log, distinct from the repo's CORRECTIONS.md
.unlisted                  why this page is not on the hub
```

## How it regenerates

```
python3 accountability/derive_accountability.py
node tools/bundle.mjs accountability
python _data/build/verify_claims.py accountability
node tools/verify.mjs accountability && node tools/collide.mjs accountability
node tools/columns.mjs accountability && node tools/textsize.mjs --mobile accountability
```

`derive_accountability.py` reads and never re-fetches: `../funding-map/data/funding.json`,
`../scorecard/data/scorecard.json`, `../timeline/data/timeline.json`,
`../federal-money/data/techhub.json`, `../federal-money/data/federal.json`,
`../cluster-health/data/workplaces.json`, `data/promises.json`, `data/recipient_types.json`.

`claims.json` re-runs registered assertions against the **upstream** file, not against this page's
generated output, the way `index/claims.json` does. A correction on `funding-map/` fails
this page instead of leaving a stale figure standing. One claim, `acc-generated-fresh`, runs
the other way: it checks the shipped `accountability.json` against those upstream files, so
a page rendering yesterday's arithmetic fails loudly.

## Provenance registration (done)

`_data/SOURCES.json` now carries this page in `by_artifact`, so `verify.mjs` passes and the
"Reproduce this" block renders:

```json
"accountability": ["usaspending", "eda_notices_of_award", "ohio_hub_grant_agreement",
                   "pic_subgrant_agreements", "usaspending_award_lookup", "public_record",
                   "qcew", "ipeds"]
```

- `usaspending` — USAspending federal contract and grant obligations.
- `eda_notices_of_award` — Signed EDA Notices of Award, Tech Hub and Good Jobs Challenge.
- `ohio_hub_grant_agreement` — Executed Ohio Innovation Hub grant agreement, SBIG20251005.
- `pic_subgrant_agreements` — Executed sub-grant agreements under SBIG20251005.
- `usaspending_award_lookup` — USAspending award records, read by award ID.
- `public_record` — PIC public record, dated milestones.
- `qcew` — BLS Quarterly Census of Employment and Wages.
- `ipeds` — IPEDS Completions, via the Urban Institute Education Data API, with one year read
  from NCES directly.

Every other gate passes: 30 of 30 claims, no collisions, all elements on-column at seven
viewports, all text at or above the 12px rendered floor at 375px.

## Two traps

**1. Two subtractions that look like one number.** `$81,186,269` is awarded minus the
Chamber's lines; `$75,020,661` is assigned minus the Chamber's lines. Both are true, they
differ by the $6.2 million with no recipient named yet, and printing them on one page is
the constructed-unit trap: a reader cannot tell which denominator moved. The page uses
`$75,020,661` in the callout and on the chart, one denominator, guarded by
`acc-attribution-note`. Do not introduce the other figure without renaming both.

**2. A register that narrows quietly.** The promise register is append-only. If a forward
commitment disappears from `timeline.json`, the honest record is a dated entry in that row's
`history[]`, never a deleted row. `derive_accountability.py` raises when the row count
diverges from the forward-event count, and `acc-promises` asserts the two ID sets are
identical, so a swap that keeps the count at eighteen still fails. Never "fix" that failure
by editing `promises.json` to match.

## The update contract (archetype 4)

| What | When | Trigger | How it fails loudly | Owner |
|---|---|---|---|---|
| `derive_accountability.py` re-run | On amendment of the award register, and on any commit touching an upstream `data/*.json` | Upstream change | `acc-generated-fresh` fails on a stale generated file; `acc-attribution`, `acc-staging` and `acc-coalition` fail on the upstream file directly | PIC comms desk |
| Promise register read | **Quarterly, at quarter close, by a named person** | Calendar | The derive script raises when a `timeline.json` date differs from a row's `current_date` with no dated `history[]` entry | **John Swanson** (Open Question 6, answered 30 September 2026). Band D still does not ship: the page is parked (Open Question 7) |
| Calibration statistic | Quarterly, from resolved rows only | Calendar | `acc-promises-calibration` asserts `n` is counted from row status, never typed, and that no rate renders below the floor | Same |
| Staleness stamp | Continuous | `meta.as_of` (newest input read), `meta.fetched` (award register date) | `PV.methodology()` stamps "Newest data retrieved {as_of}" into the masthead from the data. **A build failure when `fetched` is more than 180 days old is specified and not yet built** (it belongs in `tools/`, outside this page's scope) | Build |
| `UPDATES.md` | Every deploy that changes a reading | Deploy | An entry per deploy; an empty log is a signal, not a tidy state | Whoever deploys |
| `CORRECTIONS.md` | Whenever a published number changes | Correction | Repo law: dated, append-only, distinct from `UPDATES.md` | Repo |
| Band E table | On any new public count of the R&D programme | Publication | `acc-reconcile` asserts the three timeline events and their parsed numbers; a fourth count that is not in the table is caught at the quarterly read | PIC comms desk |
| Band F list 2 ages | Quarterly | Calendar | Each line carries `defined_on` and the page prints how long it has been empty | Build |
| Full gate run | Every PR and every deploy | CI | `npm run gates`, plus `columns.mjs` and `centres.mjs`, which are not in CI | Repo |

**Named check for Done:** `npm run gates && python3 accountability/derive_accountability.py`
passes on a clean tree, and a mobile render of every band is read by eye at 375px, because
`collide.mjs` is desktop-only and `.chart svg`-only and has reported no collisions on a page
carrying two visible ones.

## The seven open questions (verbatim from the spec), and what each changes

1. **Is there a dated, citable public document setting the 150-members-and-$1M-by-2028
   goal?** The repository holds none. With one, the goal becomes a promise-register row with
   a source. Without one, the row says PIC states the goal and no public document sets it,
   which is itself reportable. Either is publishable; inventing a source is not.
   *Changes:* today the goal renders in `.goalrow`, outside the register and outside every
   count. With a source it becomes an eighteen-plus-one row in `promises.json` and
   `acc-promises` moves from 18 to 19.

2. **Will the programme office state what each published R&D count counted** (proposals,
   full applications, cycles, or executed agreements) for 39/14, "5 of 38" and 59? Band E
   ships either way; this fills its last column and turns a disclosure into a reconciliation.
   *Changes:* three cells in band E read "not stated" today, and the figure title counts
   them. Answers fill the cells and the title recomputes; no shape changes.

3. **Do we emit the slip record?** The internal inventory documents 21 events with a
   planned-to-actual slip and the publication gate withholds them. Publishing even an
   aggregate over those 21 would report a statistic derived partly from records the gate
   exists to withhold, so the only defensible version is restricted to events already
   public, states how many were excluded, and separates PIC-owned from partner-owned dates.
   This decision cannot be un-made: a slip ledger published once and quietly dropped later
   is itself a story.
   *Changes:* today band F list 2 carries the line "Which published dates slipped before
   this register opened" with `fill_when: on the slip-record decision`. A yes adds a slip
   column to the register and removes that line; a no converts `fill_when` to a permanent
   reason.

4. **What is the floor for n before the keeping rate renders?** Recommendation: six resolved
   commitments. Below that the page prints the count and no rate.
   *Changes:* the calibration block prints `n = 0` and names six as **a stated default, not
   a decision**, in the block itself. A different floor is one value in
   `promises.json` `calibration.floor_n`; `acc-promises-calibration` pins the page to
   whatever it says.

5. **Reproducibility or reversibility for a consented roster?** Committing `roster.json`
   keeps the room's contract and makes names permanent. Fetching it at build time keeps
   names out of history and breaks reproducibility for that one file. Only one can be true.
   *Changes:* nothing today. The page ships in **mode 0, the spec's default: no roster at
   all.** The words "member" and "roster" appear only in the band C caption that denies the
   conflation and in the empty rows of band F. Mode 1 (counts only) would add
   `data/roster.json` and fill one cell; mode 2 (consented names) would add a second table
   and three build gates. Neither is built.

6. **Who reads the promise register each quarter, by name?** Band D ships only with an
   answer. Everything else on this page ships without one.
   *Changes:* the update contract above reads "Not yet assigned" in the owner column, which
   is the one cell in this README that should never say that. Until it is answered, the
   spec's own instruction is to ship bands A, B, C and F and hold band D, because an
   unmaintained promise register is worse evidence than no page.
   *Answered 30 September 2026:* John Swanson reads the promise register each quarter. The
   owner cell above now names him. Band D still does not ship, because the page is parked
   (question 7); the answer is recorded so it stands if the page is ever revived.

7. **Does MarCom accept a hero that leads with $4.1 million rather than $106.3 million?**
   The page's whole credibility rests on that subtraction. If the answer is no, this is a
   different page and should not be built.
   *Changes:* everything. The draft is built subtraction-led so the question can be judged
   against something real. A no does not move the hero; it kills the page as specified.
   *Answered 30 September 2026:* no. MarCom did not accept a hero led by $4.1 million. As
   the line above says, that kills the page as specified: it stays parked and unlisted
   (`.unlisted` stays), and it is not being redesigned. The shipped HTML and JavaScript are
   unchanged by this answer.

**A grantee confirmed after parking (30 September 2026).** PIC confirmed that the grantee of
record on the state grant, SBIG20251005 ($31,250,000), is the Greater Akron Chamber. The
page's "destination or grantee" figure is corrected from $7.6 million ($7,633,558) to $37.4
million ($37,384,043: the whole grant replaces the $1,499,515 hub-administration line already
counted). `derive_accountability.py` computes it as `attribution.named_total`, and
`acc-attribution-lines` asserts it and binds both printed sites. The page stays parked and
unlisted; only the figure was corrected (CORRECTIONS.md, 2026-09-30).

## Defaults taken because a question is unanswered

These are defaults, not decisions. Each is stated on the page where it appears.

- **Roster: mode 0**, no roster and no counts (Q5). Band C is a register of recipients of
  record, and the caption says so.
- **Keeping rate: no rate below n = 6** (Q4). The calibration block prints the floor and
  labels it a default.
- **Slip record: not published** (Q3). It is a line in band F list 2 with a fill condition
  rather than a permanent reason.
- **Membership goal: shown, uncited, outside the register** (Q1), with an empty current-
  reading cell and its reason beside it.

## What the spec specifies that this draft could not build

- **The `county` column in band C.** The spec calls it a one-time collection from the award
  records. No shipped file in this repository carries a county for any recipient, so the
  column is absent rather than typed from memory. See `data/recipient_types.json` `_county`.
- **The upstream `kind`/`role`/`county` patch to `funding-map/data/funding.json`**, and its
  companion claim in `funding-map/claims.json`. Editing another page was out of scope, so the
  typing lives in `data/recipient_types.json` with a build guard that fails on any untyped
  recipient. Fold it upstream and delete that file.
- **The harness sentence and `acc-harness`.** The spec's rule holds (never print a hard-typed
  claim count) and this page prints none. It also cannot print a *read* one: `index/data/counts.json`
  reports 227 claims across 12 pieces while the repository carries 15 `claims.json` files, because
  `_data/build/derive_index.py` reads a hardcoded page list. Printing that figure would publish a
  number the reader can falsify in one directory listing, so the sentence is omitted until
  `derive_index.py` discovers pages by glob.
- **`tools/verify_promises.mjs`** and the 180-day staleness build failure. Both live in
  `tools/`, outside this page's scope. The derive script enforces the same promise-register
  rule locally and raises on a date that moved with no `history[]` entry, so the discipline
  is real today; putting it in `npm run gates` is the remaining step.
- **The `timeline/` swimlane component reused as-is.** `timeline/` is a legacy page whose
  figure code is not importable. The swimlane here is page-local and inherits the status
  encoding (hollow ring with a centre pip for scheduled, solid disc for delivered) plus
  `moved` and `missed`, added now so the first slip is not a schema change in the week it
  happens.
## The cold open, and what it cost (fixed 2026-08-28)

The draft shipped with the lead figure's top at **1,547px** measured at 1280 — no chart in
the opening screen, which is the one composition rule this house does not bend. It is now at
**882px**. Four changes, in the order page-design prefers them, and nothing about the band
order or the argument moved:

1. **The stat row moved out of the hero** to sit under the attribution chart's source line,
   which is what page-design prescribes when a hero cannot both carry stat cards and clear
   the fold. The three cards are unchanged; they now read as that figure's summary rather
   than as a KPI tile row a reader meets before any evidence. `.figv` was written for the
   dark hero, so `styles.css` restates its four colours for paper and gives the key card the
   INK rule the bars are drawn in. `acc-hero` still guards all three numbers; its `text`
   now says where they render.
2. **The draft banner is one line.** It says what it has to say — unreviewed, not published,
   not through marketing or communications review — in a sentence, at 49px instead of 241px.
   What the long version also said (which open questions are unanswered, which sections
   carry a stated default) is said on the page at each place it applies, and here.
3. **The headline is three rendered lines**, not four, which was a standing violation of the
   fixed headline stack independent of the fold. The subtraction stays above the fold and is
   now *more* complete there: the standfirst carries `4.9 percent of the $85,335,784 awarded`,
   which previously only appeared in a stat card 800px down.
4. **Band A's lede and how-to-read line lost a duplicated sentence.** Both said match is a
   promise made by other organisations and is never summed into the bar; the figure keeps it,
   because a figure has to survive being screenshotted alone.

**One reading changed.** Band A's H2 read "PIC holds 4.9 percent of the money it reports
securing". 4.9 percent is of the **$85,335,784 awarded**; of the $106.3 million reported
secured the same $4,149,515 is 3.9 percent. The H2 named the wrong denominator for the ratio
printed beside it — the constructed-unit trap this page's own README warns about, two
subtractions that look like one number. It now reads "4.9 percent of the $85.3 million
awarded". No published page ever carried the wrong sentence (this one has never been linked),
so it is recorded here rather than in `CORRECTIONS.md`; if the draft was circulated, it
belongs there too.

## Editorial notes for review

- One `.note` callout on the page, in band A, as the ink budget allows. Band B's two
  mandatory qualifications ride on the chart and in its beat, never in a tooltip.
- Band E's fifth row asserts a **disagreement** between two shipped files about award
  ED25OIE0G0108. `acc-reconcile-apex` fails the day somebody harmonises them, so a person
  decides which description of the Notice of Award is right.
- The spec's methodology defect 4 says "thirteen tracked degree programmes"; the shipped
  `scorecard.json` `meta.excludes` says eleven. The page quotes the shipped string verbatim
  and `acc-defects` asserts the quotation still matches.
