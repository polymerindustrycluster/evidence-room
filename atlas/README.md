# The Polymer Programs Atlas

**Short shape, 13 December 2026.** The page now tells one short story for one reader, a
recruiter at a Northeast Ohio plant choosing which colleges to recruit polymer graduates
from. The 147-row register and the map's institution picker left the page. Every row and
column of the register is in the page's "Every institution record" CSV download, and the
counts the two cut folds printed are in its "Totals" CSV. The map, its diamonds and the state
table stay. The 2026-09-08 note below on the selector and the full directory describes the
page before this cut.

**Where has polymer science been taught in the United States — each institution record in the
federal record, 1991–2023, on one map?**

Sources: IPEDS completions by six-digit CIP (the polymer-programs-db census build of
2026-08-21) aggregated to institution identifiers; IPEDS directory coordinates; both via the Urban
Institute Education Data API, keyless. Four hand rows identify documented polymer or
materials teaching absent from the selected census.

**What a dot is:** one federal institution identifier — programs filed under the three polymer
CIP codes, aggregated. Area = lifetime completions; dark = any program still conferring in
2023; light = no polymer-coded award in 2023; hollow diamond = documented polymer or
materials teaching absent from the census. One school can hold multiple identifiers.
**Institution records, never individuals** (standing decision
2026-08-19).

```
index.html          page shell
app.js              the map, the largest-records chart, and their table twins
claims.json         14 assertions — 12 machine-checked, 2 manual
data/viz-data.json  THE DATA (~150 KB, mostly basemap paths). Its builder does not
                    exist; corrections go through _data/build/atlas_reprojection_patch.py
                    and _data/build/atlas_year_label_patch.py.
INTEGRATION-NOTE.md what the controller had to wire; all of it was done on 2026-08-31
```

## Rebuild the data

Two steps were designed — aggregation + coordinates in Python, projection + basemap in
Node:

```
cd ../_data/build
python derive_atlas.py       # census aggregation + IPEDS directory coords
                             # (cached in ipeds_coords.json; delete to refetch)
node project_atlas.mjs       # MISSING — read the next paragraph before believing this
```

**`project_atlas.mjs` does not exist**, and neither does `derive_atlas.py`'s input. Not in
this repository, not in the workshop clone, not anywhere on the machine that carried this
page here: the projector was named as the rebuild route from the day the page was written
and nothing has ever run it, and `derive_atlas.py` reads a `polymer-programs-db/programs.sqlite`
that is in neither tree either. That is why the correction below sat undone for six days,
the last of them on a live page: the fix the old banner prescribed could not be carried out
by anyone who read it. So `data/viz-data.json` is a shipped file with no producer, in the sense
`_data/REBUILDING.md` means, and it is corrected the way the other two such files are: by a
committed, idempotent, re-runnable patch — `_data/build/atlas_reprojection_patch.py`, which
carries a `--check` that re-derives its table from the endpoint and fails on drift.

**The page says so too** (since 4 October 2026, review F§12): the eyebrow reads "a dated
snapshot, not refreshed", and a line under the map gives the build date (21 August 2026),
the correction dates (1 September 2026, and 14 December 2026 since the year-label patch below)
and the missing producer. `atlas-dated-snapshot` binds the dates to the page. Writing the
producer would retire the stamp; it is not trivial, because its input database is not in this
tree either.

The projection constants in the shipped file are the us-atlas ones (975×610, scale 1300,
translate [487.5, 305]) — NOT d3's defaults. Whoever writes the projector will need them.

## Read before quoting anything from this page

- **A floor, not a census** — the standard caveat travels with every count, and the
  diamonds put the blind spot on the map itself.
- **"Ever" and "still conferring" are different constructs** (33-year union vs one-year
  snapshot). The census documents the kill of "147 → 41" as a survival claim; this page
  shows both numbers and never their ratio.
