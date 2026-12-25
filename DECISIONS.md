# Decisions

Why the room is the way it is, append-only. Newest first. Each entry: the decision, who made it,
the date, and why. Process and workflow decisions live outside this repository; this file holds
product and domain decisions that a reader or rebuilder needs.

---

## 2026-12-25 — Choices made while moving the pages to PIC-18 (Claude, awaiting the owner)

Pull requests 165 to 174 moved ten pages from PIC-12 to PIC-18 under the owner's decision of 3 November
2026, "PIC-18 replaces PIC-12 for federal-data pages". They also made the choices below and recorded none
of them here. Each is Claude's. The owner has not ruled on any of them, and each can be reversed.

1. **Cluster health compares the same fifteen counties in every year.** The bureau withholds plastics and
   rubber jobs in Columbiana, Erie or Richland in at least one year, so the jobs comparison leaves all
   three out of every year. Workplaces are still published for all eighteen. This replaces no entry; on
   PIC-12 every county was published.
2. **Laborshed's county figures count every home-work county pair,** not the 4,000 largest. This replaces
   no entry here; the page's 12 December correction described the old limit.
3. **"Team NEO-14" is a third county set, and the name check allows it.** This narrows "NEO-14 means the
   vault set only" (4 October 2026, "Responses to the three external reviews"). `verify_consistency.py`
   skips "Team NEO-14", and skips a sentence that sets PIC-18 against the vault's set by naming Crawford.
   Any other use of the bare name still fails.
4. **Accountability takes its workplace count from Cluster health,** not from the concentration page, which
   drops a county whole when its jobs are withheld: 420 workplaces, not 412. This replaces no entry.
5. **Occupations reads the state's JobsOhio Northeast region as the same area as PIC-18,** because the
   state's 259,556 factory jobs there in 2022 nearly match the bureau's 259,547. That is inferred, and
   `_data/METHODS-SOP.md` section 1 says a definition is decided, not inferred. The page says what the
   reading rests on. This replaces no entry.

Two questions are open:

- **Should Churn keep Richland?** Its record breaks in 2022 and 2023, and the page says so. Without it,
  average turnover is 11.0%, not 11.3%, and jobs fell by 419 where the page says they rose by 772.
- **Should the retired Laborshed comparison file stay?** The comparison with other metros' counties left
  the page on 13 December ("Laborshed's county percentiles leave the download"), which noted that the
  owner had not ruled on the file. A frozen copy is in `_data/reference/laborshed-bench-pic12.json`.

## 2026-12-18 — Front-door nameplate, About page, noindex/no-cite on internal views, and corrections category split (John Swanson)

Four reader-facing trust and navigation fixes:

1. **Nameplate and front door:** Every page masthead now reads **PIC Evidence Room** rather than
   **Polymer Industry Cluster** so the product name is visible on entry. On the hub, `#alltitle`
   stays at the top of the 24-story list (per `DESIGN.md`) while the lower 20-story heading is
   renamed to **More stories** so it does not claim to list all 24; a one-line publisher intro with
   a link to `about/` sits at the top of the hub, the prototype-only group moves last, and every
   public page carries canonical, description, and OpenGraph share metadata.
2. **About page:** Added `about/` (published, uncarded reference page) with role-based entry
   links matching `PRODUCT.md`, a named human contact, explicit Greater Akron Chamber / PIC
   funding disclosures (also added directly above the Tech Hub grants chart on `federal-money/`),
   and a plain-English AI-use and check-scope statement.
3. **Internal working views (`accountability/`, `scorecard/`):** Both now carry
   `<meta name="robots" content="noindex, nofollow">` and suppress the `"Cite as:"` citation block
   in both scripted and `<noscript>` views, matching their `"deliberately unlisted and not for
   citation"` banner. `tools/disclosure.mjs` and `tools/verify.mjs` enforce both `noindex, nofollow`
   and the absence of `Cite as` on `INTERNAL` pages.
4. **Corrections split (replaces the no-kind presentation in `2026-10-05 — How the corrections
   log and summary lines implement D3`):** Every entry in `CORRECTIONS.md` remains verbatim and
   present in page footers and the log, but `_data/build/derive_corrections.py` classifies an
   explicit, conservative list of reproduction-box, script-off, README, label, and source-card
   entries as `"note"` (`Method and copy notes`) while every other entry defaults to `"data"`
   (`Data and finding corrections`). On `corrections/`, readers can filter by category and see
   both counts; in individual page footers (`#footcorr`), method and copy notes fold under
   `Method and copy notes` so shared housekeeping notes do not displace substantive data
   corrections.

## 2026-12-18 — Adopt PRODUCT.md; retire the frozen-number lock and shrink-only word ratchet (John Swanson)

Replaces the shrink-only phone length and word ceiling ratchet in `2026-12-01 — One design: a
picture-led hub, a numbers page, and reference matter folded` and `2026-12-02 — A story's target is
ten phone screens`, the commit-`4f1f213` frozen-number lock in `2026-12-09 — A centred story page,
Fraunces headlines, and how this redesign is checked`, and `2026-12-13 — The one-tap check runs
before fact-check` / `2026-12-14 — A one-tap withdrawal list is checked against the recorded page,
not only the run's base`.

`PRODUCT.md` and `AGENTS.md` are adopted at the repository root. Operator and funder utility wins
when it clashes with narrative style; a real human reader check replaces further synthetic rewrites.

Why the two gates were retired:
1. `tools/numbers.mjs` (`_data/numbers-frozen/`) and `tools/onetap.mjs` existed to guard a
   layout-only redesign against silently dropping numbers from commit `4f1f213`. That migration is
   over; holding every page to the `4f1f213` number set blocks concrete local examples and source
   refreshes while `_data/build/verify_claims.py`, `verify_nouns.py`, `verify_series.py`, and
   `verify_consistency.py` guard data accuracy directly.
2. The shrink-only `words_shown`, `words_total`, and `screens` ceilings in `_data/budget.json`
   blocked factual clarifications (even fixing an inaccurate sentence failed `words_total`) and
   created churn whenever a page grew or shrank by a few words. `tools/budget.mjs` now enforces
   `type_sizes` (<= 5) and `text_colours` (<= 4) and continues reporting length metrics under
   `--json` and `--summary`.

No published page prose or number changed, so there is no correction note.

## 2026-12-11 — One layout; a page's kind replaces the class test (the owner's spec, item 11.16)

The old layout and the switch are gone. Every page but the hub takes the 9 December template
(white masthead, Fraunces headlines, the centred column, the template's type and colour); the hub
keeps its own sheet. The reference pages and Key figures take the type and the column, not the
story structure: no sections, key figure or headline length. Scorecard's opening chart left its
dark panel for white. The class `pv-v2` is retired from every page.

What replaced the class test: `tools/_mode.mjs` names each page's kind by slug (hub, story,
Key figures, reference; an unlisted slug is a story), and the gates hold the story opening to
every story and to sources, which the owner held to it on 10 December. A gate reads the kind
from the page's name, never from the page.

## 2026-12-11 — Scorecard and Accountability need pitch records too; four pages are exempt by name (the owner)

Scorecard and Accountability have no hub card, but readers act on their claims, so the owner
ruled on 11 December 2026 that they keep pitch records like the stories. The hub, Key figures,
Unanswered and Corrections are navigation and reference pages and are exempt by name. Both
lists sit in `tools/pitch.mjs`; any other page folder fails the gate until it has a pitch or a
name on the exempt list. The two pages join the pending list: a page newly brought under the
gate may join it, but a page that had a record on main still may not go back.

