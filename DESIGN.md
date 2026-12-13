# Design

How a page in this room is laid out, and what it may not grow into. One page, on purpose.
The reasons are in `DECISIONS.md` (1 and 9 December 2026). The numbers are in `_data/budget.json`,
and `tools/budget.mjs` holds every page to them.

## What the room is for

1. **A public scorecard for the polymer industry in Northeast Ohio**, told from public data.
2. **A public experiment**: what careful data journalism from free sources can show.
3. **Proof of how PIC works.** Sources, filters and corrections are published, so anyone can
   check a figure or rebuild it for another region. One page rests on records PIC cannot
   publish, the Chain story's company register; it says so and publishes the rules that admit
   a record.

A page serves a reader on a phone first. If it reads long there, it is long.

## Three kinds of page

| Page | Job | Shape |
|---|---|---|
| **Hub** (`index/`) | Show what is here and let a reader pick | One lead finding with its chart, then every story as a card: chart picture, published headline, one line of where and when |
| **Story** | Make one finding and show the working | Opening, sections, closer; reference matter folded |
| **Key figures** (`key-figures/`) | The scorecard: one figure per story | One table: question, figure, finding, basis |

`sources/`, `corrections/` and the two unlisted pages, `scorecard/` and `accountability/`, are
reference pages. They follow the type and colour rules below and are exempt from the length budget.

## The hub

- **Order:** masthead; lead finding (headline, one sentence, chart); the county control; story
  cards in their groups; the record strip (corrections, sources, how a sentence is checked);
  the foot (who PIC is, byline, job-count note).
- **A card is three things:** the picture of the story's first chart, the story's published
  headline word for word, and one line of where and when. A prototype says "Prototype" in that
  line. No question, no answer line, no paragraph, no pills.
- **"All stories" lands on the four features** (`#alltitle`, the top of the list), so all 24
  stories follow in reading order with the county picker between the features and the groups.
  No story is listed twice.
- **The masthead and foot carry the way around**: Key figures in the masthead; who PIC is, how
  to report an error, and the corrections log in the foot. Key figures ends with "All stories".
- **The hub writes no findings of its own.** Every word on a card comes from its story, so the
  hub cannot disagree with a page.
- Pictures are made from the live charts by `tools/shots.mjs`, and a check fails a picture
  older than its chart.

## A story page

The 9 December design (`DECISIONS.md`, 9 and 11 December 2026). There is one layout: every page
but the hub takes it. The reference pages and Key figures take its type and column, not the story
structure below. The gates hold a page by its kind, named by slug in `tools/_mode.mjs`.

**Shown, in this order**

1. Masthead: one white bar. The colour PIC mark and the name are one link home; "All stories"
   and "Key figures" sit beside it on every page. A status flag if the page is not Published.
2. Opening, on white: the question (one line), a headline of at most eight words, a standfirst of
   at most 35 words that carries the precise claim and its limits (a page still on
   `_data/pitch-pending.json` keeps its budget row), and the credit (below).
3. The opening chart: the story's best chart. No dark panel and no number tiles above it. On a
   390 x 844 screen, with the fonts loaded, its drawn marks show on the first screen: the whole
   chart, or at least 200 px of it when it is taller. The chart is never stretched to pass.
   Cut words above it first: repeated figures, then introductory lines.
4. The one key figure, marked `.figv.key` with its scope chip, below the opening chart, unless the
   standfirst already states that quantity. Then the tile goes and the figure lives in the page's
   `claims.json` as `key_figure: {value, label, claim}`, so the hub card and Key figures row still
   read it. `tools/_keyfigure.mjs` holds the rule. A shown key figure takes the text measure.
5. Three or four sections (`section.beat`), each with a heading that states a finding, a lede, one
   chart that answers a new question, and the body.
6. A chart unit, in this order: title, one line on how to read it, the chart, the source line,
   any sentence that changes how the chart is read, then the chart's table and other folds. Under
   the opening chart, "This finding breaks if" comes after the source line and before the table,
   so opening the table never pushes the condition off the screen.
7. What would prove the headline wrong, in a closed fold.
8. The closer, and "If you run a plant here". The footer: the newest correction shown, earlier
   ones under "Earlier corrections", then Read next.

**One job per element** (11 December 2026). The opening question, the headline and the first
chart's title, plotted measure, comparison and "This finding breaks if" all test the same claim:
a first chart that plots counts under a claim about a rate is the wrong first chart. In a
section, the heading states the result, the lede says why it matters or qualifies it, and the
chart's reading line gives units or how to read it; none repeats another. A worked example or a
second comparison goes after the chart. A reader who starts at a section heading on a phone sees
the marks its lede describes without scrolling past more than the heading, lede and title.

**The credit** is one line where it fits: byline, AI credit, "Revised <date>", and one control,
"Checks and citation", that holds the checks, the corrections count and "Cite as".
Each role wraps as a unit and the date never breaks. On a narrow screen the date and the control
start their own line.

**Charts on a phone** (11 December 2026)

- A text alternative (the SVG title or alt text, and the table) gives the same periods, units and
  comparison as the drawing, names a sample (such as January-only years) where the closed table
  summary can be read, and never names an orientation the chart changes with the width. A chart
  that a table cannot follow links its source series or calculation instead. No new number: the
  table carries figures the page already prints.
- A ranked chart keeps a scale or a direct value within sight of each row. Start with the rows
  the claim needs, name the selection in the title, and keep the full ordered list in the table,
  where the filter finds any row. The axis keeps its real zero; a tiny bar is never lengthened.