- **State rankings depend on the unit.** Michigan leads on institutions ever (15 to
  Ohio's 14); Ohio leads on substantive programs (the programs page). Neither substitutes
  for the other.
- **Seven dots are city centroids** (they left the directory before its coordinate field
  starts in 2009); each says so in its hover. Leaving the directory is not closing: three
  of the seven rows are confirmed closures (Akron Machining Institute 2007; Acme Institute
  of Technology's two Wisconsin campuses 1995), two are still operating (Westlawn; the Red
  Wing campus of Minnesota State College Southeast), two are unestablished. One institution
  (Puerto Rico) sits outside the projection and is named beside the map.
- **The light flag is `active_programs == 0`**, which is "no completion filed under a
  polymer CIP code in 2023" and nothing more. Never label it "ended" or "closed": four
  light rows were confirmed still teaching the subject on 2026-09-01.
- **147 counts unitids, not institutions.** Penn State, NYU and Acme each hold two rows,
  so the distinct count is about 144 and the light count about 103. Disclosed in the
  methodology; collapsing them is a data change and the named next step.
- **No research layer in this edition.** The OpenAlex candidate institutions have not
  been individually verified; the page identifies this limit of its teaching map.

## W4 reader furniture, 2026-10-07

The eyebrow is now the hub's question, "Where can you learn polymer science?" (DECISIONS.md,
W4), so it no longer carries "a dated snapshot, not refreshed"; the dated line under the map
still does. The first three hero cards carry the scope chip from `atlas-counts`; the fourth,
the four documented examples, rests on a manual claim and carries none. claims.json also
carries the `quote`, the "Words on this page" `glossary` and two "If you run a plant here"
items.

## Run and publish

```
cd .. && python -m http.server 8899     # http://localhost:8899/atlas/
node tools/bundle.mjs atlas             # → dist/atlas.html
```

## Re-projected 2026-09-01 — the 2026-08-26 quarantine is now applied

**What was stale.** The census under this page was rebuilt on 2026-08-26 to quarantine
2020: the federal mirror had been republishing 2019's counts under that year
(`_data/build/ipeds_quarantine.py`, and the CORRECTIONS entry). Every other page built on
that mirror dropped the year. This one did not, because its own rebuild stopped at the
projector that does not exist. It carried the duplicate for six days, and was public with it
for the last of them: the page was promoted to the public tree on 2026-08-31 (commit
`fd9bb7b`) with the stale data and this banner both still in place. The mechanism the banner
said was holding it back, `$BLOCKED` in `stage/prepare.ps1`, does not exist in either tree —
nothing was blocking anything, and a banner is not a gate.

**How it was checked before it was changed.** The whole 1991–2023 census was re-pulled from
the same endpoint `derive_atlas.py` reads — `completions-cip-6`, the three polymer CIP
codes, `race=99&sex=99`, `majornum=1` from 2000 (the filter does not exist before it) — and
reproduced the shipped file exactly: all 147 institutions, and every `programs`,
`active_programs`, `total_awards`, `first_year`, `last_year` and `levels` on every one of
them, with no mismatches. That is what makes subtracting one year from it a correction
rather than a guess.

**What moved.** Removing the duplicated 2020:

- lifetime completions across the record: **20,859 → 20,052** — the 807 completions of 2019
  counted a second time, spread across 44 institutions
- the deepest record, UMass Lowell: **2,929 → 2,830**
- the three deepest records together: **7,651 of 20,859 (36.7%) → 7,401 of 20,052 (36.9%)**
- `last_year` **2020 → 2019** for the four institutions frozen on the phantom year:
  Peninsula College (WA), Northwest State Community College (OH), Wayne State University
  (MI) and Mid Michigan College (MI)
- eighth and ninth place in the twelve-largest chart swap: Penn College (651 → 623) passes
  Case Western (654 → 613), a three-award gap becoming a ten-award gap the other way. No
  other order changes anywhere in the twelve, and the twelve are the same twelve

**What did not change, and why that is not luck.** Every 2020 row has a 2019 twin, so no
institution, no programme and no award level exists only in the duplicated year. 147
institutions, 41 still conferring, 35 jurisdictions, every per-institution programme count,
every `first_year` and every `levels` string are unchanged by construction — and the patch
asserts each of them rather than trusting the argument. The projected coordinates are
untouched: they are a function of latitude and longitude, and a year label cannot move one.