## 2026-12-10 — Every story keeps a pitch record, and its h1 must match it (the owner)

The 2026-12 redesign rebuilt 24 pages as layout work; no lane ran the pitch gate of the house
data-journalism method, and the shipped Freight page showed it: no stakes, an abstract headline.
The owner ruled on 10 December 2026 that each story keeps `<page>/pitch.json` with four fields:
the reader, the stakes in one sentence, the one idea in one sentence, and the headline.
`tools/pitch.mjs` reads every story in `index/story-order.json`, checks the hub has one card per
story, loads each page in Chromium, and fails a story with no record, a blank or two-sentence
field, or a rendered h1 that differs from the record's headline. A new headline therefore needs a new pitch.

**The one allowance.** No page has a record yet, so `_data/pitch-pending.json` lists the 24
pages. The list may only shrink: against main, the gate fails a name added or repeated, a page on it
that has a record, and a name that is no story. Freight's rebuild writes the first record; the rest follow in the pass
that brings every page to the same standard. The gate checks that the record exists and agrees
with the page; whether the pitch is any good is the reviewer's call.

## 2026-12-09 — A centred story page, Fraunces headlines, and how this redesign is checked (the owner)

The owner chose the Cost Scissors and hub mockups on 9 December 2026 and approved the build spec
that day. The story template is in `_shared/`; `DESIGN.md` describes it.

**What this replaces.** A centred story column (678 px text; charts and wide tables break out
evenly to 980 px) replaces "One left edge on story pages" of 2 December. A white opening with the
best chart first replaces the dark panel and the four key figures of 1 December's "A story page":
each story keeps one marked key figure, below the opening chart. "Corrections sit in the page
footer" stands; earlier corrections now fold under one link. The rest of the 1 December design
(the hub, Key figures, the fold rule, the budgets) stands.

**Three items ship without PIC Marcom's word,** by the owner's ruling of 9 December: Fraunces for
headlines, self-hosted with its SIL Open Font License; body text in brand charcoal `#585955`;
the colour PIC mark on a light masthead. Each is one variable to change back if Marcom objects.

**Five type sizes on a phone.** The mockup used eight. The owner ruled "keep 5; fit the look":
the template merges near-equal sizes and uses four on a phone. The type-size target stays 5 and
no ceiling rises.

**Two modes until the last batch.** A story opts in with the class `pv-v2` on `<body>`. Every
new rule and behaviour, and every layout gate, reads it, so an unconverted page renders and is
checked as before. Gates that find the opening by class fail, not pass, on a converted page that
lacks it. The last batch removes the old rules and the switch.

**How this job is checked.** For this redesign only, the owner scoped the portfolio's
completion review: `tools/numbers.mjs` holds every converted page to the numbers its page printed
at commit 4f1f213 (`_data/numbers-frozen/`); the owner approves the look from contact sheets;
and one Codex read, at deep effort, checks the new headlines and standfirsts against the old
ones. There is no second model family and no refute per pull request.

## 2026-12-05 — Separate absent county records from withheld figures and name the state geographies

Concentration distinguishes county records marked N from counties with no row.
Its total-word ceiling rises from 3,653 to 3,676 and its phone-screen ceiling
rises from 10 to 10.3 for the corrected table, chart key and dated note.
Cluster Health’s total-word ceiling falls from 8,318 to 8,309 after its Scale
tile and glossary name the two kinds of gap. Peers’ total-word ceiling rises
from 4,893 to 4,904 to name the state geographies. The 51 disclosed areas are
the 50 states and Puerto Rico. The two corrected JavaScript notices name
the charts that need scripting. The figure check on the GDP claim page skips
the footer’s corrections block: a dated note is hand-written, and its date is
not a figure.

## 2026-12-05 — Count withheld rows on Questions

The owner chose the eighteen-county comparison for Questions. Count flagged and absent cells
separately in the 2024 and 2025 private-sector annual files. Count each code as a cell, including
the two nested metalworking codes. Keep the job counts open. The first reader is the owner.
Record non-use on 31 January 2027.

The closed entry raises the Questions ceiling from 525 to 541 words shown and from 2,276 to
2,532 words total. The measured phone length goes from 4.4 to 4.5 screens.

The source register repeats the Questions filter and local script credit in the folded methods
of other pages that use QCEW. Six pages need 76 more total words each. Their visible word
counts hold.

| Page | Previous total-word ceiling | New total-word ceiling |
|---|---:|---:|
| cluster-health | 8,309 | 8,385 |
| location-quotient | 3,676 | 3,752 |
| occupations | 5,841 | 5,917 |
| peers | 4,904 | 4,980 |
| realwage | 4,067 | 4,143 |
| wages | 4,555 | 4,631 |

## 2026-12-04 — Henry Hub unit and EIA price series

The Henry Hub series reports dollars per million British thermal units of gas ($/MMBtu).
The Cost Scissors method fold gave the wrong unit. We corrected the two labels in the
shipped data file in place to preserve the published observations and hand-written
method sentence. The source register now credits both EIA price series on the page.
The Cost Scissors total-word ceiling rises from 3,503 to 3,580 for the credit, units and retrieval note.

## 2026-12-02 — A false statement gets a dated note, with or without a number (John Swanson)

Rule 6 of `CONTRIBUTING.md` and the head of `CORRECTIONS.md` speak of a published number that
changes. The December copy edit found labels and sentences on the live site that were false
while every number stood. John ruled on 2 December 2026: each statement that was false as
published gets a dated note on its page and an entry in `CORRECTIONS.md`, whether or not a number
changes. A statement wrong only on an unmerged branch is fixed with no note.

A dated note keeps its dated first sentence in view; the rest may fold. A note is text the page
owes, so it may lift that page's words-total ceiling by its own length (recorded under `raises`
in `_data/budget.json`). The 900 words shown and ten screens stay as they are.

## 2026-12-02 — A story's target is ten phone screens (John Swanson)

The first seven-screen target came from a four-minute read and was marked provisional. Fourteen
stories were then cut to about 900 words shown, and most would not fit seven screens with every
word removed: charts, tables and the plant box set the floor. John read the cut pages on a phone
on 2 December 2026 and accepted nine to ten screens.

- **The story target is 10 phone screens.** 900 words shown stays, and stays the limit that binds.
- **Ceilings work as before.** A page over a target keeps its ceiling, which may only go down. A
  page under both targets may grow up to them, and no further.