- A table fits the column: headers wrap, cells are tight on a phone, and no table sets a minimum
  width wider than the screen. A table too wide anyway pans whole; nothing is pinned over its
  values.
  A table of more than a dozen rows opens on its first ten with a button to show every row; the
  filter and the download sit above the rows. Every row stays in the page, and the filter
  reaches any row.

**Read next.** Every story ends with two next stories, written into the footer by
`_data/build/render_static.py` from the hub's order: the story after it in the same group,
and the first story of the next group, so a reader following either link reaches every story.
Each is the story's question, or its headline when the question carries a number, at body size
with the whole row tappable and no summary under it. The hub link sits in the site footer.

**Tap targets.** On a phone every disclosure summary and standalone control is at least 44 px
tall, the padding inside its active area.

**The standard** (owner, 11 December 2026). A story with a pitch record passes `tools/standard.mjs`
before it leaves `_data/pitch-pending.json`: a closer whose lead is not the h1, then "If you run a
plant here" directly after it; one standfirst of at most 35 words; the first chart's drawn marks on
the first 390 by 844 screen, at least 200 px of it or all of it if shorter; and the key figure rule
in item 4. `DECISIONS.md`, 11 December 2026.

**The column.** Text is centred in a 678 px column above the phone breakpoint. Charts and wide
tables break out evenly on both sides, up to 980 px; a narrow chart keeps the column. On a phone
the text sits on the left. The masthead centres on the same line as the story.

**Folded, closed until the reader opens it**

- At most five story folds, each named for what it opens. No fold called "More". The method
  box, "What would prove this page wrong", "Words on this page", "Checks and citation", a chart's
  table and a fold inside a fold do not count.
- Methodology, sources, limits and "Reproduce this". One line stays shown saying what is
  inside and how to report an error, with any attribution a data licence requires. Inside,
  "Reproduce this" and the sources come first, then what one row is, then the limits, so every
  term is spelled out before a limit uses it.
- "Words on this page", "What would prove this page wrong" and the methodology are one run of
  compact ruled rows at body size, with no heavy rule between them; the strong rule belongs to
  the closer. "What would prove this page wrong" opens on the specific tests, the headline's
  own condition last, since it already sits under the first chart.

**The fold rule.** A sentence stays shown if a reader who skips it would misread the chart: an
axis that does not start at zero, years that are incomplete, a break in a series, what a hollow
mark means, a count that is a floor. Everything else about how the figure was made is folded.
Folding is not hiding: folded text stays in the page, is searchable, and opens without scripting.

## Type, colour, boxes

- **Headlines in Fraunces**, self-hosted under `_shared/fonts/` with its licence, set by one
  variable (`--display`). Everything else in Lato.
- **Five sizes at most** on a phone, chart text included; nothing below 12 px. The template uses
  34, 21, 17 and 13 on a phone, and 56, 28, 21, 18 and 13 on a desktop.
- **Four text colours at most.** The template uses three: headings `#141A1C`, body text in brand
  charcoal `#585955`, and teal for links and emphasis. Chart colours are separate.
- **One palette.** Chart fills and strokes come only from the colour tokens in
  `_shared/pic-viz.css`. A chart is SVG, so a check can read it; a canvas or image chart must
  be listed by name with a reason.
- **White ground.** No chart sits on a dark ground, and no fills, borders or shadows around
  text. A rule on the left marks a note; a rule above marks a section.
- **No capital-letter labels** and no letter-spacing. Sentence case everywhere.

`tools/onestyle.mjs` holds stories to the headline length, fold count and names, sections and
key figure above, and every page but the hub to the ground and palette.

## Budgets

`_data/budget.json` holds two numbers for each measure: the **target** a page should meet, and
each page's **ceiling**, which is what it measures today and may only go down.

| Measure (phone, 390 x 844) | Target |
|---|---|
| Phone screens, story | 10 |
| Words shown, story | 900 |
| Words in the page, shown and folded | no target; the ceiling may not rise |
| Standfirst | 35 words (50 until a page's pitch is done) |
| Type sizes | 5 |
| Text colours | 4 |
| Method box | closed |
| Hub: phone screens / words shown | 6 / 700 |
| Key figures: phone screens / words shown | 6 / 740 |

"Words shown" counts what a reader sees without opening anything. The total is held too, so the
fold cannot become the place where cut text goes to live. The 900 and 7 are provisional until the
patents worked example is reviewed; the ceilings are not. A page fails on length when it measures
more than 0.2 of a screen over its ceiling, and must lower its ceiling when it measures more than 0.2
under. The allowance covers rendering differences between machines.

## To add something

Remove something, or record a decision. A new label, box, note, tile or paragraph needs one of:

- an equal cut on the same page, so the page stays inside its ceiling; or
- an entry in `DECISIONS.md` that names what it is for and raises the number in
  `_data/budget.json` in the same change.

A check that finds a problem should prefer a fix that removes words to one that adds them.

## Every number stays

New pages, and pages dropped from a batch, use the short shape: one question, an opening chart,
a few short sections each with a chart, a closer and the plant box. Every number stays one tap
away in a readable table or download (owner, 13 December 2026). A number a short page no longer
prints goes in its chart's table or in a CSV the page offers, not in a link to the repository.

A redesigned page may not print a number its page did not print before the redesign.
`tools/numbers.mjs check` compares every number in the page's text, chart text, titles, labels
and alt text, with its sign and unit, against `_data/numbers-frozen/`, a dump of every page at
commit 4f1f213 with folds open, at both widths. Axis ticks drawn new go in
`_data/numbers-ticks.json`, one list per page. It compares a page's set of numbers, not
sentence by sentence.