**What is still wrong here and is not fixed.** `ipeds_mirror_fix.py` found the duplicate was
the first of three years the mirror filed a year late, and that NCES `C2023_A` is served
nowhere. That correction has only been derived for three institutions and six CIP codes;
this page is national and 33 years deep, so it carries the same one-year lag as the programs
page does. Removing the duplicate is the part that is derivable today, and leaving it in
because a larger correction exists would be the worse of the two errors.

*Update 2026-12-14: the lag in the first and last years is repaired for eleven records (the
next section). The totals still lack 2022.*

## Year labels re-filed 2026-12-14

**What was stale.** The federal mirror filed two collection years a year late
(`_data/build/ipeds_mirror_fix.py`, `LAG`): its 2021 carries the cohort that belongs under
2020, and its 2022 the cohort that belongs under 2021. The page states its span in the
corrected years, "1991 to 2023 without 2022", but eleven `first_year` and `last_year`
fields still carried the mirror's labels. The map hover ("last one 2022"), the screen-reader
label and the records download print them. No record read 2020.

**What moved.** `_data/build/atlas_year_label_patch.py` moves each of the eleven by `LAG` and
by no other rule:

- `last_year` **2021 → 2020**: Terra State Community College, The Pennsylvania State
  University (495767), Olympic College, Mount Wachusett Community College
- `last_year` **2022 → 2021**: Skagit Valley College, Elgin Community College, Davis
  Technical College, Schoolcraft Community College District, DePaul University
- `first_year` **2021 → 2020**: Edmonds College
- `first_year` **2022 → 2021**: University of Wisconsin-Madison

The file records it in `source_correction`: `years_refiled`, `years_refiled_on`,
`years_refiled_by` and `fields_refiled`. The block's own `applied` and `by` still name the
2026-09-01 patch, which `atlas-dated-snapshot` pins.

**How it was checked.** The patch holds the eleven as an explicit list and refuses unless
they are every first or last year of 2021 or 2022 in `dots` and `off_projection`. A blanket
"move every 2021 and 2022" would move the five new 2021s again on a second run. It deep-copies
the file, applies the edits and requires that the only differences are those eleven fields and
its own record. Every count, total, share, order, flag and coordinate is compared, not sampled.
`atlas-counts` pins the exact records at 2020 (four last years, one first year), the eleven
values, and that no record reads 2022; it fails on the file as it stood before this patch.

**What did not change.** A year label is not a count. 147 records, 41 conferring in 2023,
35 jurisdictions, 20,052 completions, the top three and their 36.9%, every dot, colour and
position are as they were. The twelve-row table in the page's no-script copy holds none of
the eleven, so it is unchanged. The dated-snapshot line under the map and the notes in the
downloads said the file was corrected once, on 1 September 2026. They now give both dates, 1
September and 14 December, and `atlas-dated-snapshot` pins the second through
`source_correction.years_refiled_on`. The relabel is also dated in the file, the corrections log
and the page footer.

**What is still wrong here and is not fixed.** The record lacks the 2022 cohort, so a record
that stopped at the cohort now filed under 2021 may have a later last year once the 2022
cohort is added (CORRECTIONS.md, 4 December 2026). The mirror, read again on 14 December 2026,
now serves 2022 and shows an award in that year for Elgin Community College, Davis Technical
College and DePaul University, so their last year reads 2021 here until the record is rebuilt.
The patch moves labels. It adds no year and changes no total.

## Phone layout revision, 2026-09-08

The map now fits its full projected US extent to the reading column, with explicit
orientation and inset information. A native keyboard-accessible institution selector
exposes every federal identifier, including the Puerto Rico record outside the projection,
and rings mapped selections. All twelve ranking bars re-layout with labels above the bars
on phones. The full directory and table tools remain available. No records or coordinates
were removed or changed. The held census reproduces all institutional completion totals;
this is a snapshot reconciliation, not a refreshed current-training census.