- **The key-figures page may show 740 words, up from 700** (Claude, for John's review). The 700 was
  copied from the hub. This page prints one row a story: its question, its figure, its headline and
  what the figure covers, about 37 words. Twenty rows measured 706 once the copy edit switched
  several key figures, and no row had a word to spare. A new story adds a row and about 37 words to this
  limit, recorded here when it lands.
- **Supersedes** the "7 phone screens" line of 2026-12-01. `DESIGN.md` and `_data/budget.json` carry
  the new number.

## 2026-12-01 — One design: a picture-led hub, a numbers page, and reference matter folded (John Swanson decided the direction; mechanism by Claude, for John's review)

John reviewed four hub mockups and a restyled patents story on 1 December 2026. His standing
complaint was that the room read as cluttered and long, most of all on a phone. Measured that day
at 390px: the nineteen stories had a median of 3,070 words on screen over 19.9 phone screens, at
most 38 percent of it narrative, and every page sampled had grown at almost every round of
commits. Adding was gated and cutting was not.

**What the room is for** (John, 1 December 2026): a public scorecard for the polymer industry
told from public data; a public experiment in data journalism from free sources; and proof of how
PIC works, with sources and figures published so that others can check them (the Chain
register's records stay private, as decided on 2026-10-04; its rules are published).

John's decisions:

1. **The hub is picture-led** (mockup A): one lead finding with its chart, then each story as a
   card of chart picture, published headline, and one line of where and when.
2. **The numbers get their own page**, `key-figures/`: one row per story with its question, key
   figure, finding and basis. (The folder is not `numbers/` because the corrections log tags a
   page by its name in prose, and "numbers" is an ordinary word there.) It is the public scorecard for the industry. PIC's own performance
   scorecard (`scorecard/`) stays unlisted; publishing it is a separate decision.
3. **Story pages take the restyle**: white ground, at most five type sizes and four text colours,
   no capital-letter labels, and one filled box (the panel behind the opening chart).
4. **Reference matter is folded.** The methodology box is closed until opened, and a chart's notes
   show only what changes how the chart is read.
5. **The highlighted numbers are audited**, and so is the copy on every story, which reads too
   long on a phone.

Mechanism (Claude, for John's review):

- **`DESIGN.md` is the one design page**, and `_data/budget.json` holds its numbers: a target for
  each measure and a ceiling for each page. The ceiling is what the page measures today and may
  only go down. `tools/budget.mjs` fails a page over its ceiling.
- **Words are counted twice**: what a reader sees without opening anything, and everything in the
  page. Both are held, so text cut from view cannot pile up in a fold.
- **To add an element, remove one or record a decision here** and raise the number in the same
  change. This is the rule that was missing.
- **The targets of 900 words shown and 7 phone screens are provisional** until the patents worked
  example is reviewed. They come from a four-minute read.
- **The numbers page reads each story's own key figure** and fails on a story that marks none, so
  it cannot print a number its story does not.

Earlier decisions this reverses or moves, and where each job went:

- **"The index says who PIC is and who the room is for"** (2026-10-04). The hub's headline ("The
  polymer economy, with the working shown.") and standfirst are cut. The who-line moves, word for
  word, to the hub's foot.
- **"Three statuses, everywhere"** (2026-10-04). The three-word legend on the hub is cut. Status
  still shows on every page that is not Published, and a prototype's card says "Prototype".
- **"Corrections move below the headline finding, with a generated one-line summary"**
  (2026-10-04; placement 2026-10-05 and 2026-10-06). Unchanged on stories. On the hub the summary
  in the byline is cut; the record strip links the log.
- **"The hub card is the one source of each kicker"** and **"the kicker must equal the hub's
  question"** (both 2026-10-07). A card now shows the story's published headline, so the numbers
  page's Question column becomes the one source of each kicker, and `[kicker]` reads it there. A
  story's eyebrow keeps its question.
- **The hub's "Start with a question" links** (the kicker's other source, 2026-10-07) are cut.
  The lead finding and the first group of cards do that job.
- **Hub cards lose their question, answer line, paragraph and pills** (the geography labels of
  2026-10-04 and 2026-10-07). The hub writes no findings of its own; the claims that guarded card
  sentences retire with them, and each figure stays guarded on its story.
- **Scope chips, "Quote this", the glossary, the job-count table and "If you run a plant here"**
  (2026-10-07) are unchanged. The job-count table stays on the hub, at its foot.
- **On stories**: the label above each section heading is cut; the masthead's section label is
  cut and its data date moves to the byline, still labelled (2026-10-05); the methodology box is
  closed by default, with one line above it saying what is inside and how to report an error.
  "How this was made and checked" and what would prove the headline wrong (2026-10-04) are
  unchanged. The note saying which counties a page adds up moves from above the headline to
  the end of the opening: a page starts with its question.

Two ceilings in `_data/budget.json` rise with the build, both on words in the page. Chain rises by
7 for the key figure decision 2 requires of every story. Peers rises by 20 because its county note
moved from the masthead, where the check did not count it, into the page, where it does.

Held until PIC Marcom answers, with today's treatment kept meanwhile: a serif display face for
headlines; body text in brand charcoal (#585955) rather than #141A1C; and the colour mark on a
light masthead.

Fitness (proposed, for John to confirm): John is the first user, taking a row of the numbers page
into a board, funder or Marcom piece; non-use by 28 February 2027 is a finding.

## 2026-11-03 — PIC-18 replaces PIC-12 for federal-data pages (John Swanson)

- **The footprint is now PIC-18.** It is the NEO-SMART eighteen-county region: JobsOhio's Team NEO (14)
  plus Lake to River (4), per jobsohio.com/ohio-regional-network, read 2026-11-03. It contains PIC-12
  and adds Ashland, Columbiana, Erie, Huron, Richland and Tuscarawas. The reason is to align PIC with
  NEO-SMART and the JobsOhio working split.
- **All three repositories move together.** pic-geo carries the canonical definition (v1.1.0), this
  room re-vendors it, and the cluster-health dashboard switches too. Federal pages and the dashboard
  keep reconciling, which was the point of the 2026-08-14 decision this supersedes.
- **Pages are re-derived one at a time.** Until a page is, its data's `meta.footprint` still says
  PIC-12, and `footprintPending` puts a notice at the top of the page saying so. The notice disappears
  by itself when the data is rebuilt on PIC-18. Each re-derivation that moves a published number
  carries its dated correction, as always.
- **NEO-14 (vault pages) and PIC-12+2 (chain) are unchanged.** PIC-12 stays defined, so figures
  already published against it remain reproducible.
- **Known limit:** the PIC-18 ZIP crosswalk ships without a city list. That needs the EPA facility
  extract, so the patents page, which matches inventors by city, re-derives last.

## 2026-10-07 — W4 content: the short kicker, the plant box, and where a chip will not fit (Claude, for John's review)

- **The hub card is the one source of each kicker.** Every card leads with a short question
  (`<p class="kick">`, at most 40 characters) above its full question; the story's eyebrow and
  any "Start with a question" link must read the same words (verify_consistency.py [kicker]).
  Federal money's link now reads "How big is the Tech Hub award?".
- **"If you run a plant here"** is claims.json `plant`, one to three sentences rendered after
  the closer. Each names claims that exist on the page, and every figure in it must be stated
  by an automatically checked claim it names ([plant]; disclosure holds the rendered box).
- **A chip's year may come from its claim's source field**, and every year in the period counts:
  a claim sentence often omits the vintage its file carries, and claim text was not to change.
- **Where no chip fits, the scope says why.** Cluster health, federal money and timeline have no
  cold-open headroom, and the quote rule needs a scoped claim, so a scope may carry `unchipped`
  (the reason). It still binds the quote; disclosure prints the waiver on every run. No
  ceiling was raised; several hero figures on full pages carry no chip (listed in the PR).
- **The job-count link may sit after the passage that prints the total** where the total is not
  a hero figure (churn, wages) or the hero row is full (cluster health).

## 2026-10-07 — W4 reader comprehension: what readers get, and the shared template behind it (John Swanson decided the features; mechanism by Claude)

John's decisions, 7 October 2026:

1. **Scope chips.** A compact grey line under each headline number names its industry code,
   place, period and source: "NAICS 326 · Ohio · 2024 annual avg · BLS QCEW".
2. **"Quote this".** One board-safe sentence per story, scope built in, inside the
   How-we-checked / Cite box (collapsed; the first screen is unchanged).
3. **Titles.** The literary title stays the H1; the hub's question for the story is its eyebrow
   (kicker), e.g. "WHERE DOES OHIO RANK?" over "First In The Nation". The kicker must equal the
   hub's question.
4. **Job counts.** The hub's "Why the job counts differ" paragraph becomes a five-row table
   (Total | Industry | Year | Source | Story) generated from data; each story whose number is one
   of the five links to it at the foot of that number.
5. **Glossary.** One shared definitions file; each page renders a collapsed "Words on this page"
   block with only the terms it uses; peers' existing block migrates into it.
6. **"If you run a plant here".** Up to three sentences per story, each tied to a claim the page
   already checks; John reviews all of them in the content PR.

Rollout: PR 1 is the shared template, with peers as the worked example; PR 2 is per-story
content. Fitness is the 2026-10-04 entry's: John is the first user, citing a story in a board or
funder packet, and non-use by 31 December 2026 is a finding.

How the template implements them (Claude, for John's review):

- **Each piece is declared in data and opt-in per page; once a page opts in, the gates fail it
  when it is missing or disagrees.** Pages not yet opted in are listed as warnings by
  `verify_consistency.py`, so coverage is visible rather than assumed.
- **Scope lives on the claim** (`scope` in claims.json), and the chip is printed from it under
  the figure that names the claim (`PV.figures`, fifth field). The chip's year must be in the
  claim's sentence, and its industry and source in the claim's `source`.
- **The quote is bound to claims.** claims.json `quote` names the claims it rests on; every
  number in it must appear in one of their sentences or scopes, and it must carry the scope of
  one of them, so a retyped figure fails even while every claim passes.
- **The hub's question for a story** is its "Start with a question" link where it has one, and
  otherwise its card heading. The hub's static markup is the one source; a story's eyebrow
  carries `data-kicker` and `verify_consistency.py` holds it to those exact words. Most cards
  have only a long heading today, so the content PR either shortens them or accepts long kickers.
- **Blocks a reader needs without scripting ship as static HTML** (PR #54 review): the hub's
  job-count table and every "Words on this page" block are written into the page's own
  index.html by `_data/build/render_static.py`, between `pv:static` marker comments, from the
  same files the script reads; the script leaves them alone when present. `verify_consistency.py`
  `[static]` fails a region that is missing, empty or stale. A new page declares its glossary,
  adds the two marker lines and runs the script.
- **The job-count table comes from `_data/jobcounts.json`**, each row naming the story claim
  that prints its total; `index-headcount-key` still re-reads every total from its page's data
  file and binds each to its industry cell, and `[jobcounts]` ties each row's total, year and
  story to its clause of that claim and to the story's own claim. The table pans inside its own
  box on a phone. A story's link is required once its row is marked `linked`; peers is, and the
  other four follow in the content PR.
- **Definitions live in `_data/glossary.json`; page-specific sentences, and every figure, live
  in the page's `glossary.notes`**, where numbers must match that page's checked claims; the
  static block is page text, so the noun check reads it.
- **Peers' twelve-county figure moved from second to third in the hero row.** There its link to
  the table uses the free line beside the longer concentration note. In second place it pushed
  the first chart 21px past the page's cold-open ceiling. No ceiling was raised.

---

## 2026-10-05 — How the corrections log and summary lines implement D3 (Claude, for John's review)

- **The log is a page, `corrections/`, rendered at derive time** by
  `_data/build/derive_corrections.py` from `CORRECTIONS.md`, word for word, and held to it by
  `verify_consistency.py`. It is PUBLISHED with no hub card: apparatus, not a story, so it is not
  counted among the pieces or in the source register (`masthead.UNCARDED` names it and why).
- **"Corrections since publication" leaves out corrections made before a page was first
  published** (the scorecard and accountability before release, and the 17 August
  pre-publication review on collaboration and reach). They stay in the log.
- **No wording/figure split** (John, 2026-10-05): automatic wording/figure classification was
  wrong in both directions; the summary counts corrections and says whether the headline changed.
  **Headline changed** means the page's H1 changed, listed by hand and checked against the entries.
- **The summary sits in the how-we-checked box** (John, 2026-10-06): "N corrections since
  publication. Headline unchanged." (or the dates it changed), linking to the page's view of
  the log. Above the first chart, and then in the byline row, it cost pages their cold open.

---

## 2026-10-05 — A page's version date is git's, and every date carries a label (John Swanson approved the wording; mechanism proposed by Claude)

- **The byline's "Revised" and the "Cite as" version are one date** (the byline prints it short,
  "Revised 5 Oct 2026", so the byline row does not wrap; the cite keeps the full date): the author date of the newest
  non-merge commit touching the page's folder (a folder with uncommitted edits is dated today), so
  a merge re-dates nothing. `_data/build/stamp_cite.py` writes it, with the page's title and
  canonical URL, to `_data/cite.json`. That file is **generated, never committed**: `tools/bundle.mjs`
  regenerates it before every build and CI again right before the Pages upload (full-history
  checkout), so no contributor has a step to forget and a parallel PR cannot go stale.
  `tools/disclosure.mjs` checks each rendered page against the file of the same run. Shared code in
  `_shared/` does not revise a page: the date says when the page's own files changed.
- **The box copies its byline's model-credit clauses verbatim**, so each model keeps the role the
  byline gives it (Codex "updated the federal context" on accountability and scorecard, not the
  analysis); the gate compares role-and-model pairs.
- **"Newest data retrieved" means the newest retrieval anywhere in the page's data**, nested ones
  included (`masthead.newest_date`): funding map's USAspending check and cost-scissors' CPI pull
  were newer than the dates their mastheads showed. A register's own cutoff stays labelled
  separately where the page shows it. **The citation names both authors**: "Swanson, J., Polymer Industry Cluster (year)",
  and CITATION.cff lists John Swanson (person) and the Polymer Industry Cluster (entity) (John
  Swanson, 5 October 2026).
- **The canonical URL is CITATION.cff's url plus the page folder**; the hub cites the room at the
  root.
- **Every date says what it dates.** The masthead's "Data as of" became "Newest data retrieved", in
  words. A byline month that dated the page was removed in favour of "Revised"; a byline month
  that dated the data stayed, labelled "retrieved" (location quotient, occupations) or "newest
  vintage" (revisions); funding map's "Figures as of" was already labelled.
- **The box says how many sentences a person checked by hand.** "Every numbered sentence is re-run
  against the data it ships with" is not true of a page with manual claims, so on those pages it
  adds "except N that rest on a document read by a person".

## 2026-10-04 — Responses to the three external reviews (John Swanson)

Three independent reviews of the published site (4–5 October 2026) were triaged into errors,
accessibility fixes, trust features, reader-comprehension work and owner decisions.

- **NEO-14 means the vault set only.** The fourteen counties the GAC-PIC vault tags companies
  against keep the name NEO-14 (canonical in pic-geo). Chain's footprint, PIC-12 plus Columbiana
  and Tuscarawas, is renamed **PIC-12+2**. Two sets under one name made the counties unknowable.
- **The PIC-12/NEO-14 difference is stated in both directions** (pic-geo v1.0.1): they share ten
  counties; NEO-14 adds Crawford, Huron, Richland and Tuscarawas and leaves out Ashtabula and
  Trumbull. Fixed in pic-geo first, then re-vendored, per the vendored-copy rule.
- **Three statuses, everywhere:** PUBLISHED, PROTOTYPE (chain, reach, collaboration) and
  INTERNAL (scorecard, accountability). Status shows on the page itself, not only on the index.
- **Unlisted pages stay public with banners.** Scorecard and accountability remain deployed and
  linked from the sources page, labelled INTERNAL; unlisting is not access control.
- **Corrections move below the headline finding**, with a generated one-line summary at the top
  of the page saying how many corrections there are, of what kind, and whether the headline moved.
- **The byline keeps its model credits**, and a short "How this was made and checked" box with a
  "Cite as" line sits beside it on every page.
- **Falsifiability is shown on the page** through a plain-language `breaks_if` field on each
  story's hero claim; `falsified_if` stays the precise internal condition.
- **The index says who PIC is and who the room is for**: an initiative of the Greater Akron
  Chamber, written for people who run, fund or site polymer operations in Northeast Ohio.
- **PIC Open is fixed on both sides**: its count and "help" wording in that repository, and the
  index link here relabelled.
- **Chain publishes a register methodology summary** (sources, inclusion rules, refresh); the
  records stay private.
- **Prototypes count toward county coverage**, marked as prototypes, and the rule is stated at
  the control.
- **Fitness:** the first user of the reader features (status banners, cite-as, breaks-if, scope
  chips) is John Swanson, citing a story in a board or funder packet. If none has been used that
  way by **31 December 2026**, that non-use is a finding, recorded here.

## 2026-12-02 — Corrections sit in the page footer (John Swanson)

This replaces the 4 October 2026 placement in “Corrections move below the headline finding.”
Each story puts its dated notes first in the footer. Each note keeps its opening sentence in
view and its “What changed” fold with it. The summary line and the corrections log keep their roles.

## 2026-12-02 — One left edge on story pages (John Swanson)

This replaces the centred-chart rule in “A story page.” Above the phone breakpoint the
masthead, text, chart and footer start at one edge. The wrap sets the text width at 678 px.
Only a chart may extend to the right, up to 980 px. Narrow charts use the text width.

## 2026-12-02 — Compare shipment value in the freight zone

The owner chose the survey’s dollar totals for the headline. Shipments within the zone count on both sides. Show both survey ranges and no interval for their difference. Use the broader freight model to compare gaps on boundary-crossing US legs and by true shipment end. Weight supports no heavier direction. Value per ton is a ratio with no published error. Compare domestic partners only, keeping their published zone labels, values and weights. Give foreign-trade legs as totals. Both sources pool resin and products made from it.

Use the Cleveland–Akron–Canton freight zone for 2022 only. It covers thirteen of the cluster’s eighteen counties plus Carroll. Employment bounds describe coverage but cannot assign freight to a county. The first reader is the owner. On 31 January 2027, record non-use here if the owner has not used the page.

## 2026-12-02 — A new story may lift the hub's and Key figures' ceilings by its own card and row (John Swanson)

The hub and the Key figures page each gain one card or one row when a story is added, so their word ceilings, set on 1 December for 19 stories, cannot hold. A pull request that adds a story may raise the hub's words-total ceiling and the Key figures words ceiling by the length of the new card and the new row, and by no more. Each raise is a row under `raises` in `_data/budget.json` that cites this entry. The screens ceilings do not move, and no other page's ceiling moves this way. First use: the freight story (hub 469 to 487 words; Key figures 740 to 742).

## 2026-12-02 — A table is a figure (controller's reading, owner to confirm at merge)

This extends the one-left-edge ruling to tables. A table that fits the text column stays there.
A table that needs more space takes the full figure width from the same edge. It may scroll
horizontally once it reaches that width. Its fold link and source line keep the text width.

## 2026-12-02 — Compare value added per production-worker hour at Ohio’s industry mix

The owner chose both 2022 dollar figures for the headline, $110 in Ohio and $118 for the same mix nationally. Use six-digit industries and the state’s production hours. The US benchmark includes Ohio. Keep the coarser comparison and value added per employee in the method box. Count all ten large states, bounding any missing hours from the published total. This replaces ranking only states with complete industry detail. Ohio falls in the lower half in both censuses. Close ranks carry no published error.

Use establishment totals and Census definitions of value added, payroll employment and production hours. Leave withheld cells blank. Show where Ohio’s hours fall and leave the cause open. The desk’s finding breaks if either shortfall falls below 5% or Ohio reaches the top half on the six-digit measure. The first reader is the owner. Record non-use here on 31 January 2027 if the owner has not used the story.

## 2026-12-02 — Publish the questions set aside

The Polymer Industry Cluster lists 15 questions that remain open. Each entry identifies what the desk checked, where the evidence stops and what could answer the question. A source that answers it earns a dated note. The hub links to this reference page alongside the corrections log.

The two words of the new reference link raise the hub’s total word ceiling from 515 to 517 under the 2 December rule for new hub entries. First use is by the owner, with a usage check due 31 January 2027.

## 2026-12-03 — Link the text version when the entries live in a data file

Readers with JavaScript off can still read entries that live in a data file. A page may link to that file as its text version. The notice must say “need JavaScript” and label the link as the text version. The check resolves the link from the page and requires a file in the repository that parses as JSON and contains at least one entry. Pages that print the figures below the notice keep the existing wording.

## 2026-12-03 — Describe what the checks read

Name the data files that the assertions test and the site-wide scope of each record’s filters. On Sources, distinguish licence coverage from filled registry fields and identify the geography and files behind the worked examples. The new correction summary brings Value per worker to 1,458 total words, seven above its former ceiling.

The figure-and-noun check reads the no-script article text. It skips the marked correction summary because the count there refers to log entries. The consistency check verifies those entries. The revision date and the rest of the article stay in the noun check.

## 2026-12-03 — Test the cluster’s Ohio GDP citation

Publish the citation check on the cluster’s own scorecard. The June 2019 report supports the employee count and counts workplaces. Its Ohio GDP and manufacturing value-added figures cover different industries and years. Keep the separate revenue estimate in its own section. The documents give no basis for linking the two figures. Use the report’s printed GDP figure and date the later federal release. The new story adds a chart card to the hub and a row to Key figures. The first reader is the owner. Check for non-use on 31 January 2027.

The hub dates the state’s products GDP and says the cluster gave no year for its claim. Those four extra words take the hub’s total word ceiling from 542 to 546. Each value-added bar names the industries it covers.

The 2012 value-added label includes synthetic rubber. Table A3 counts it within industry 32521. The complete scope brings the page to 492 words shown and 1,146 total.

## 2026-12-03 — Count Defense awards across all research fields

Use the recipient’s recorded state and all SBIR and STTR awards for 2020–23. Check the Ohio–US gap by dollars, by year and after removing the five Ohio firms with the most awards. Rank states only. The polymer screen supports two observed shares and no claim about a difference beyond these awards. The first reader is the owner. Record non-use here on 31 January 2027 if the owner has not used the story.

The Defense story adds 28 words to the hub card list and 44 to Key figures. The hub’s total word ceiling rises from 546 to 574 and the Key figures ceiling for words shown rises from 834 to 878.

## 2026-12-03 — Credit each named script for its role

Source rows declare one role per script in list order. Both source displays use those roles.
A fetch credit requires a network call in the script or a called helper. A local read or
document check can share a source with a fetch and keeps its own credit.

The check follows a helper’s default arguments. It does not follow a callback the caller
passes in or test that a script labelled local or check makes no request. A follow-up is
tracked.

## 2026-12-03 — State which records describe companies and people (John Swanson)

John chose “Name the exception.” The method statement says that Chain uses the cluster’s own company records for its company descriptions. It says that the site describes the people it names from public records and that none was offered a right of reply. The words add to the folded methods text. The table gives the measured total-word ceilings for pages the statement put over budget.

| Page | Previous ceiling | New ceiling |
|---|---:|---:|
| chain | 3831 | 3839 |
| churn | 5163 | 5171 |
| cluster-health | 8298 | 8310 |
| collaboration | 2120 | 2128 |
| cost-scissors | 3281 | 3292 |
| defense-awards | 1096 | 1117 |
| federal-money | 7791 | 7802 |
| forty-billion | 1146 | 1167 |
| freight | 1710 | 1718 |
| funding-map | 3184 | 3192 |
| laborshed | 3434 | 3442 |
| location-quotient | 3650 | 3659 |
| occupations | 5847 | 5856 |
| patents | 2154 | 2162 |
| peers | 4899 | 4908 |
| reach | 2497 | 2505 |
| realwage | 4073 | 4082 |
| revisions | 4530 | 4538 |
| timeline | 5155 | 5163 |
| value-per-worker | 1418 | 1426 |
| wages | 4552 | 4561 |

The Open Data Commons Attribution License requires credit for the Urban Institute portal sources. Atlas and Programs show that credit in the existing attribution block. Each page prints the shared IPEDS completions credit once. The measured ceilings for this required text are below.

| Page | Measure | Previous ceiling | New ceiling |
|---|---|---:|---:|
| atlas | words_total | 5921 | 5976 |
| programs | words_total | 4439 | 4475 |
| programs | words_shown | 1262 | 1287 |
| programs | screens | 12.2 | 12.3 |

Dating the scheduled events lowers the Timeline’s measured total to 5,162 words.

| Page | Previous ceiling | New ceiling |
|---|---:|---:|
| timeline | 5155 | 5162 |

Review found three errors in the source description. The Timeline names at least 33 people, seven pages use records the cluster holds, and the Timeline’s staff rows have no public link of their own. On 3 December John chose “Short and general,” superseding “Name the exception.” The new wording reads: “Organisations and the people named here are described from public records and from records the cluster holds. Each page’s source list says which. None has been offered a right of reply.”

The folded method statement and separate portal credits set the final measured ceilings below. Programs prints a separate citation for each census. The reference page Unanswered gains three length ceilings.

| Page | Measure | Previous ceiling | Measured ceiling |
|---|---|---:|---:|
| atlas | screens | 10 | 7.5 |
| atlas | words_shown | 900 | 890 |
| atlas | words_total | 5921 | 5976 |
| chain | words_total | 3831 | 3824 |
| churn | words_total | 5163 | 5156 |
| cluster-health | words_total | 8298 | 8295 |
| collaboration | words_total | 2120 | 2113 |
| cost-scissors | words_total | 3281 | 3277 |
| defense-awards | words_total | 1096 | 1102 |
| federal-money | words_total | 7791 | 7787 |
| forty-billion | words_total | 1146 | 1152 |
| freight | words_total | 1710 | 1703 |
| funding-map | words_total | 3184 | 3177 |
| laborshed | words_total | 3434 | 3427 |
| location-quotient | words_total | 3650 | 3644 |
| occupations | words_total | 5847 | 5841 |
| patents | words_total | 2154 | 2147 |
| peers | words_total | 4899 | 4893 |
| programs | screens | 12.2 | 12.5 |
| programs | words_shown | 1262 | 1330 |
| programs | words_total | 4439 | 4503 |
| reach | words_total | 2497 | 2490 |
| realwage | words_total | 4073 | 4067 |
| revisions | words_total | 4530 | 4523 |
| timeline | words_total | 5155 | 5147 |
| unanswered | screens | — | 4.4 |
| unanswered | words_shown | — | 525 |
| unanswered | words_total | — | 2276 |
| value-per-worker | words_total | 1418 | 1411 |
| wages | words_total | 4552 | 4546 |

Naming the holder of the company records brings Chain to 3,832 total words.

| Page | Measure | Previous ceiling | Measured ceiling |
|---|---|---:|---:|
| chain | words_total | 3831 | 3832 |

## 2026-12-04 — Give the Programs year correction room

The Programs page explains which annual counts came from the mirror and which came from the federal file. It also states which per-program figures still lack 2022. The measured ceilings rise from 1,330 to 1,363 words shown and from 4,503 to 4,525 words total.

## 2026-12-04 — Date the PIC-12 glossary definition

The definition gives the end date of the twelve-county footprint. Seven story pages need nine more words each in their total-word ceilings for the closed glossary. Sources has room within its existing limits.

## 2026-12-04 — Add capital spending to Value per Worker

Use a section on Value per Worker, as the owner chose. Ohio spent less per employee than its US benchmark in 2022 at Ohio’s six-digit employment mix. The section gives both census years since the 2017 result points the other way at six digits. The owner is the first reader. Record non-use on 31 January 2027.

The measured total-word ceiling rises from 1,411 to 1,662 to cover the section and its method. The other measured ceilings are 703 words shown, 32 standfirst words, 5.5 phone screens and four type sizes.

## 2026-12-04 — Add Ohio gas price coverage to Cost Scissors

The owner chose a section on Cost Scissors. The section compares the share of industrial gas deliveries Ohio’s published price covers with the U.S. share. Stop publication if the latest annual year is other than 2025 or the Ohio share rounds to 2% or more. The owner is the first reader. Check for non-use on 31 January 2027.

The section adds 69 words shown on a phone. The page’s measured ceilings rise from 1,037 to 1,106 words shown and from 3,277 to 3,503 words total. The phone screen ceiling falls from 10 to 9.9.

## 2026-12-04 — Fail a source-trace check that inspects nothing

The owner requires at least one inspected source on every page with credits. The Questions page is a reading list. Its entries name sources even where no lookup ran, so its own test checks its credits. The source-trace gate requires that test file and still checks for uncredited inputs.

Named runs check registry keys, report the two registry waivers and fail unknown names or flags. Pages with credits fail if they have no searchable data or claims or no fingerprint sets. Pages without credits say so. The gate reports inspected and credited pairs, reading-list credits and sources without sets. An unnamed run fails when no page credits a source.

Seven new sets cover nine pairs. Eight sources still lack sets across eleven pairs outside the reading list. Those are a follow-up. The first user is the controller of the next page lane. Check for non-use on 31 January 2027.

## 2026-12-04 — Hub cards link to the source credits

On 4 December 2026 the owner exempted story cards on the hub from naming the data agency. A card links to its story, where every source is credited. It shows a picture, the headline, and a place and period.

## 2026-12-04 — Correct the WTI crude oil unit and source credit

FRED gives the WTI crude oil spot price in dollars per barrel. The source note distinguishes that price from the five producer price indexes, and Cost Scissors credits FRED for crude oil. FRED builds that series (WTISPLC) from two others; since August 2013 it carries the U.S. Energy Information Administration's price (FRED's notes for WTISPLC and MCOILWTICO, read 4 December 2026), and the page plots 2015 onward. So the dated note says where the page reads the price and does not call the earlier credit to that agency false. The owner is the first reader. Check for non-use on 31 January 2027.

The measured ceilings rise on Cost Scissors from 9.9 to 10.2 phone screens, from 1,106 to 1,116 words shown, and from 3,580 to 3,611 words total. Cluster health goes from 8,304 to 8,320 words total, and Revisions from 4,523 to 4,539.

## 2026-12-05 — Add exports per polymer job to Value per Worker

Use the ten states with the most polymer jobs in 2024 for every year from 2021 through 2025. The jobs come from the Bureau of Labor Statistics. The section reports the Census Bureau’s state of origin of movement and keeps the export comparison beside the two Economic Census measures. The owner is the first reader. Check for non-use on 31 January 2027.

The measured ceilings rise from 5.5 to 6.2 phone screens, from 703 to 803 words shown, and from 1,662 to 2,953 words total. The total includes the state figures and the two new source credits.

The shared employment source note adds 56 folded words to six pages with total-word ceilings. Cluster health rises from 8,385 to 8,441, Location quotient from 3,752 to 3,808, Occupations from 5,917 to 5,973, Peers from 4,980 to 5,036, Real wage from 4,143 to 4,199, and Wages from 4,631 to 4,687.

## 2026-12-05 — Count polymer grants by inventor address

The owner chose a section on US grants with a current C08 class in the Q4 2025 PatentsView release. The lower share counts grants with all inventor addresses abroad. The upper share adds grants that have no known US inventor address and lack a country or inventor link. Use all US grants and US utility grants outside C08 as the 2025 comparisons. The application address correction names the series that use inventor correspondence addresses. Every grant count leaves out rows that PatentsView marks as withdrawn. That mark and the patent office’s own list of withdrawn numbers disagree on five patent numbers that affect the counts. The counts keep PatentsView’s mark, and the method fold says what the office’s list dated 1 December 2026 would change. The owner is the first reader. Check for non-use on 31 January 2027.

The Patents ceilings for words shown and words total rise from 900 to 930 and from 2,147 to 2,735. The page measures 7.2 phone screens, 32 standfirst words, four type sizes and three text colours. The Sources total-word ceiling is 25,882.

## 2026-12-05 — Rank Ohio in plastics products on Peers

Use 2024, as the owner chose. The section compares private plastics product jobs
across the 50 states. Use the national total to bound the jobs in the six withheld
counts. The owner is the first reader. Check for non-use on 31 January 2027.

A sentence that is true until a new section ships changes with that section as a plain revision; a correction note is for a statement that was false as published.
This applies to the two statements about disclosed areas in the method fold. The old NAICS 326 entry was false as published, because the page also prints a paint reading, so its change carries a dated note. The source fold dates the chart files and the plastics-only file apart.

Peers gains 22 shown words and reaches 915, against a ceiling of 900. The owner
will decide that raise at merge. The section, method and source credit raise
its total-word ceiling from 5,036 to 5,206. The dated note takes
its phone-screen ceiling from 9 to 9.4, which the owner will also decide at merge. The shared source credit adds 44
folded words on the other QCEW stories with total-word ceilings, and on the source guide.

| Page | Old total ceiling | Measured total ceiling |
|---|---:|---:|
| cluster-health | 8,441 | 8,485 |
| location-quotient | 3,808 | 3,852 |
| occupations | 5,973 | 6,017 |
| realwage | 4,199 | 4,243 |
| value-per-worker | 2,953 | 2,997 |
| wages | 4,687 | 4,731 |
| sources | 25,882 | 25,926 |

## 2026-12-11 — One standard for every story with a pitch record

The owner set one check that every story with a completed pitch must pass. A story leaves `_data/pitch-pending.json` only by passing it. `tools/standard.mjs` runs the check, and `tools/pitch.mjs` runs it on every story on the pitch roster that is off the list. The roster is the 24 carded stories plus Scorecard and Accountability. A page fails when:

- it has no closer whose lead differs from the h1, or no "If you run a plant here" box directly after the closer;
- it has other than one visible standfirst, or the standfirst runs over 35 words. One count, `tools/_words.mjs`, serves this check and `tools/budget.mjs`: the joined text split on spaces. Pending pages keep their own budget rows;
- the first chart (`tools/coldopen.mjs`'s test) is not in the opening, or the first screen at 390 by 844 shows less than 200 px of its content box, or less than all of it when the chart is shorter, or no painted data mark in that part. The owner ruled on 12 December: the whole chart, or 200 px if it is taller (spec 2b). A chart is not stretched to pass;
- its key figure is a tile although the standfirst states that quantity.

This ruling replaces the compulsory visible key figure tile of 9 December. Every listed story still has one verified key figure. When the standfirst states it, the tile goes, and the value, label and claim live in `claims.json` as `key_figure`. `tools/shots.mjs` reads it from there for the hub card and the Key figures row, and `tools/disclosure.mjs` and `tools/onestyle.mjs` accept it. `tools/_keyfigure.mjs` decides whether a standfirst states a figure. It compares the same quantity with its sign, currency, unit and any ratio, and accepts spellings the data declares in `also_printed_as`. The editor settles cases it cannot read, such as a shown tile repeated in words. A gate cannot judge whether the standfirst keeps the claim's limits, whether the closer answers the question, or whether the plant point is useful; the review does. Freight was the only page with a pitch record on 11 December. The 25 rewrites must meet the standard when they come off the pending list, one at a time.

One budget ceiling rises with this change (owner, 12 December). Freight's total words rise from 1,512 to 1,642: the partner tables are now in the page itself, and the page now says how trips inside the zone count and how the margins were tested. Defense awards and Cost Scissors stay at their ceilings. Defense awards' charts sit closer together to make room for its corrections footer, and Cost Scissors' key keeps May on Ohio power's last reading in fewer words.

## 2026-12-11 — One template pass from the UI review

A review against Upshot, Silver Bulletin and The Pudding pages found template faults a
reader notices on a phone. They are fixed once in `_shared/` and written into `DESIGN.md`,
which the rewrite lanes follow.

- One white masthead on every page. The mark and the name are one link home; "All stories"
  and "Key figures" sit beside it. A mark that did nothing when clicked, and a scorecard no
  first screen mentioned, were the faults.
- "All stories" lands at the top of the four features, so all 24 stories follow in order
  and none is listed twice (controller ruling: no ceiling rises).
- Read next is generated for every story from the hub's order: the next story in its group
  and the first story of the next group. Every story is now reachable; before, every branch
  from the four features reached 11 of 24. Each link is the target's question.
- Under the first chart: source, then "This finding breaks if", then the chart's table, so
  an opened table cannot push the condition or the source out of sight.
- Tables lose the 420 px minimum and open a long table on its first ten rows. The rest are
  hidden whole by their place, so a sort shows a new first ten; a filter shows every match and
  clearing it restores the reader's choice (PR review, 12 December 2026). A pinned row label
  was tried and dropped (owner, 12 December 2026): column widths follow the visible rows, so
  after a sort or a late render the pinned cell covered digits. Keeping the label in view on a
  phone is a follow-up.
- "Words on this page", "What would prove this page wrong" and the methodology are one run
  of compact rows; the strong rule is the closer's. The challenge opens on the specific
  tests. The methodology keeps its order, since "Reproduce this" spells out the terms the limits use.
- The credit gives the date and the control their own line, and the control is named for
  both checks and citation. Disclosure summaries are 44 px tall on phones.

## 2026-12-13 — The short shape for new pages

The owner ruled after the Laborshed pilot passed its fact-check and a cold read on a phone.
New pages, and pages dropped from a batch, use the short shape: one question for one reader,
an opening chart, a few short sections each with a chart, a closer and the plant box. Detail
the page no longer prints stays one tap away in a readable table or a download. A link to
data files in the repository does not count, because a reader cannot read them there.
Laborshed is the first page built this way: about 1,500 words where it had about 3,400, and
its county-to-county counts are a CSV download on the page. `DESIGN.md` ("Every number
stays") carries the rule.

## 2026-12-13 — Laborshed's peer comparison is retired, not republished

Laborshed no longer offers the results of its comparison with counties in other metros: the
397 peer county values, the share of them under 70 percent, and the metro and region results.
Their basis does not hold together. The 73 peer metros contain at most 394 counties, not 397,
and counties were filtered at 8,000 workplace jobs while metros were filtered at 60,000
resident jobs. These are the faults that took the comparison off the page, so offering the
same results as a download would repeat them. The page's other retired figures stay one tap
away in its CSV downloads. The twelve counties' percentiles are kept, with their basis named,
pending the owner's call.

## 2026-12-13 — Laborshed's county percentiles leave the download (the owner)

The twelve counties' percentiles ranked each county against the peer counties of the retired
comparison, so they carried that comparison's basis faults (see the entry of the same date,
"Laborshed's peer comparison is retired, not republished"). The owner ruled to drop them. The
Totals CSV no longer has the twelve percentile rows. The county in-state shares stay. The page
still loads `laborshed/data/bench.json`; the owner has not ruled on that file. No corrections
note: each percentile row named its basis, so nothing printed was false.

## 2026-12-13 — Cluster Health in the short shape

Cluster Health now answers one question for an economic-development director: was the
twelve counties' plastics and rubber job loss since 2022 local or national? It keeps its
three jobs-and-workplaces charts. The five-measure view (standing and movement charts, five
tiles, the stat band) leaves the page; its two tables stay, and every other figure it printed
is in a CSV the page offers, one figure per row with its sentence and that figure's own source, period, place and unit. No
figure was withdrawn. The page says "fewer jobs per workplace, not fewer workplaces" rather
than "not closures", because the workplace count is net and openings and closures can offset.
The kicker is now "Local slide or national one?".

## 2026-12-13 — Atlas in the short shape

Atlas is the third page cut to the short shape, on the owner's word of 13 December ("three
longest, now"). Its one reader is a recruiter at a Northeast Ohio plant choosing which
colleges to recruit polymer graduates from. The page keeps its headline, the opening chart of
the twelve largest records, the 2023 strip and the map, and adds a section that says what the
record misses: teaching filed under other codes. The kicker now asks where polymer credentials
were earned, because the old one ("Where can you learn polymer science?") read as a full list
of where to learn. The 147-row register and the map's institution picker are now a records
CSV on the page, and the counts from the two cut folds a totals CSV. No number was withdrawn.

## 2026-12-13 — Federal Money asks about the grants, and its key figure follows

Federal Money now uses the short shape for one reader: a Northeast Ohio board member weighing
the Tech Hub awards against the region's recurring federal contracts. The page asks how big the
grants are, so its key figure is the answer, 1.2 years of the fiscal 2019–2025 average, and no
longer the $41.4 million average itself; a question about the grants should not show a yearly
contract figure. The standfirst states 1.2 years, so the tile goes and the figure lives in
`claims.json` under the same claim. The 193 recipients, the 73 contracts of $500,000 or more,
the grants and the figures the longer page printed are CSV downloads on the page. No figure was
withdrawn.

## 2026-12-13 — Laborshed downloads carry five subtotal rows

The "From outside the twelve" download gains four rows of kind subtotal: the 12 rows with a county
code and no place name (31,433 jobs in 2022), the four largest adjacent rows (36,913), the four
largest distant rows (50,248) and the three group rows added together (208,338, which is 2,552
short of the 210,890 jobs held from outside). The "Totals" download gains Ohio residents living
beyond the twelve: 178,263 jobs, 10.5% of the 1,702,542 jobs held by Ohio residents, found as
1,702,542 less 1,524,279. Each row names the rows it adds or subtracts. Subtotal rows sum the 2022 column only and leave the 2019, change and change (%) cells empty. Subtotal rows are not part
of any group row. No prose, chart or data file changed.

## 2026-12-13 — Funding Map in the short shape

Funding Map now answers one question for a plant owner, startup founder or partner: how much of
the $85.3M signed is still open, and which line to watch. It keeps its headline and the
four-bar reconciliation, adds a short section on the two Ohio lines that hold the $6.17M not
yet named, and keeps the routes chart and the strip of 21 recipients. The money-flow diagram
(3.8 phone screens, about 30 buttons), its finder and detail panel go: every figure they
printed is in the award table, which now shows all 19 rows, or in two CSVs, one per award line
and one of the 21 recipient totals the finder printed, each row with its source, period, place
and unit. The table's show-ten control was a fold and goes. No figure was withdrawn.

## 2026-12-13 — The one-tap check runs before fact-check

Run the one-tap review gate by hand against the revision the rewrite started
from. It checks that numbers the old page printed stay on the page, appear in
a table or download the page offers, or have a dated withdrawal. Each page's
withdrawal list cites the decision for each number. The gate builds both
revisions from Git and leaves its reports in the review checkout. Fact-check
still has to examine new cells and what each matched number means.

## 2026-12-14 — Occupations' middle-band record works from the dollars, as the page does

The pay chart's middle band reads "Akron 7% under the nation · Cleveland level". Its record,
`occ-mid-band-note`, said 6% under (0.94) and passed. The record took the median of the stored
`median_vs_us` field, which is already rounded to thousandths (0.935), and rounded that again. The
page divides each metro wage by the national wage, takes the median of the six unrounded ratios
(0.93497) and rounds once. The record now does the same, and it fails if the stored field stands in
for the dollars. It also fails if either metro has fewer than six in-between wages. The degree and
high-school bands read `ratio_by_metro` on the page and in their records, and it matches the dollars
at the printed precision in all four metros. No published sentence or number changed, so there is no
correction note.

## 2026-12-14 — A one-tap withdrawal list is checked against the recorded page, not only the run's base

Laborshed's list was written against base 4f1f213. A run from a newer base, where some listed
numbers had already left the page, stopped as UNINSPECTABLE, because every listed number had to be
on the run's base. A listed number must now be on the run's base or on the recorded page the list
was written against (the frozen dump in `_data/numbers-frozen/`). A number on neither is a typo and
still fails the run. The report says how many listed entries the run's base no longer holds. The
old rule also stopped a stale list from excusing a number the page now means differently, and the
"stale default list" selftest case held it; this entry replaces that rule and that case. A base that
still holds a listed number now has it excused, so read the WITHDRAWN rows' base text in
`report.tsv`. No published sentence or number changed, so there is no correction note.

## 2026-12-14 — Pre-flight fails a text-gate fixture whose injection changes no printed text

On 13 December a fixture's anchor ("FY2026 was partial when retrieved and is left out") survived a
rewrite only inside the inlined `health.json`. Pre-flight said OK, because the injection changed
bytes. The style gate reads printed text, so it passed the injected page, and CI called the
fixture broken. For the gates in `TEXT_GATES` (`tools/onetap-preflight.mjs`), pre-flight now
renders the page before and after the injection, at 1440 and 390 px, and fails a fixture that
changes bytes but not text. A page whose injection stops it rendering counts as changed. A fixture
that a text gate reads for another reason, such as a link address, says so with `unrendered: "<why>"`;
three style fixtures do. Layout and behaviour gates are not listed. No published sentence or number
changed, so there is no correction note.
