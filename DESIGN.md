# Design

How a page in this room is laid out, and what it may not grow into. One page, on purpose.
The reasons are in `DECISIONS.md` (1 December 2026). The numbers are in `_data/budget.json`,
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
- **The hub writes no findings of its own.** Every word on a card comes from its story, so the
  hub cannot disagree with a page.
- Pictures are made from the live charts by `tools/shots.mjs`, and a check fails a picture
  older than its chart.

## A story page

Dated corrections sit first in the footer, above the links to other pages.

**Shown, in this order**

1. Masthead: the PIC mark and name, linking home. A status flag if the page is not Published.
2. Opening: the question (one line), the headline, a standfirst of at most two sentences, the
   byline with its dates, the opening chart, and at most four key figures, one marked as the key.
3. Sections: a heading that states a finding, a lede, the chart, the body. No label above the
   heading.
4. Under a chart: its title, one line on how to read it, the source line, and any sentence that
   changes how the chart is read.
5. What would prove the headline wrong.
6. The closer, and "If you run a plant here".

The masthead, story and footer share one left edge. Above the phone breakpoint the wrap sets
a 678 px text column. Headings, controls, legends, table links and source lines fill that
column. A chart can extend to the right, up to 980 px. Narrow charts take the text width.
A table uses the text width if it fits. Otherwise it takes the figure width from the same edge and may scroll if it still needs more room.
The opening chart follows the byline. A side-by-side opening was tried and dropped: on a desktop it squeezed the standfirst to under half the measure.

**Folded, closed until the reader opens it**

- Methodology, sources, limits and "Reproduce this". Two things stay shown above the fold: one
  line saying what is inside and how to report an error, and any attribution a data licence
  requires. A credit a licence obliges us to print is not reference matter.
- The rest of a chart's notes, under "More".
- Words on this page; how this was made and checked; cite as; quote this.

**The fold rule.** A sentence stays shown if a reader who skips it would misread the chart: an
axis that does not start at zero, years that are incomplete, a break in a series, what a hollow
mark means, a count that is a floor. Everything else about how the figure was made is folded.
Folding is not hiding: folded text stays in the page, is searchable, and opens without scripting.

## Type, colour, boxes

- **One typeface, Lato.** A display face is undecided (see Held).
- **Five sizes at most** on a page. Desktop 40, 28, 18, 13 and chart text; phone 28, 22, 16, 13
  and chart text. Nothing below 12px, as before.
- **Four text colours at most:** text `#141A1C`, muted `#5F6663`, teal `#0C6473` for links and
  emphasis, and white on the dark panel. Chart series colours are separate and unchanged.
- **White ground. One filled box:** the dark panel (`#073F49`) behind the opening chart. No other
  fills, borders or shadows around text. A rule on the left marks a note; a rule above marks a
  section.
- **No capital-letter labels** and no letter-spacing. Sentence case everywhere.

## Budgets

`_data/budget.json` holds two numbers for each measure: the **target** a page should meet, and
each page's **ceiling**, which is what it measures today and may only go down.

| Measure (phone, 390 x 844) | Target |
|---|---|
| Phone screens, story | 10 |
| Words shown, story | 900 |
| Words in the page, shown and folded | no target; the ceiling may not rise |
| Standfirst | 50 words |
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

## Held until Marcom answers

Until then the page keeps what it has: Lato for headlines, text `#141A1C`, and the dark masthead
with the white mark.

- A serif display face for headlines (the brand kit names none).
- Body text in brand charcoal `#585955` instead of `#141A1C`.
- The colour PIC mark on a light masthead.
