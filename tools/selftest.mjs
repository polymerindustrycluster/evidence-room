/* DOES EACH GATE ACTUALLY CATCH THE DEFECT IT EXISTS FOR?
 *
 *   node tools/selftest.mjs [--list] [--shard=K/N] [--no-baseline-cache] [gate | gate/page ...]
 *
 * A green board is worth exactly as much as the gates behind it, and during the
 * 2026-08 rebuild six of this project's own checks turned out to be unable to fail on
 * the thing they were written for:
 *
 *   textsize   printed "svg-min —" and PASSED a page whose chart had collapsed to zero
 *              width. 231 labels unmeasured, by the one check whose job was chart text.
 *   collide    tested a single width; every collision found by hand was invisible to it.
 *              Its out-of-frame check was vertical-only while its header claimed both.
 *              It printed three findings per width on a page that had twelve.
 *   disclosure did not exist, and half the site had lost its AI credit to a stray regex.
 *   coldopen   did not exist, and 15 of 16 first charts sat below the fold.
 *   figures    did not exist, and one page stated a disbursement its sibling called
 *              unknowable.
 *
 * Each was found by hand, by injecting the defect and watching the gate stay quiet. This
 * makes that ritual permanent: every injection below reproduces a defect that ACTUALLY
 * SHIPPED here, and a gate that cannot fail its own fixture is reported as untrustworthy
 * whatever the board says.
 *
 * Injections are applied to a COPY and reverted in a finally block. Dist backups sit next
 * to their bundle; source-data backups live in the system temp directory so their mere
 * presence cannot make the bundle-freshness gate fail before the injection. A crash may
 * leave an `evidence-room-selftest-*` temp directory or a dist `.selftest-backup`; the original
 * path is never the backup.
 */
import {readFileSync, writeFileSync, copyFileSync, unlinkSync, existsSync,
        statSync, mkdtempSync, rmdirSync} from "fs";
import {spawnSync} from "child_process";
import {tmpdir} from "os";
import {join} from "path";
import {CleanBaselines, inputSnapshot, assertRestored, restoreTimes, verifyRestoration}
  from "./_selftest-baseline.mjs";

/* a correction note turned edge-on and back, inside a box kept in 3D and styled `extra` */
const turned = extra => '<p><span style="display:inline-block;transform:rotateX(90deg);transform-style:preserve-3d;' + extra +
  '"><span style="display:inline-block;transform:rotateX(-90deg)">Correction, 28 September 2026: </span></span>Joint work rose.</p>';

/* the onFonts helper every chart page carries, and the redraw-then-refocus step PR #33 used */
const ON_FONTS = /const onFonts = redraw => \{[\s\S]*?\n\};/;
const KEEP = "const onFonts = redraw => {\n  const keep = () => {\n" +
  '    const a = document.activeElement, k = a && a.getAttribute && a.getAttribute("aria-label");\n' +
  "    redraw();\n    if (k && !a.isConnected) {\n" +
  '      const n = [...document.querySelectorAll("[aria-label]")].find(e => e.getAttribute("aria-label") === k);\n' +
  "      if (n) n.focus({preventScroll: true});\n    }\n  };\n";

const budgetPage = (defect, expect, inject) =>
  ({gate: "budget", page: "patents", args: ["patents"], defect, expect, inject});
const budgetCase = (defect, expect, change, {exempt, args = []} = {}) => ({
  gate: "budget", page: "budget-story", command: "node", args: ["tools/fixtures/budget.mjs", ...args],
  file: "tools/fixtures/budget.json", defect, expect, exempt,
  inject: s => JSON.stringify(change(JSON.parse(s))),
});
/* The owner's standard on a one-story site (tools/fixtures/standard.mjs): each case sets one page option. */
const standardCase = (defect, expect, page, {exempt, pending, args} = {}) => ({
  gate: "standard", page: "standard-story", command: "node", args: ["tools/fixtures/standard.mjs"],
  file: "tools/fixtures/standard.json", defect, expect, exempt,
  inject: s => JSON.stringify({...JSON.parse(s), pages: {story: page}, ...(pending ? {pending} : {}), ...(args ? {args} : {})}),
});
/* The pitch gate on a one-story site (tools/fixtures/pitch.mjs): every case edits the fixture's JSON. */
const pitchCase = (defect, expect, change) => ({
  gate: "pitch", page: "pitch-story", command: "node", args: ["tools/fixtures/pitch.mjs"],
  file: "tools/fixtures/pitch.json", defect, expect, inject: s => JSON.stringify(change(JSON.parse(s))),
});
const budgetInsert = html => s => s.replace("</main>", `${html}</main>`);
/* The fixture page is one screen long, so the gate compares a ceiling with the 10-screen target;
   the recorded raise keeps the case about the allowance, not about an unrecorded raise. */
const screensCeiling = to => ({ceilings: {words_total: 4, screens: to},
  raises: [{page: "budget-story", measure: "screens", from: 10, to, decision: "2026-12-01"}]});

const creditFixture = (defect, expect, change) => ({
  gate: "script-credit", page: "sources", file: "_data/SOURCES.json",
  command: "python3", args: ["_data/build/verify_consistency.py"], defect, expect,
  inject(text) {
    const registry = JSON.parse(text);
    change(registry.sources.cbp);
    return JSON.stringify(registry);
  },
});

const CASES = [
  {gate: "nouns", page: "peers", command: "python3", args: ["_data/build/verify_nouns.py", "peers"],
   prepare: ["tools/pagetext.mjs", "peers"], expect: /plastics-rank-2024.*43,343/,
   defect: "the plastics-only jobs paragraph prints a different count",
   inject: s => s.replaceAll("43,343", "43,344")},
  creditFixture("CBP credits the offline repair with a fetch", /Fetched by .*repair_chain.*no network call/,
    src => { src.script_roles = ["fetch"]; }),
  creditFixture("CBP names a missing script", /missing named script: missing_credit_fixture.py/,
    src => { src.script = "missing_credit_fixture.py"; }),
  {gate: "provenance", page: "forty-billion", args: ["forty-billion"], expect: /SUSPECT.*bea_sagdp2/,
   defect: "the state GDP source fingerprint points to a different table",
   file: "tools/provenance.mjs",
   inject: s => s.replace('bea_sagdp2: ["sagdp2_ohio.csv"]', 'bea_sagdp2: ["sagdp9_ohio.csv"]')},
  {gate: "provenance", page: "forty-billion", args: ["forty-billion"], expect: /UNCREDITED.*ohio_polymers/,
   defect: "the Ohio GDP citation check loses its state report credit",
   file: "_data/SOURCES.json",
   inject: s => {
     const registry = JSON.parse(s);
     registry.by_artifact["forty-billion"] = registry.by_artifact["forty-billion"].filter(key => key !== "ohio_polymers");
     return JSON.stringify(registry);
   }},
  {gate: "provenance", page: "value-per-worker", args: ["churn", "value-per-worker"],
   expect: /^churn +ok  1 of 1[^\n]*\n[\s\S]*^value-per-worker +UNCHECKED\b/m, defect: "none of the page’s three credits has a fingerprint set",
   file: "tools/provenance.mjs",
   inject: s => s.replace(/^  (?:economic_census_manufacturing|census_state_hs_exports|qcew): +\[".*\],\n/gm, "")},
  {gate: "provenance", page: "value-per-worker", args: ["value-per-worker", "wages"],
   expect: /^value-per-worker +SUSPECT\b[^\n]*economic_census_manufacturing/m, defect: "the Census set points to an absent table",
   file: "tools/provenance.mjs",
   inject: s => s.replace(/^(  economic_census_manufacturing: )\[.*\],$/m, '$1["absent-census-table"],')},
  {gate: "provenance", page: "value-per-worker", args: ["value-per-worker", "wages"],
   expect: /^value-per-worker\s+UNKNOWN\b/m, defect: "the requested registry row was renamed",
   file: "_data/SOURCES.json",
   inject: s => {
     const registry = JSON.parse(s);
     registry.by_artifact["renamed-value-per-worker"] = registry.by_artifact["value-per-worker"];
     delete registry.by_artifact["value-per-worker"];
     return JSON.stringify(registry);
   }},
  {gate: "provenance", page: "value-per-worker", args: ["value-per-worker"],
   expect: /SUSPECT.*census_state_hs_exports/,
   defect: "the state export data lose their Census endpoint",
   file: "value-per-worker/data/exports-per-job.json",
   inject: s => s.replaceAll("intltrade/exports/statehs", "absent-state-exports")},
  {gate: "provenance", page: "value-per-worker", args: ["value-per-worker"],
   expect: /UNCREDITED.*census_state_hs_exports/,
   defect: "the state export data lose their Census credit",
   file: "_data/SOURCES.json",
   inject: s => {
     const registry = JSON.parse(s);
     registry.by_artifact["value-per-worker"] =
       registry.by_artifact["value-per-worker"].filter(key => key !== "census_state_hs_exports");
     return JSON.stringify(registry);
   }},
  {gate: "provenance", page: "value-per-worker", args: ["value-per-worker"],
   expect: /UNCREDITED.*qcew/,
   defect: "the export employment data lose their BLS credit",
   file: "_data/SOURCES.json",
   inject: s => {
     const registry = JSON.parse(s);
     registry.by_artifact["value-per-worker"] =
       registry.by_artifact["value-per-worker"].filter(key => key !== "qcew");
     return JSON.stringify(registry);
   }},
  {gate: "verify", page: "value-per-worker", args: ["value-per-worker"],
   expect: /Exports per job table differs from data/,
   defect: "the 2025 Ohio export dollars per job change in the static table",
   inject: s => s.replace("<td>$60,498</td>", "<td>$61,498</td>")},
  {gate: "provenance", page: "trace-with-no-data", args: [],
   expect: /^trace-with-no-data\s+UNCHECKED\b/m, defect: "a crediting page ships no data or claims",
   file: "_data/SOURCES.json",
   inject: s => {
     const registry = JSON.parse(s);
     registry.by_artifact["trace-with-no-data"] = ["economic_census_manufacturing"];
     return JSON.stringify(registry);
   }},
  {gate: "nouns", page: "value-per-worker", prepare: ["tools/pagetext.mjs", "value-per-worker"],
   command: "python3", args: ["_data/build/verify_nouns.py", "value-per-worker"],
   expect: /figure '\$11,913'[\s\S]*cannot inspect: figure not on page/,
   defect: "a changed 2017 Ohio capital spending figure in the table",
   inject: s => s.replace('id="capex-ohio-2017">$11,913', 'id="capex-ohio-2017">$91,913')},
  {gate: "nouns", page: "defense-awards", prepare: ["tools/pagetext.mjs", "defense-awards"],
   command: "python3", args: ["_data/build/verify_nouns.py", "defense-awards"],
   expect: /figure '66\.7%'[\s\S]*cannot inspect: figure not on page/,
   defect: "a changed Ohio share in the lead chart description",
   inject: s => s.replace("Defense made 66.7% of SBIR", "Defense made 76.7% of SBIR")},
  {gate: "nouns", page: "defense-awards", prepare: ["tools/pagetext.mjs", "defense-awards"],
   command: "python3", args: ["_data/build/verify_nouns.py", "defense-awards"],
   expect: /figure 'two of every three small-business research awards'[\s\S]*cannot inspect: figure not on page/,
   defect: "a changed headline fraction while the quotation stays correct",
   inject: s => s.replace(/(<p class="stand">[^<]*?)two of every three/, (_, prefix) => prefix + "three of every four")},
  {gate: "nouns", page: "defense-awards", prepare: ["tools/pagetext.mjs", "defense-awards"],
   command: "python3", args: ["_data/build/verify_nouns.py", "defense-awards"],
   expect: /figure 'led by 15\.8 points in award counts'[\s\S]*cannot inspect: figure not on page/,
   defect: "a changed pooled count gap under the opening chart",
   /* The bundle also embeds the claim text; change the visible paragraph only. */
   inject: s => s.replace('<p class="body">Ohio led by 15.8 points in award counts', '<p class="body">Ohio led by 19.8 points in award counts')},
  {gate: "claims", page: "defense-awards", file: "defense-awards/data/defense-awards.json",
   command: "python3", args: ["_data/build/verify_claims.py", "defense-awards"],
   expect: /FAIL[^\n]*state-shares/,
   defect: "Indiana and Minnesota names are swapped in the source JSON",
   inject: s => s.replace(/"name": "(Indiana|Minnesota)"/g, (_, name) =>
     '"name": "' + (name === "Indiana" ? "Minnesota" : "Indiana") + '"')},
  ...[
    ["trimmed", "63.3%", "50.9%"],
    ["polymer", "27 of the 50", "26 of the 49"],
    ["totals", "$564.9 million", "$370.1 million"],
    ["redactions", "441", "440"],
  ].map(([id, before, after]) => ({
    gate: "award-prose", page: "defense-awards", command: "node", args: ["defense-awards/check-chart.mjs"],
    expect: new RegExp(id + ": printed figures differ"),
    defect: "the page script changes " + before + " to " + after + " in " + id,
    inject: s => s.replace('chart("lead",', () =>
      `{const p = document.getElementById("${id}"); p.textContent = p.textContent.replace("${before}", "${after}");}\nchart("lead",`)
  })),
  {gate: "state-chart", page: "defense-awards", command: "node", args: ["defense-awards/check-chart.mjs"],
   expect: /label or mark differs/,
   defect: "Indiana and Minnesota keep their dots but trade labels",
   inject: s => s.replace("label: r.name", 'label: r.code === "IN" ? "Minnesota" : r.code === "MN" ? "Indiana" : r.name')},
  {gate: "annual-chart", page: "defense-awards", command: "node", args: ["defense-awards/check-chart.mjs"],
   expect: /label or mark differs/,
   defect: "the gaps for 2020 and 2021 trade years",
   inject: s => s.replace("({label, value: r.gap", '({label: label === "2020" ? "2021" : label === "2021" ? "2020" : label, value: r.gap')},
  {gate: "provenance", page: "defense-awards", file: "_data/SOURCES.json", args: ["defense-awards"],
   expect: /UNCREDITED.*sbir_directory/,
   defect: "the award directory comparison lost its source credit",
   inject: s => s.replace('"defense-awards": ["sbir", "sbir_directory"]', '"defense-awards": ["sbir"]')},
  budgetPage("300 more words on the page", /FAIL  words_shown .* exceeds ceiling/,
    budgetInsert("<p>" + "word ".repeat(300) + "</p>")),
  /* Two of each: a page one under its target may add one size or colour and still pass. */
  budgetPage("new type size", /FAIL  type_sizes .* exceeds ceiling/,
    budgetInsert('<p style="font-size:31.37px">More</p><p style="font-size:33.41px">More</p>')),
  budgetPage("new text colour", /FAIL  text_colours .* exceeds ceiling/,
    budgetInsert('<p style="color:rgb(1,2,3)">More</p><p style="color:rgb(3,2,1)">More</p>')),
  budgetPage("a longer standfirst", /FAIL  standfirst_words .* exceeds ceiling/,
    budgetInsert('<div class="hero"><p class="stand">' + "word ".repeat(100) + "</p></div>")),
  budgetPage("extra scroll height", /FAIL  screens .* exceeds ceiling/,
    budgetInsert('<div style="height:5000px"></div>')),  // six screens: past the target from any page under it
  budgetPage("300 more words in a closed fold", /FAIL  words_total .* exceeds ceiling/,
    budgetInsert("<details><summary></summary><p>" + "word ".repeat(300) + "</p></details>")),
  budgetPage("a bundle with no main", /FAIL  no <main>/, () => "<!doctype html><p>Evidence</p>"),
  budgetPage("a main with no words", /FAIL  zero words in <main>/, () => "<!doctype html><main></main>"),
  budgetCase("method grid left open", /FAIL  method_closed false exceeds target true/,
    d => ({...d, html: d.html.replace("<details>", "<details open>")})),
  budgetCase("a new page over a target with no ceiling", /FAIL  words_shown .* exceeds target/,
    d => ({...d, html: d.html.replace("Evidence", "word ".repeat(901))})),
  budgetCase("a stale ceiling after a cut", /words_total can tighten .*node tools\/budget\.mjs --tighten/,
    d => ({...d, html: d.html.replace("Folded text", "Folded")})),
  budgetCase("a cut that --tighten records", /tightened 1 ceiling/,
    d => ({...d, html: d.html.replace("Folded text", "Folded")}), {exempt: true, args: ["--tighten"]}),
  budgetCase("a ceiling raised with no decision", /raised words_total ceiling from 4 to 5 without a matching decision/,
    d => ({...d, ceilings: {words_total: 5}, html: d.html.replace("Folded text", "More folded text")})),
  budgetCase("a ceiling raised with a dated decision", /Measured 1\/1 page folders; page budgets pass/,
    d => ({...d, ceilings: {words_total: 5}, html: d.html.replace("Folded text", "More folded text"),
      raises: [{page: "budget-story", measure: "words_total", from: 4, to: 5, decision: "2026-12-01"}]}), {exempt: true}),
  budgetCase("a page three tenths of a screen under its ceiling", /screens can tighten from 10\.3 to 10;/,
    d => ({...d, ...screensCeiling(10.3)})),
  budgetCase("a page a tenth of a screen under its ceiling, as the CI image lays one out",
    /Measured 1\/1 page folders; page budgets pass/,
    d => ({...d, ...screensCeiling(10.1)}), {exempt: true}),
  budgetCase("a page folder with no bundle", /FAIL  no bundle/, d => ({...d, html: ""})),
  budgetCase("Git cannot resolve origin/main", /NOT_INSPECTED origin\/main:_data\/budget.json/,
    d => ({...d, ref: "refs/remotes/origin/other"})),

  {gate: "textsize", page: "laborshed", args: ["--sweep", "laborshed"],
   defect: "a chart collapsed to zero width, so its text cannot be measured at all",
   inject: s => s.replace("</head>", "<style>.chart svg{width:0 !important}</style></head>")},

  {gate: "collide", page: "peers", args: ["peers"],
   defect: "bar rows drawn down through their own axis (the height-arithmetic bug)",
   inject: s => s.replace("</head>", "<style>.chart svg rect{transform:translateY(30px)}</style></head>")},

  {gate: "collide", page: "scorecard", args: ["--sweep", "scorecard"],
   defect: "a row label clipped off the left edge of a panning chart, unreachable",
   /* Shifts the chart left INSIDE its scroll box so its leftmost ink falls outside the
      container. The first version removed a `.chart` bleed instead, and went stale twice
      over: that bleed was reverted for breaking the text rail, and the overhang it
      compensated for was later fixed at the chart's own margin. The harness reported it
      BROKEN rather than letting a dead fixture vouch for a live gate. */
   inject: s => s.replace("</head>", "<style>@media(min-width:761px) and (max-width:1099px)" +
     "{.chart svg{margin-left:-30px !important}}</style></head>")},

  /* THE SHARED RENDER MUST FILE EACH DEFECT UNDER THE RIGHT GATE. tools/sweeps.mjs runs
     both sweeps off one render per page x width; a defect only textsize can see must fail
     textsize and leave collide clean, and the reverse, or the combined run is blaming the
     wrong check (or, with its probes swapped, passing both). */
  {gate: "sweeps", page: "laborshed", args: ["laborshed"], expect: /^collide\s+ok[\s\S]*^textsize\s+FAIL/m,
   defect: "9px chart labels, through the combined sweep: textsize fails, collide does not",
   inject: s => s.replace("</head>", "<style>.chart svg text{font-size:9px !important}</style></head>")},

  {gate: "sweeps", page: "peers", args: ["peers"], expect: /^collide\s+FAIL[\s\S]*^textsize\s+ok/m,
   defect: "bars through their axis, through the combined sweep: collide fails, textsize does not",
   inject: s => s.replace("</head>", "<style>.chart svg rect{transform:translateY(30px)}</style></head>")},

  {gate: "caveat", page: "realwage", args: ["realwage"],
   defect: "apparatus growing back under a chart on a page that had paid its budget off",
   inject: s => s.replace("</body>",
     '<p class="src">' + "word ".repeat(60) + '</p></body>')},

  {gate: "furniture", page: "occupations", args: ["occupations"],
   defect: "a figure title carrying a number the page states nowhere, the shape of the " +
           "'2014-2021 pace' caption that shipped over a 2014-2020 chart and passed every gate",
   inject: s => s.replace("</body>",
     '<div class="chart"><p class="fig-title">A 9,481 this page states nowhere else.</p></div></body>')},

  {gate: "disclosure", page: "churn", args: ["churn"],
   defect: "a byline crediting a person for analysis a model produced",
   inject: s => s.replace(/Analysis and graphics by Claude \(Anthropic\)/,
     "Analysis and graphics J. Swanson")},

  {gate: "disclosure", page: "wages", args: ["wages"],
   defect: "the shared promise re-inflated to a condition that \"would prove it wrong\", " +
           "claiming verification the checks do not perform (shipped on all 23 pages " +
           "until 2026-09-01)",
   /* The sentence lives once, in _shared/picviz.js, and is rendered into every page, so
      the defect this reproduces arrives on the whole site in one commit. Injected into
      the inlined script, which is where a bundle carries it. */
   inject: s => s.replaceAll("consistency check, not a check against the world",
                          "written condition that would prove it wrong")},

  {gate: "disclosure", page: "occupations", args: ["occupations"],
   defect: "licensed data used without the trademark symbol or a link to the licence",
   inject: s => s.replace("creativecommons.org/licenses/by/4.0/", "example.invalid/none")
                 .replace(/O\*NET(\u00ae|®) is a trademark/, "O*NET is a trademark")},

  /* One status vocabulary (DECISIONS.md, 2026-10-04). Each injection removes one of the
     four places a page's status must agree. */
  {gate: "disclosure", page: "chain", args: ["chain"],
   expect: /PROTOTYPE page has 0 footer status banners/,
   defect: "a prototype page whose footer banner is gone, so a reader leaving from the " +
           "bottom never learns it is a draft",
   inject: s => s.replace('if (corrections) corrections.after(banner("foot"));', "")
                 .replace('else document.querySelector("footer .wrap")?.prepend(banner("foot"));', "")},

  {gate: "disclosure", page: "chain", file: "dist/index.html", args: ["chain"],
   expect: /hub card says PUBLISHED, the page declares PROTOTYPE/,
   defect: "a prototype's hub card shown without its status, beside the published articles " +
           "(the gallery before 2026-09-29)",
   inject: s => s.replace(/(data-slug="chain"[^>]*>[\s\S]*?) · <span class="prototype">Prototype<\/span>/, "$1")},

  {gate: "tooltip", page: "shared-tooltip", file: "_shared/picviz.js", args: [],
   defect: "a tip flipped left of a tap near a phone's right edge and never clamped, so its digits ran off screen (68.5% read 8.5%)",
   expect: /tooltip FAIL at 390x844.*tip box .* leaves the screen/,
   inject: s => s.replace(/\n    x = Math\.max\(8, Math\.min\(x, vw - r\.width - 8\)\);/, "")},
  {gate: "tooltip", page: "shared-tooltip", file: "_shared/pic-viz.css", args: [],
   defect: "a tip whose box stays on screen while its digits are moved 350 px left (Astra refute of PR #101)",
   expect: /tooltip FAIL at 390x844.*value "68\.5%" runs .* outside the screen/,
   inject: s => s + "\n.pv-tip .v{position:relative;left:-350px}"},
  {gate: "tooltip", page: "shared-tooltip", file: "_shared/pic-viz.css", args: [],
   defect: "a tip that never shows (Astra refute of PR #101)",
   expect: /tooltip FAIL at 390x844.*the tip is not shown/,
   inject: s => s + "\n.pv-tip.on{opacity:0}"},
  {gate: "tooltip", page: "shared-tooltip", file: "_shared/pic-viz.css", args: [],
   defect: "a tip clipped to a strip, its digits cut away (Astra refute of PR #101)",
   expect: /tooltip FAIL at 390x844.*a clip-path on the tip/,
   inject: s => s + "\n.pv-tip{clip-path:inset(0 0 80% 0)}"},
  {gate: "footers", page: "accountability", file: "_shared/picviz.js", args: ["accountability"],
   defect: "a footer's newest note read from any date in its text, so a commitment due 30 September 2029 hid six log notes (Astra refute of PR #101, round 2)",
   expect: /accountability +FAIL +the 2026-12-03 note .* is not in the footer/,
   inject: s => s.replace(/function newestFooterDate\(sec\) \{[\s\S]*?\n  \}\n/, `function newestFooterDate(sec) {
    const M = "January|February|March|April|May|June|July|August|September|October|November|December";
    const iso = (y, m, d) => \`\${y}-\${String(MONTHS.indexOf(m) + 1).padStart(2, "0")}-\${String(d).padStart(2, "0")}\`;
    const dates = [];
    for (const m of sec.textContent.matchAll(new RegExp(\`\\\\b(\\\\d{1,2}) (\${M}) (\\\\d{4})\`, "g"))) dates.push(iso(m[3], m[2], m[1]));
    return dates.sort().pop() || "";
  }
`)},
  standardCase("no \"If you run a plant here\" box, as live Freight shipped (owner, 11 December 2026)",
    /plant: no visible "If you run a plant here" box/, {plant: false}),
  standardCase("a plant box that is there but hidden", /plant: no visible "If you run a plant here" box/, {plantStyle: "display:none"}),
  standardCase("a plant box placed before the closer", /plant: the "If you run a plant here" box does not come directly after the closer/, {plantFirst: true}),
  standardCase("no closer", /closer: no visible section\.closer/, {closer: null}),
  standardCase("a closer that copies the h1 (Astra review, 11 December 2026)", /closer: its lead repeats the h1/, {closer: "The zone ships more plastics"}),
  standardCase("a closer with an empty lead", /closer: its lead is empty/, {closer: " "}),
  standardCase("a 36-word standfirst, as live Freight shipped 50", /standfirst: 36 words, over 35/,
    {stand: Array.from({length: 36}, (_, i) => "word" + i).join(" ")}),
  standardCase("35 words with a comma after inline markup, one count for budget and standard, which must pass", /1 passing, 0 failing/,
    {stand: "In <b>2017</b>, " + "w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14 w15 w16 w17 w18 w19 w20 w21 w22 w23 w24 w25 w26 w27 w28 w29 w30 w31 w32."}, {exempt: true}),
  standardCase("36 words with a comma after inline markup", /standfirst: 36 words, over 35/,
    {stand: "In <b>2017</b>, " + "w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14 w15 w16 w17 w18 w19 w20 w21 w22 w23 w24 w25 w26 w27 w28 w29 w30 w31 w32 more."}),
  standardCase("two standfirsts", /standfirst: 2 visible standfirsts/, {stands: 2}),
  standardCase("an opening chart with only 100 px on the first phone screen, as live Freight", /first chart: [\d.]+ px of it .* under 200\.0 px/,
    {chartStyle: "position:absolute;top:744px;left:0"}),
  standardCase("199.9 px of a tall chart on the first screen", /first chart: 199\.9 px of it/,
    {chartStyle: "position:fixed;top:644.1px;left:0"}),
  standardCase("exactly 200 px of a tall chart on the first screen, which must pass", /1 passing, 0 failing/,
    {chartStyle: "position:fixed;top:644px;left:0"}, {exempt: true}),
  standardCase("a chart box pushed onto the screen by padding with its drawing below it (Astra review, 11 December 2026)",
    /first chart: [\d.]+ px of it/, {chartStyle: "box-sizing:content-box;padding-top:700px"}),
  standardCase("a chart clipped by an ancestor", /first chart: [\d.]+ px of it/,
    {wrapStyle: "height:100px;overflow:hidden"}),
  standardCase("a chart shorter than 200 px cut off by the first screen", /120\.0 px tall\), under 120\.0 px/,
    {chartHeight: 120, chartStyle: "position:absolute;top:780px;left:0"}),
  standardCase("a chart shorter than 200 px wholly on the first screen, which must pass", /1 passing, 0 failing/, {chartHeight: 120}, {exempt: true}),
  standardCase("an opening chart drawn as HTML bars marked data-chart, which must pass (chain's phone bars, 12 December 2026)",
    /1 passing, 0 failing/, {htmlChart: "tagged"}, {exempt: true}),
  standardCase("the same HTML bars without data-chart: a group of divs is not a chart unless it says so",
    /first chart: none/, {htmlChart: "untagged"}),
  standardCase("an empty svg before the chart, big enough to count", /first chart: no painted data mark on the first screen/, {decoy: true}),
  standardCase("an opening chart that draws nothing", /first chart: no painted data mark on the first screen/, {chartMarks: false}),
  standardCase("an opening chart faded to nothing with opacity (Astra refute of PR #101)", /first chart: no painted data mark/,
    {chartStyle: "opacity:0"}),
  standardCase("an opening chart that draws only its axis and gridlines", /first chart: no painted data mark/, {chartMarks: "grid"}),
  standardCase("an opening chart that draws only unpainted hit targets", /first chart: no painted data mark/, {chartMarks: "transparent"}),
  standardCase("an opening chart whose only line has no stroke", /first chart: no painted data mark/, {chartMarks: "nostroke"}),
  standardCase("an opening chart under a clip-path that hides all but a strip", /first chart: a clip-path .* cannot be measured/,
    {wrapStyle: "clip-path:inset(0 0 99% 0)"}),
  standardCase("a closer whose lead is hidden (Astra refute of PR #101)", /closer: its lead is empty/, {closerStyle: "visibility:hidden"}),
  standardCase("a closer whose lead is transparent", /closer: its lead is empty/, {closerStyle: "color:transparent"}),
  standardCase("a plant box whose heading is hidden", /plant: the box after the closer does not show the heading/, {plantHeadStyle: "visibility:hidden"}),
  standardCase("a plant box whose one item is hidden", /plant: item 1 shows no words/, {plantItemStyle: "visibility:hidden"}),
  standardCase("a standfirst in transparent text", /standfirst: 0 visible standfirsts/, {standStyle: "color:transparent"}),
  standardCase("a 36-word standfirst joined by line breaks, which read as one word (Astra refute of PR #101)", /standfirst: 36 words, over 35/,
    {stand: Array.from({length: 36}, (_, i) => "word" + i).join("<br>")}),
  standardCase("a key figure kept in the data, stated only in hidden text in the standfirst", /key_figure \$16\.4bn is not stated in the standfirst/,
    {stand: 'The zone grew.<span style="display:none"> $16.4bn</span>', key: null, data: {value: "$16.4bn", label: "a label", claim: "c"}}),
  standardCase("a key figure tile that is hidden", /the key figure tile \(\.figv\.key\) shows no figure/, {key: {value: "4 in 5", shown: false}}),
  standardCase("a key figure tile that is empty", /the key figure tile \(\.figv\.key\) shows no figure/, {key: {value: "", shown: true}}),
  standardCase("a key figure tile in transparent digits", /the key figure tile \(\.figv\.key\) shows no figure/, {tileStyle: "color:transparent"}),
  standardCase("a key figure tile repeating the standfirst with a capital scale, $41.4M against $41.4 million (Astra refute of PR #101)",
    /key figure tile \$41\.4M repeats the standfirst/, {stand: "Contracts brought $41.4 million a year.", key: {value: "$41.4M", shown: true}}),
  standardCase("a rank tile against a plain count, #1 against 1 county, which must pass", /1 passing, 0 failing/,
    {stand: "Only 1 county gained.", key: {value: "#1", shown: true}}, {exempt: true}),
  standardCase("a ratio repeated as 2 in 3", /repeats the standfirst/,
    {stand: "Ohio won 2 in 3 awards.", key: {value: "2 of 3", shown: true}}),
  standardCase("a key figure whose claim does not state it, as a key lent to county data (Astra refute of PR #101)",
    /claim "c" does not state key_figure \$16\.4bn/,
    {key: null, data: {value: "$16.4bn", label: "a label", claim: "c"}, claimText: "Summit County holds 10,248 jobs."}),
  standardCase("an opening chart that is hidden, so the first chart is outside the opening", /first chart: none|not in the opening/,
    {chartStyle: "display:none"}),
  standardCase("a key figure tile repeating the standfirst, as live Freight", /key figure tile \$16\.4 billion repeats the standfirst/,
    {key: {value: "$16.4 billion", shown: true}}),
  standardCase("a key figure tile repeating the standfirst in another spelling", /repeats the standfirst/,
    {key: {value: "$16.4bn", shown: true}}),
  standardCase("a repeat shown with its key class taken off (Astra review, 11 December 2026)", /number tile \$16\.4 billion repeats the standfirst/,
    {tile: "$16.4 billion"}),
  standardCase("a tile whose digits sit inside a standfirst number, #1 against 10,248, which must pass", /1 passing, 0 failing/,
    {stand: "The zone holds 10,248 jobs.", key: {value: "#1", shown: true}}, {exempt: true}),
  standardCase("a fraction against a dollar figure that shares its digits, 8 of 15 against $85.3 million, which must pass", /1 passing, 0 failing/,
    {stand: "The zone won $85.3 million.", key: {value: "8 of 15", shown: true}}, {exempt: true}),
  standardCase("a ratio repeated as 2 of every 3", /repeats the standfirst/,
    {stand: "Ohio won 2 of every 3 awards.", key: {value: "2 of 3", shown: true}}),
  standardCase("a key figure kept in the data that the standfirst does not state", /key_figure 4 in 5 is not stated in the standfirst/,
    {key: null, data: {value: "4 in 5", label: "a label", claim: "c"}}),
  standardCase("a key figure kept in the data and stated in the standfirst, which must pass", /1 passing, 0 failing/,
    {key: null, data: {value: "$16.4bn", label: "a label", claim: "c"}}, {exempt: true}),
  standardCase("a key figure spelled in words, declared as also printed that way, which must pass", /1 passing, 0 failing/,
    {stand: "Ohio won ten of eleven awards.", key: null, data: {value: "10 of 11", label: "a label", claim: "c", also_printed_as: ["ten of eleven"]}}, {exempt: true}),
  standardCase("a key figure both in the data and on the page", /keep one/,
    {data: {value: "$16.4bn", label: "a label", claim: "c"}}),
  standardCase("no key figure at all", /0 key figure tiles \(\.figv\.key\) and no claims\.json key_figure/, {key: null}),
  standardCase("a key figure in the data with no label", /key_figure\.label is missing/,
    {key: null, data: {value: "$16.4bn", claim: "c"}}),
  standardCase("a page with no standfirst and no chart, which it cannot measure and must fail", /standfirst: 0 visible[\s\S]*first chart: none/,
    {html: "<!doctype html><body><main><p>Nothing to measure.</p></main></body>"}),
  standardCase("a pending page that meets none of it, which is not held to it and must pass", /story +PEND/,
    {html: "<!doctype html><body><main><p>Nothing to measure.</p></main></body>"}, {exempt: true, pending: ["story"], args: ["story"]}),
  pitchCase("a story taken off the pending list without meeting the standard", /story +FAIL +standard: closer/,
    d => ({...d, bare: ["story"]})),
  pitchCase("pages outside the standard fail it and still pass, while a carded story that fails it fails (owner, December 2026)",
    /story +FAIL +standard: closer[\s\S]*scorecard +ok[\s\S]*accountability +ok/, d => ({...d, bare: ["story", "scorecard", "accountability"]})),
  {...pitchCase("a pending story that meets none of the standard, which is not held to it and must pass", /2 passing, 0 failing, 1 pending, 0 fault/,
    d => ({...d, bare: ["story"], records: {...d.records, story: null}, pending: ["story"], basePending: ["story"]})), exempt: true},
  pitchCase("a story with no pitch record, the state of all 24 pages after the 2026-12 redesign",
    /no pitch record/, d => ({...d, records: {...d.records, story: null}})),
  pitchCase("a page whose h1 was rewritten without a new pitch", /the h1 does not match the pitch record/,
    d => ({...d, pages: {...d.pages, story: "<h1>Plastics leave the zone by road.</h1>"}})),
  pitchCase("a headline a script rewrites after load, while the static h1 still matches the pitch (Codex, PR #97)",
    /the h1 does not match the pitch record/,
    d => ({...d, pages: {...d.pages, story: d.pages.story + '<script>setTimeout(() => document.querySelector("h1").textContent = "Imports win.", 50)</script>'}})),
  pitchCase("a second h1 hidden from a text scan by a closing tag with a space", /2 h1 elements, not one/,
    d => ({...d, pages: {...d.pages, story: d.pages.story + "<h1>Another</h1 >"}})),
  pitchCase("a pitch whose stakes line is left blank", /stakes is empty/,
    d => ({...d, records: {...d.records, story: {...d.records.story, stakes: "  "}}})),
  pitchCase("an idea that is two ideas", /idea is more than one sentence/,
    d => ({...d, records: {...d.records, story: {...d.records.story, idea: d.records.story.idea + " Imports fell too."}}})),
  pitchCase("two sentences, the second opening on a dollar figure (Codex, PR #97)", /idea is more than one sentence/,
    d => ({...d, records: {...d.records, story: {...d.records.story, idea: "Exports rose. $16.4 billion went by rail."}}})),
  pitchCase("two sentences, the first ending on U.S. (Codex, PR #97)", /stakes is more than one sentence/,
    d => ({...d, records: {...d.records, story: {...d.records.story, stakes: "Exports rose in the U.S. Imports fell."}}})),
  {...pitchCase("an idea with a title and an initial, which is one sentence and must pass", /3 passing, 0 failing, 0 pending, 0 fault/,
    d => ({...d, records: {...d.records, story: {...d.records.story, idea: "Dr. Lee and J. Smith count 16.4 tons in the US Census."}}})), exempt: true},
  pitchCase("a page still on the pending list after its record was written", /take story off/,
    d => ({...d, pending: ["story"], basePending: ["story"]})),
  pitchCase("a pending entry for a page that is not a story", /on the pending list but not a story/,
    d => ({...d, pending: ["gone-page"], basePending: ["gone-page"]})),
  pitchCase("a story put back on the pending list after main took it off (Codex, PR #97)", /the list may only shrink/,
    d => ({...d, records: {...d.records, story: null}, pending: ["story"], basePending: [], baseRecords: ["story"]})),
  {...pitchCase("a page newly brought under the gate joining the pending list, which must pass", /2 passing, 0 failing, 1 pending, 0 fault/,
    d => ({...d, records: {...d.records, scorecard: null}, pending: ["scorecard"], basePending: []})), exempt: true},
  pitchCase("a pending story whose bundle is missing, which must fail, not wait (Codex, PR #97)",
    /cannot inspect: dist\/story.html missing/, d => ({...d, records: {...d.records, story: null}, pending: ["story"], basePending: ["story"], pages: {...d.pages, story: undefined}})),
  pitchCase("a hub card with href first, for a story with no record (Codex, PR #97)", /story2 +FAIL +no pitch record/,
    d => ({...d, stories: ["story", "story2"], hub: d.hub + '<a href="../story2/" class="card feature" data-slug="story2">Two</a>',
      pages: {...d.pages, story2: "<h1>Two</h1>"}})),
  pitchCase("a card whose data-slug names another story than its link", /its card links to/,
    d => ({...d, hub: '<a class="card" href="../other/" data-slug="story">Story</a>'})),
  pitchCase("a story with no hub card", /is a story with no card on the hub/,
    d => ({...d, hub: ""})),
  pitchCase("a page with no hub card whose claims readers act on, without a pitch (owner, 11 December 2026)",
    /scorecard +FAIL +no pitch record/, d => ({...d, records: {...d.records, scorecard: null}})),
  pitchCase("a new page folder that is neither a story nor named exempt", /newpage\/index.html +FAIL +is a page that is neither/,
    d => ({...d, folders: [...d.folders, "newpage"]})),
  pitchCase("an appendix page nested in a story folder, outside every list (Codex, PR #98)",
    /story\/appendix\/index.html +FAIL +is a page that is neither/, d => ({...d, folders: [...d.folders, "story/appendix"]})),
  pitchCase("a page in an underscore folder, which a folder scan skips (Codex, PR #98)",
    /_appendix\/index.html +FAIL +is a page that is neither/, d => ({...d, folders: [...d.folders, "_appendix"]})),
  pitchCase("a finished story renamed onto the pending list, its old record deleted (Codex, PR #98)",
    /added to _data\/pitch-pending.json while old lost its pitch record/,
    d => ({...d, records: {...d.records, story: null}, pending: ["story"], basePending: [], baseRecords: ["old"]})),
  {...pitchCase("a named exempt page (Key figures) with no pitch, which must pass", /3 passing, 0 failing, 0 pending, 0 fault/,
    d => ({...d, folders: [...d.folders, "key-figures"]})), exempt: true},
  pitchCase("a pitch record that is not JSON", /cannot inspect: story\/pitch.json unreadable/,
    d => ({...d, records: {...d.records, story: "{reader:"}})),

  {gate: "breaksif", page: "peers", file: "peers/claims.json", args: ["peers"],
   expect: /hero claim oh-rank-1 has no breaks_if/,
   defect: "a listed story whose hero claim lost its breaks_if, so the hub's promise that " +
           "each story states what would contradict it is false on that page again",
   inject: s => s.replace(/\n *"breaks_if": "A 2024 revision moves another state above Ohio[^\n]*/, "")},

  {gate: "breaksif", page: "peers", args: ["peers"],
   expect: /not directly under the first chart/,
   defect: "the breaks-if line back under the hero, where it shipped first and pushed four " +
           "first charts past their cold-open ceilings",
   inject: s => s.replace("</body>", '<script>setTimeout(() => document.querySelector(".hero .wrap")' +
     '.appendChild(document.querySelector(".pv-breaks")), 300)</script></body>')},

  {gate: "breaksif", page: "cost-scissors", args: ["cost-scissors"],
   expect: /not directly under the first chart/,
   defect: "on a story, the breaks-if line moved below the opening's prose, away " +
           "from the chart and the source line it must follow",
   inject: s => s.replace("</body>", '<script>setTimeout(() => document.querySelector(".hero .wrap")' +
     '.appendChild(document.querySelector(".pv-breaks")), 300)</script></body>')},

  {gate: "breaksif", page: "wages", args: ["wages"],
   expect: /a source line sits below the breaks-if line/,
   defect: "the first chart's source line below the breaks-if line, where opening the chart's " +
           "table pushes it out of sight (UI review, 11 December 2026)",
   inject: s => s.replace("</body>", '<script>setTimeout(() => { const l = document.querySelector(".pv-breaks"); ' +
     'let p = l.previousElementSibling; while (p && !p.matches("p.src")) p = p.previousElementSibling; ' +
     'if (p) p.before(l); }, 300)</script></body>')},

  {gate: "breaksif", page: "chain", args: ["chain"],
   expect: /after 768 to 1024px: the breaks-if line is not directly under the first chart/,
   defect: "the breaks-if line anchored once at load, left under chain's county map after a " +
           "narrow-to-wide resize made the chain diagram the first chart (Codex, PR #47)",
   inject: s => s.replace('addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => ' +
     'requestAnimationFrame(place), 150); });', "")},

  {gate: "disclosure", page: "sources", args: ["sources"],
   expect: /link to INTERNAL page \S+ carries no Internal tag/,
   defect: "the source guide linking an unlisted internal page with nothing to say it is " +
           "not for citation",
   inject: s => s.replace('` <span class="status-tag" data-status="INTERNAL">Internal</span>`', '""')},

  /* How this was made and checked, and Cite as (DECISIONS.md, 5 October 2026). */
  {gate: "disclosure", page: "peers", args: ["peers"],
   expect: /the byline credits .*Gemini/,
   defect: "a model credited on the byline's date line that the made-and-checked box does " +
           "not credit (PR review, 12 December 2026)",
   inject: s => s.replace('<span class="pv-credit-when"><span class="pv-revised">Revised',
     '<span class="pv-credit-when">Additional reporting by Gemini (Google) &middot; <span class="pv-revised">Revised')},

  {gate: "disclosure", page: "peers", args: ["peers"],
   expect: /no How this was made and checked box/,
   defect: "a page shipped without the box that says who made it, what its checks can " +
           "establish and how to cite it",
   inject: s => s.replace('await madeAndChecked(o.page || "index", manual.length, claims);', "")},

  {gate: "disclosure", page: "churn", args: ["churn"],
   expect: /byline Revised reads 2020-01-01/,
   defect: "a page rendering a revision date its citation record does not hold, so its " +
           "Revised date and cite version name a date nobody can trace",
   /* the bundle's inlined copy of _data/cite.json, which the page renders from */
   inject: s => s.replace(/("churn": \{[^}]*"revised": ")[^"]+/, (m, k) => k + "2020-01-01")},

  {gate: "disclosure", page: "accountability", args: ["accountability"],
   expect: /the box credits .*analysis and graphics by Codex \(OpenAI\).*; the byline credits/,
   defect: "the box crediting Codex with the analysis on a page whose byline credits Codex " +
           "only for updating the federal context (PR #46 review)",
   inject: s => s.replace('<span class="pv-made-credit">${credit}</span>',
     '<span class="pv-made-credit">Analysis and graphics by Claude (Anthropic) and Codex (OpenAI)</span>')},

  {gate: "consistency", page: "funding-map", file: "funding-map/data/funding.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[masthead\] funding-map/,
   defect: "a masthead calling the register's 13 August 2026 the newest retrieval while the " +
           "same file carries a USAspending check read on 1 September 2026 (PR #46 review)",
   inject: s => s.replace('  "as_of": "2026-09-01",\n', "")},

  {gate: "consistency", page: "index", file: "index/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[neo14-name\] index/,
   defect: "NEO-14 naming the chain register's PIC-12+2 counties",
   inject: s => s.replace("PIC-12+2 · Aug 2026", "NEO-14 includes Columbiana and Tuscarawas · Aug 2026")},

  {gate: "style", page: "accountability", args: ["accountability"], expect: /correction-newer-folded: Correction, 31 December 2099/,
   defect: "a superseded note shown alone while the newer notes fold under Earlier corrections " +
           "(accountability showed its 29 September note and folded the 2 November one, PR #100)",
   /* A newer note placed below the first moves into the fold. Its date is one no log note can
      pass, so the log adds none above it (footers now merge the log, PR #101): a 13 December
      date stopped firing the day the log gained a 14 December note for this page. */
   inject: s => s.replace("counts moved back a year. No number changed.</p>", "$&\n      <p>Correction, " +
     "31 December 2099. Was: a newer note. Is: folded.</p>")},

  {gate: "style", page: "peers", args: ["peers"],
   defect: "a bare acronym on first reference: AP's define-on-first-reference law, the " +
           "machine-checkable slice (a cold reader met EDA, APEX and an unexpanded PIC " +
           "with nothing, 2026-09-01)",
   inject: s => inBody(s, "<p>The XQZV filter excludes those counties " +
     "from every series on this page.</p>")},

  {gate: "style", page: "realwage", args: ["realwage"],
   defect: "a negative number printed with the ASCII hyphen instead of the true minus " +
           "(23 table cells shipped this way, found 2026-08-31)",
   inject: s => s.replace("</head>", "<style></style></head>")
                 .replace(/<body[^>]*>/, m => m + "<p>The gap widened by -14% this year.</p>")},

  {gate: "classes", page: "sources", file: "sources/index.html", args: ["sources"], expect: /unseen-footer-class/,
   defect: "an undefined footer class on a page styled through :has(footer.foot)",
   inject: s => s.replace('<footer class="foot">', '<footer class="foot unseen-footer-class">')},

  {gate: "centres", page: "chain", args: [".","chain"], expect: /panel-overflow/,
   defect: "the ribbon extends past its panel",
   inject: s => s.replace("</head>", "<style>.hero .wrap > .chainwrap{background:#073F49;padding:18px}.chainwrap #chain{width:calc(100% + 60px)}</style></head>")},

  {gate: "centres", page: "wages", args: [".", "wages"], expect: /wages 1280 p.lede: left/,
   defect: "a narrow lede pinned off the column centre",
   inject: s => s.replace("</head>", "<style>body:not(.hub) section.beat .wrap > .lede{width:488px;margin-inline:0!important}</style></head>")},

  {gate: "columns", page: "scorecard", args: ["scorecard"], expect: /sc cell spills:/,
   defect: "scorecard cells spill into their neighbours in a fixed 678px table",
   inject: s => s.replace("</head>", "<style>#board{width:678px!important}.sc{table-layout:fixed}</style></head>")},

  {gate: "columns", page: "timeline", args: ["timeline"], expect: /table scrolls below figure width/,
   defect: "the timeline archive scrolls in a 678px box on a wide screen",
   inject: s => s.replace("</head>", "<style>.tablewrap{width:678px!important}</style></head>")},

  {gate: "columns", page: "occupations", args: ["occupations"], expect: /table box at 850px/,
   defect: "a table that fits without scrolling takes a third desktop width",
   inject: s => s.replace("</head>", "<style>#paytable .pv-tablewrap{width:850px}</style></head>")},

  {gate: "columns", page: "wages", args: ["wages"], expect: /div.legend: .*width 980/,
   defect: "a legend at chart width",
   inject: s => s.replace("</head>", "<style>body:not(.hub) section.beat .legend{width:980px;max-width:none}</style></head>")},

  {gate: "measure", page: "wages", args: ["wages"], expect: /plant box at 488px/,
   defect: "a plant box narrowed to 488 pixels inside the text column",
   inject: s => s.replace("</head>", "<style>.pv-plant{width:488px}</style></head>")},

  {gate: "measure", page: "federal-money", args: ["federal-money"],
   defect: "measure-width prose on the wrong rail: table-drawer notes sat 678px wide at " +
           "the figure rail while every neighbour centred on the text rail (shipped on " +
           "five pages until 2026-09-01; a reader saw it before any gate)",
   inject: s => s.replace("</head>", "<style>.tnote{margin-left:40px !important;" +
     "margin-right:auto !important}</style></head>")},

  {gate: "measure", page: "churn", args: ["churn"],
   defect: "the compounding measure: a nested measure-capped box re-resolves 100% " +
           "against its parent and prose runs 488px wide (shipped 2026-08-31)",
   /* Recreates the defect by un-pinning --measure on the methodology grid, restoring
      the :root formula whose leftover 100% compounds inside the 678px container. */
   /* The fix moved from a literal pin on the grid to a 100% pin on its CHILDREN when
      the story layer arrived (two page measures), so the injection now overrides the
      children pin — the first version went stale within a day and reported BROKEN,
      which is the harness doing its job. */
   inject: s => s.replace("</head>", "<style>.pv-method-grid > *{--measure:" +
     "min(678px, calc(min(980px, 100%) * 0.72)) !important}</style></head>")},

  {gate: "coldopen", page: "churn", args: ["churn"],
   defect: "a page whose first chart sinks below its recorded budget (churn now opens on its chart, so the space goes above it)",
   inject: s => s.replace("</head>", "<style>.hero .byline{margin-bottom:1000px!important}</style></head>")},

  {gate: "style", page: "revisions", args: ["revisions"],
   defect: "an em-dash in published prose, which the house style law forbids",
   inject: s => s.replace(/<body[^>]*>/, m => m + '<p>A banned em-dash \u2014 here.</p>')},

  {gate: "style", page: "revisions", args: ["revisions"],
   defect: "a straight quote in published prose, still caught after the rule was narrowed",
   /* The quote rules were scoped to skip <pre>/.code on 2026-08-30, because a JSON
      request body is only valid with straight double quotes and the page hands one to the
      reader to paste. Narrowing a rule is exactly when it stops catching what it was
      written for, so the prose half is pinned here. The verbatim half cannot be expressed
      as an injection in this harness (it asserts injected=FAIL) and was checked by hand
      both ways when the change was made. */
   inject: s => s.replace(/<body[^>]*>/, m => m + '<p>A reader said "this is prose" here.</p>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a phrasing a published correction withdrew, printed again outside a correction note",
   /* The relapse that motivated the check: the h2 the 2026-09-28 correction rewrote. */
   /* Retargeted 2026-12-12: the rebuilt page has no such h2, so the relapse goes in as a
      visible paragraph that cannot go stale with the next rewrite. */
   inject: s => s.replace("</main>", "<p>Joint work fell as a share of Akron’s output.</p></main>")},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing split by hidden text, beside a correction label the prose only quotes",
   /* Both review families got past the first version of the check this way (2026-09-29):
      the hidden span broke the match, and the quoted label passed for a dated note. */
   inject: s => inBody(s, '<body><p>The log’s “Correction, 28 September 2026” entry. Joint<span hidden>x</span> work rose.</p>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing split by an inline-flex pill, in the card beside a correction note",
   /* The confirmation round got past the second version this way (2026-09-29): the
      pill broke the phrase, and a note in one inline-block card exempted the next. */
   inject: s => inBody(s, '<body><div><div style="display:inline-block">Correction, 28 September 2026: a count.</div><div style="display:inline-block">Joint <span style="display:inline-flex">work</span> rose.</div></div>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing split by a button, in a display:contents flex item beside a correction note",
   /* The third round got past the third version this way (2026-09-29): a control the
      list of inline tags missed broke the phrase, and display:contents let a note in one
      flex item exempt the next. */
   inject: s => inBody(s, '<body><div style="display:flex"><div style="display:contents">Correction, 28 September 2026: a count.</div><div style="display:contents">Joint <button>work</button> rose.</div></div>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing whose word boundary is lost where two flex items join",
   /* The fourth round got past the fourth version this way (2026-09-29): reading flex
      items as one passage ran "Current" into "Joint work" as "CurrentJoint work", which
      the \b in the listed pattern does not match. */
   inject: s => inBody(s, '<body><div style="display:flex;gap:2rem"><p>Current</p><p>Joint work rose.</p></div>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing split by a table cell, behind a correction label a filter hides",
   /* The fourth round got past the fourth version this way too (2026-09-29): a table part
      was not walked through, and text a filter made transparent still wrote a dated note. */
   inject: s => inBody(s, '<body><p><span style="filter:opacity(0)">Correction, 28 September 2026: </span>Joint <span style="display:table-cell">work</span> rose.</p>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing inside one of two flex items, with an inline box inside a word",
   /* Round 15 of review (2026-09-29): the spaced reading broke the line at every box, so
      "Jo<span style=display:-webkit-inline-box>int</span>" read "Jo int", while the
      joined reading ran the flex items together as "CurrentJoint". */
   inject: s => inBody(s, '<body><div style="display:flex;gap:2rem"><p>Current</p><p>Jo<span style="display:-webkit-inline-box">int</span> work rose.</p></div>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing passed as quoted because a visible closing quote was judged hidden",
   /* Round 15 of review (2026-09-29): a transform on a plain inline span does nothing, but
      the gate dropped the span's closing quote as scaled to zero, so the phrase after it
      read as inside “Old ... “New”. */
   inject: s => inBody(s, '<body><p>“Old<span style="transform:scale(0)">”</span> Joint work rose. “New”</p>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing passed as corrected by a note turned edge-on",
   /* Round 16 of review (2026-09-29): rotateX(90deg) inside rotateX(-90deg) is drawn flat,
      so each span is edge-on and the note unseen, but the 3D product of the two
      rotations cancelled and the gate read the note as visible. */
   inject: s => inBody(s, '<body><p><span style="display:inline-block;transform:rotateX(90deg)"><span style="display:inline-block;transform:rotateX(-90deg)">Correction, 28 September 2026: </span></span>Joint work rose.</p>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing split by an item nested in an inline box inside a word",
   /* Round 16 of review (2026-09-29): the <b> is an item of the inline box, and the
      spaced reading broke there, though the box sits in the word's line: "Jo int". */
   inject: s => inBody(s, '<body><div style="display:flex;gap:2rem"><p>Current</p><p>Jo<span style="display:-webkit-inline-box"><b>int</b></span> work rose.</p></div>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing read as quoted because a closing quote kept in 3D was dropped",
   /* Round 17 of review (2026-09-29): under transform-style: preserve-3d the two rotations
      cancel and the closing quote shows, but the gate flattened every box, dropped the
      quote, and read the phrase as inside “Old ... “New”. */
   inject: s => inBody(s, '<body><p><span style="visibility:hidden">Correction, 28 September 2026: </span>“Old<span style="display:inline-block;transform:rotateX(90deg);transform-style:preserve-3d"><span style="display:inline-block;transform:rotateX(-90deg)">”</span></span> Joint work rose. “New”</p>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing split by a block nested in an inline box inside a word",
   /* Round 17 of review (2026-09-29): the round-16 fix exempted only an inline item, and
      a display:block item still broke "Jo int", though the box sits in the word's line. */
   inject: s => inBody(s, '<body><div style="display:flex;gap:2rem"><p>Current</p><p>Jo<span style="display:-webkit-inline-box"><b style="display:block">int</b></span> work rose.</p></div>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing run into the word before it, across a full-width inline box",
   /* Round 18 of review (2026-09-29): the round-17 fix read the edge of an inline box as
      no break, so "Current" and a block inside a full-width inline-block, on two lines,
      read "CurrentJoint work". */
   inject: s => inBody(s, '<body><div>Current<span style="display:inline-block;width:100%"><b style="display:block">Joint work rose.</b></span></div>')},

  /* Round 18 of review (2026-09-29) found more ways the browser draws a note that the
     gate's emulation of transforms and compositing drew differently. The gate stopped
     emulating: any exemption resting on text drawn by such a style is refused, and says so. */
  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /cannot confirm the note is seen/,
   defect: "a withdrawn phrasing passed as corrected by a note turned edge-on across a plain inline span",
   inject: s => inBody(s, '<body><p><span style="display:inline-block;transform:rotateX(90deg);transform-style:preserve-3d"><span><span style="display:inline-block;transform:rotateX(-90deg)">Correction, 28 September 2026: </span></span></span>Joint work rose.</p>')},
  ...["will-change:opacity", "backdrop-filter:blur(1px)", "perspective:100px", "contain:layout",
      "overflow:clip"].map(style => (
  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /cannot confirm the note is seen/,
   defect: `a withdrawn phrasing passed as corrected by a note turned edge-on, flattened by ${style}`,
   inject: s => inBody(s, `<body>${turned(style)}`)})),
  ...["display:inline-block;contain:size;overflow:clip", "-webkit-mask-image:linear-gradient(transparent,transparent)",
      "filter:opacity(1%)"].map(style => (
  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /cannot confirm the note is seen/,
   defect: `a withdrawn phrasing passed as corrected by a note hidden by ${style}`,
   inject: s => inBody(s, `<body><p><span style="${style}">Correction, 28 September 2026: </span>Joint work rose.</p>`)})),
  /* clip takes effect only on an absolutely positioned box, which is a block of its own, so
     the clipped note is not in the phrase's line and fails before the drawn rule is asked */
  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing passed as corrected by a note hidden by clip:rect(0 0 0 0)",
   inject: s => inBody(s, '<body><p><span style="position:absolute;clip:rect(0 0 0 0)">Correction, 28 September 2026: </span>Joint work rose.</p>')},

  /* Follow-ups of 2026-09-30. */
  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing spanning two flex items, exempted by a note in the first item alone",
   /* The note's box holds "Joint" and not "work", so the phrase is not in the note's line. */
   inject: s => inBody(s, '<body><div style="display:flex"><span>Correction, 28 September 2026: Joint</span><span>work rose.</span></div>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /withdrawn:joint work/,
   defect: "a withdrawn phrasing after a line break the tight reading lost inside an inline box",
   /* "Current" sits on the inline box's last line, beside "rose.", not beside "Jo"; the
      tight reading let the inline box undo the block's break and read "CurrentJoint". */
   inject: s => inBody(s, '<body><div>Current<span style="display:inline-block"><b style="display:block">Jo<span style="display:inline-block">int</span> work</b><b style="display:block">rose.</b></span></div>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /cannot confirm the note is seen/,
   defect: "a withdrawn phrasing passed as corrected by a note cut off by overflow:hidden",
   inject: s => inBody(s, '<body><div style="overflow:hidden;height:2px">Correction, 28 September 2026: Joint work rose.</div>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /cannot confirm the note is seen/,
   defect: "a withdrawn phrasing passed as corrected by a note in an inline span under content-visibility:hidden",
   inject: s => inBody(s, '<body><p><span style="content-visibility:hidden">Correction, 28 September 2026: </span>Joint work rose.</p>')},

  {gate: "style", page: "collaboration", args: ["collaboration"], expect: /cannot confirm the note is seen/,
   defect: "a withdrawn phrasing passed as corrected by a note under display:contents and content-visibility:hidden",
   inject: s => inBody(s, '<body><div><p style="display:contents;content-visibility:hidden">Correction, 28 September 2026: Joint work rose.</p></div>')},

  {gate: "style", page: "programs", args: ["programs"], expect: /withdrawn:graduated two polymer undergraduates/,
   defect: "a phrasing withdrawn before the list existed (2026-09-01), printed again",
   inject: s => inBody(s, "<body><p>Akron graduated two polymer undergraduates.</p>")},

  /* Text a script writes only after a click: the rendered walk reads the default state, and
     cost-scissors printed its withdrawn "winning seat" in the seat selector's reading after
     a tap, which passed (2026-09-30). The script scan must find it in the source. The
     selector is gone (9 December 2026); the fixture plants it in the ladder's hover text. */
  {gate: "style", page: "cost-scissors", file: "cost-scissors/app.js", args: ["cost-scissors"],
   expect: /withdrawn:winning seat: cost-scissors\/app\.js:\d+ \(script\)/,
   defect: "a withdrawn phrasing written into the page only after a control is used",
   inject: s => s.replace("${STAGE[s.stage].n} stage<br>", "the winning seat<br>")},

  /* The one fixture that must PASS: a bare dated note exempts. The drawn rule compares
     computed values with defaults as strings (zoom "1", clip "auto" ...), so a Chromium that
     serialises one differently would refuse every note on the site; this fails first, and
     names the cause, instead of five live exemptions flipping at once. */
  {gate: "style", page: "collaboration", args: ["collaboration"], exempt: true,
   expect: /passed as a dated correction note[\s\S]*collaboration: withdrawn:joint work: \S*rrection, 10 December 2026: Joint work rose/,
   defect: "a bare dated correction note, which must exempt the phrase it corrects",
   /* dated after the page's newest note, so the footer stays newest first */
   inject: s => s.replace("<h2>Corrections</h2>", '<h2>Corrections</h2><p>Correction, 10 December 2026: Joint work rose.</p>')},

  {gate: "style", page: "reach", args: ["reach"], expect: /correction-outside-footer/,
   defect: "a correction left under a story heading",
   inject: s => s.replace("</h2>", "</h2><p>Correction: the chart used an old count.</p>")},

  /* From the 2026-10-04 review fixes (PR A). Each puts back the exact text that shipped. */
  {gate: "style", page: "federal-money", args: ["federal-money"], expect: /footprint-relationship/,
   defect: "the footprint line naming the four counties NEO-14 adds and not the two it leaves " +
           "out, so twelve plus four reads as fourteen (six pages until 2026-10-04)",
   inject: s => s.replaceAll("; NEO-14 in turn leaves out Ashtabula and Trumbull. The two share ten counties.", ".")},

  {gate: "style", page: "sources", args: ["sources"], unrendered: "a link address", expect: /href-template: https:\/\/educationdata/,
   defect: "a dataset name linked to an API pattern with a literal {year}, a server error " +
           "for every reader who followed it (IPEDS directory, until 2026-10-04)",
   inject: s => s.replace("const home = s => s.docs || (s.url && !/[{}]/.test(s.url) ? s.url : null);",
                          "const home = s => s.url;")},

  {gate: "style", page: "index", args: ["index"], unrendered: "a link address", expect: /href-raw-markdown: \.\.\/CORRECTIONS\.md/,
   defect: "the front page's correction-log link opening raw Markdown source (until 2026-10-04)",
   inject: s => s.replace('href="../corrections/">Corrections log',
                          'href="../CORRECTIONS.md">Corrections log')},

  {gate: "style", page: "wages", args: ["wages"], expect: /correction-outside-footer/,
   defect: "a dated correction note between the byline and the headline figure, so a reader " +
           "meets a finding's history before the finding (four pages until 2026-10-04, D3)",
   inject: s => s.replace(/(<p class="byline">By <b>John Swanson<\/b>[\s\S]*?<\/p>)/,
     '$1\n<p class="byline"><b>Correction, September 28, 2026:</b> the headline said pay was level.</p>')},

  {gate: "consistency", page: "corrections", file: "corrections/data/corrections.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[corrections\] corrections\/data\/corrections\.json/,
   defect: "the rendered corrections log missing an entry CORRECTIONS.md carries, so the log " +
           "every page links to is short of the record (D3)",
   inject: s => { const d = JSON.parse(s); d.entries.splice(3, 1); return JSON.stringify(d, null, 1) + "\n"; }},

  {gate: "consistency", page: "corrections", file: "corrections/data/corrections.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /does not render the Markdown word for word/,
   defect: "a rendered entry missing a word its Markdown carries (the renderer once read " +
           "\"2020.\" at the start of a wrapped line as a list number and dropped it)",
   inject: s => s.replace("rather than 2020", "rather than")},

  {gate: "consistency", page: "corrections", file: "CORRECTIONS.md",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /resolve to no page/,
   defect: "a page named in a heading's italics that no page answers to, so its count " +
           "silently loses the entry (\"front page\" dropped from index, PR #49 review)",
   inject: s => s.replace("timeline, sources, front page*", "timeline, sources, frontpage*")},

  {gate: "disclosure", page: "wages", args: ["wages"], expect: /corrections line reads/,
   defect: "the how-we-checked box counting a page's corrections differently from the log " +
           "every count is read from (D3)",
   inject: s => s.replace(/(data-pv-file="corrections_by_page.json">[\s\S]*?"wages": \[\s*)\{[^}]*\},\s*/, "$1")},

  {gate: "consistency", page: "corrections", file: "_data/corrections_by_page.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[corrections\] wages/,
   defect: "a page's correction summary counting an entry the log does not attribute to it",
   inject: s => { const d = JSON.parse(s); d.pages.wages.push({...d.pages.index[0]}); return JSON.stringify(d, null, 1) + "\n"; }},

  {gate: "style", page: "federal-money", args: ["federal-money"], expect: /withdrawn:still running/,
   defect: "a fiscal year called \"still running\" on a snapshot taken before it ended, false " +
           "from 30 September 2026 with every number on the page unchanged",
   inject: s => s.replace("covers part of fiscal 2026.", "$& Fiscal 2026 is still running.")},

  {gate: "claims", page: "cost-scissors", file: "cost-scissors/data/gas-coverage.json",
   command: "python3", args: ["_data/build/verify_claims.py", "cost-scissors"],
   expect: /FAIL.*cs-gas-coverage-latest/,
   defect: "the reported Ohio share changes while the section still prints 1.0%",
   inject: s => {
     const data = JSON.parse(s);
     data.series.N3035OH4["2025"] = 1.9;
     return JSON.stringify(data, null, 2) + "\n";
   }},

  {gate: "provenance", page: "cost-scissors", args: ["cost-scissors"], expect: /UNCREDITED.*eia_prices/,
   defect: "Cost Scissors loses its EIA price series credit",
   file: "_data/SOURCES.json",
   inject: s => s.replace('"cost-scissors": ["fred", "bls_cpi", "eia_gas_coverage", "eia_prices"]',
                          '"cost-scissors": ["fred", "bls_cpi", "eia_gas_coverage"]')},
  {gate: "provenance", page: "cost-scissors", args: ["cost-scissors"],
   defect: "a page crediting a federal source it has never read",
   /* Injected into SOURCES.json rather than the artifact, so this case names its own file.
      This is the entry exactly as it shipped: cost-scissors is built from FRED price
      series and credited the BLS employment census for months. */
   file: "_data/SOURCES.json",
    inject: s => {
      const registry = JSON.parse(s);
      registry.by_artifact["cost-scissors"].push("qcew");
      return JSON.stringify(registry, null, 1) + "\n";
    }},

  {gate: "provenance", page: "funding-map", args: ["funding-map"],
   defect: "a page whose reproduce panel describes a source pull it never used: the funding " +
           "map, built from signed award documents, listed the USAspending contract recipe " +
           "(ER-04, 2026-10-04)",
   file: "_data/SOURCES.json",
    inject: s => {
      const registry = JSON.parse(s);
      registry.by_artifact["funding-map"].push("usaspending");
      return JSON.stringify(registry, null, 1) + "\n";
    }},

  {gate: "style", page: "laborshed", args: ["laborshed"], expect: /bare-first-reference:LODES/,
   defect: "an acronym left unexpanded in a source line, passed for weeks by a silent debt entry " +
           "(laborshed's LODES, F§15, 2026-10-04)",
   inject: s => s.replace("the Census Bureau’s Origin-Destination Employment Statistics (LODES):", "the Census Bureau’s LODES:")},

  {gate: "claims", page: "patents", file: "patents/data/patents-no-us-inventor.json",
   command: "python3", args: ["_data/build/verify_claims.py", "patents"],
   expect: /FAIL[^\n]*pat-grant-years/,
   defect: "one additional confirmed grant in the 2025 polymer row",
   inject: s => {
     const snapshot = JSON.parse(s);
     const row = snapshot.rows.find(row => row.year === 2025);
     row.all_abroad++;
     row.with_us--;
     return JSON.stringify(snapshot, null, 2) + "\n";
   }},

  {gate: "style", page: "patents", args: ["patents"], expect: /stale-debt:HTTP/,
   defect: "an acronym debt entry the page no longer needs, which would excuse the next bare " +
           "reference without anyone seeing it",
   inject: s => s.replace(/<body[^>]*>/, m => m + "<p>HTTP (the protocol a browser speaks) carries every request here.</p>")},

  {gate: "style", page: "peers", args: ["peers"], unrendered: "a link address", expect: /withdrawn-link:/,
   defect: "a withdrawn citation coming back as a link address, which the text walk never " +
           "reads (Michelin's 2024 anniversary post, U P1, 2026-10-04)",
   inject: s => s.replace('href="https://michelinmedia.com/about/"',
                          'href="https://michelinmedia.com/pages/blog/detail/article/c0/a1370/"')},

  {gate: "style", page: "funding-map", args: ["funding-map"], expect: /case-mangled:uSA/,
   defect: "a data string lowercased at its first letter to sit mid-sentence, printing " +
           "\"uSAspending\" in a recipient panel only a deep link opens (PR #43, 2026-10-04); " +
           "re-anchored 13 Dec 2026 on the award table's Huntsman note when the panel was cut",
   inject: s => s.replace("but USAspending, the federal spending database,",
     "but uSAspending, the federal spending database,")},

  {gate: "alttext", page: "wages", args: ["wages"],
   defect: "a chart shipped with no accessible description at all",
   /* The structural half of the description defect. The SEMANTIC half, a description that
      states a true-looking count which is simply wrong, is not gateable and is pinned by a
      claim instead; see the header of tools/alttext.mjs. */
   inject: s => s.replace(/<title id="prem-t">[\s\S]*?<\/title>/, "")},

  {gate: "figures", page: "cluster-health", args: ["cluster-health"],
   defect: "a page stating an amount for a quantity the public record cannot show",
   /* Anchored on <body> rather than a page-specific class: the first draft keyed on
      `<p class="stand">` and the fixture went stale the moment that page was restructured,
      which the harness caught and reported as stale rather than as a passing gate. */
   inject: s => s.replace(/<body[^>]*>/, m => m + '<p>The award is signed, none of it spent.</p>')},

  {gate: "nouns", page: "churn", prepare: ["tools/pagetext.mjs", "churn"],
   command: "python3", args: ["_data/build/verify_nouns.py", "churn"],
   expect: /\(0 could not be inspected, [1-9]\d* of \d+ occurrence\(s\) missing/,
   defect: "the right number, the wrong noun beside it — the atlas shape " +
           "(41 institutions printed as '41 recorded polymer awards', 2026-09-28)",
   /* Dropping "headcount" from beside churn's 17,725 reproduces the atlas shape: a true
      number, now missing the word it counts. */
   inject: s => s.replace("by the headcount at the start of each quarter, 17,725",
                          "by the total at the start of each quarter, 17,725")},

  /* A date is not a figure: timeline binds 11 to "research contributions", and the
     generated "Revised 11 December 2026" line read as a second, unbound 11. */
  {gate: "nouns", page: "timeline", prepare: ["tools/pagetext.mjs", "timeline"],
   command: "python3", args: ["_data/build/verify_nouns.py", "timeline"], exempt: true,
   defect: "a dated 11 inside <time>, which a figure bound to 11 must not read as its own",
   inject: s => s.replace(/<body[^>]*>/, m => m + '<p>Revised <time datetime="2026-11-11">11 November 2026</time>.</p>')},

  {gate: "nouns", page: "timeline", prepare: ["tools/pagetext.mjs", "timeline"],
   command: "python3", args: ["_data/build/verify_nouns.py", "timeline"],
   expect: /tl-heritage-count[\s\S]*\(0 could not be inspected, [1-9]\d* of \d+ occurrence\(s\) missing/,
   defect: "a real 11 with no noun beside it, which the date exemption must not cover",
   inject: s => s.replace(/<body[^>]*>/, m => m + '<p>The desk found 11 more.</p>')},

  {gate: "nouns", page: "atlas", prepare: ["tools/pagetext.mjs", "atlas"],
   command: "python3", args: ["_data/build/verify_nouns.py", "atlas"],
   expect: /\(0 could not be inspected, [1-9]\d* of \d+ occurrence\(s\) missing/,
   defect: "a wrong count beside a date: dropping the date's words pulled 'Institutions' inside " +
           "the window and '41 awards' passed (PR #100 review); masking its digits keeps the distance",
   inject: s => s.replace("</main>", '<p>Institutions that filed their reports by <time ' +
     'datetime="2023-12-31">31 December 2023</time> recorded 41 awards.</p></main>')},

  {gate: "nouns", page: "atlas", prepare: ["tools/pagetext.mjs", "atlas"],
   command: "python3", args: ["_data/build/verify_nouns.py", "atlas"],
   expect: /\(0 could not be inspected, [1-9]\d* of \d+ occurrence\(s\) missing/,
   defect: "the atlas relapse itself: the right noun one clause back, the wrong one beside " +
           "the figure ('147 institution records since 1991; 41 recorded polymer awards')",
   /* Grok's refute, 2026-09-28: with "institution records" four words before the 41, the
      8-word window passed this exact relapse. The window now stops at the clause. */
   /* Global since 2026-10-05: the page now quotes this sentence again in its "What would
      prove this page wrong" list, and a first-match edit hit that copy, leaving the
      headline intact and the fixture passing. */
   /* Retargeted 2026-12-12: the rebuilt page dropped that sentence, so the two-clause
      relapse goes in as a visible paragraph that cannot go stale with the next rewrite. */
   inject: s => s.replace("</main>", "<p>147 institution records since 1991; 41 recorded polymer awards in 2023.</p></main>")},

  {gate: "consistency", page: "sources", file: "index/data/counts.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[published-register\] checks\.n_claims/,
   defect: "the sources page's copied claim census drifting from the generated index census",
   /* Mutate only the independently owned page row. Leaving both copied summaries stale
      ensures that an implementation which trusts counts.total_claims cannot pass its own
      fixture; the guard must re-derive the census exactly as derive_sources.py does. */
   inject: s => {
     const d = JSON.parse(s);
     d.pages.wages.claims += 1;
     return JSON.stringify(d, null, 1) + "\n";
   }},

  /* From the PR #33 and #36 reviews (Codex, 2026-09-30), which delayed the web font by
     hand. #dir, not #map: the map never redraws on a font load, so it cannot lose focus.
     Each injection swaps in a whole earlier onFonts helper. */
  {gate: "fontfocus", page: "reach", file: "reach/app.js", args: ["reach:dir"],
   expect: /focus lost/,
   defect: "a font-load redraw that replaces the focused chart mark and drops the reader on " +
           "<body> (the onFonts helper before PR #33)",
   inject: s => s.replace(ON_FONTS, "const onFonts = redraw => {\n" +
     '  document.fonts.forEach(f => { if (f.status === "loading") f.loaded.then(() => redraw(), () => {}); });\n' +
     '  document.fonts.addEventListener("loadingdone", () => redraw());\n};')},

  {gate: "fontfocus", page: "reach", file: "reach/app.js", args: ["reach:dir"],
   expect: /focus moved \d+ times/,
   defect: "focus restored once per arriving face and again on loadingdone, so a screen " +
           "reader announces the same mark several times (PR #33 as merged)",
   inject: s => s.replace(ON_FONTS, KEEP +
     '  document.fonts.forEach(f => { if (f.status === "loading") f.loaded.then(keep, () => {}); });\n' +
     '  document.fonts.addEventListener("loadingdone", keep);\n};')},

  {gate: "fontfocus", page: "reach", file: "reach/app.js", args: ["reach:dir"],
   expect: /no redraw while a face was still loading/,
   defect: "one redraw only after every face has landed, so the chart keeps fallback " +
           "measurements under Lato while one face loads (clipped 'North Carolina' on peers " +
           "at 768px on Linux; PR #36 as first written)",
   inject: s => s.replace(ON_FONTS, KEEP +
     "  let queued = false;\n  const settle = () => {\n    if (queued) return;\n    queued = true;\n" +
     '    requestAnimationFrame(() => { queued = false; if (document.fonts.status !== "loading") keep(); });\n  };\n' +
     '  if (document.fonts.status === "loading") document.fonts.ready.then(settle, () => {});\n' +
     '  document.fonts.addEventListener("loadingdone", settle);\n};')},

  /* The roving tab stop of 4 October 2026 has to follow focus, or the reader the font-load
     redraw hands back to their mark is handed a chart whose one Tab stop is elsewhere. */
  {gate: "fontfocus", page: "peers", file: "_shared/picviz.js", args: ["peers:states"],
   expect: /Tab stop/,
   defect: "a roving tab stop that stays on the first mark when focus is restored to another " +
           "one after the font-load redraw",
   inject: s => s.replace('document.addEventListener("focusin", e => {',
                          'document.addEventListener("focusin-off", e => {')},

  /* tools/access.mjs, added 4 October 2026 from the multi-persona audit and the usability
     review. Each injection puts back a defect the site shipped until that day. */
  {gate: "access", page: "peers", args: ["peers"], expect: /takes \d+ Tab stops/,
   defect: "every chart mark its own Tab stop (198 on peers before 4 October 2026, ER-02)",
   inject: s => s.replace("    enlist(node);\n", '    node.setAttribute("tabindex", "0");\n')},

  {gate: "access", page: "wages", args: ["wages"], expect: /no "Skip the chart" control/,
   defect: "a chart with no bypass before it in the Tab order (ER-02)",
   inject: s => s.replace("skipFor(g).hidden = !vis.length;", "void vis;")},

  {gate: "access", page: "peers", args: ["peers"], expect: /twin table holds 25 rows for 155/,
   defect: "the metro table holding the top 25 of the 155 metros plotted above it (ER-07)",
   inject: s => s.replace("const rows = ranked.map(", "const rows = ranked.slice(0, 25).map(")
                 .replace("ids: ranked.map(r => r.area)", "ids: ranked.slice(0, 25).map(r => r.area)")},

  {gate: "access", page: "wages", args: ["wages"], expect: /no live region it names/,
   defect: "a county button that rewrites the verdict with no live region (ER-10)",
   inject: s => s.replace('<p class="verdict" id="verdict" role="status" aria-live="polite"></p>',
                          '<p class="verdict" id="verdict"></p>')},

  {gate: "access", page: "peers", args: ["peers"], expect: /no accessible name/,
   defect: "a rendered link whose only content is an unlabelled graphic",
   inject: s => inBody(s, '<p><a href="../wages/"><svg width="12" height="12"></svg></a></p>')},

  {gate: "access", page: "404", file: "404.html", args: ["404"], expect: /no element with id "stories"/,
   defect: "a 404 page whose story-list link points at nothing",
   inject: s => s.replace("/evidence-room/index/#alltitle", "/evidence-room/index/#stories")},
  {gate: "access", page: "404", file: "404.html", args: ["404"],
   expect: /404\s+FAIL\s+the site stylesheet did not load/,
   defect: "the shared sheet missing behind an inline fallback that keeps the masthead opaque (PR #100 review)",
   inject: s => s.replace(/<link rel="stylesheet" href="[^"]*pic-viz\.css">/, "<style>.mast{background:#eee}</style>")},
  {gate: "access", page: "404", file: "404.html", args: ["404"],
   expect: /404\s+FAIL\s+the masthead is not the template's white one \(rgb\(20, 26, 28\)\)/,
   defect: "a dark masthead under the template's dark ink, with the sheet loaded (PR #100 review)",
   inject: s => s.replace("</head>", "<style>.mast{background:#141a1c!important}</style></head>")},

  /* Re-anchored December 2026: the hero went white, so the defect is a pale byline on white,
     on a story page (the hub's restyle is separate). Six elements of the byline row fail. */
  {gate: "verify", page: "cluster-health", args: ["cluster-health"], expect: /1440:contrast \d+ under AA: p\.byline/,
   defect: "the hero byline at #9CC4CA, 3.62:1 on the teal hero (ER-11); 1.88:1 on today's white one",
   inject: s => s.replace("line-height:1.5;color:var(--muted)}", "line-height:1.5;color:#9CC4CA}")},

  /* From the Codex review of PR #44 (4 October 2026). */
  {gate: "access", page: "funding-map", args: ["funding-map"], expect: /390: chart #open takes \d+ Tab stops/,
   defect: "the phone form of a chart left with every recipient card a Tab stop, which a " +
           "1440-only walk passed; re-anchored 13 Dec 2026 on the recipient strip's marks when " +
           "the card view was cut",
   inject: s => s.replace("add('circle', { cx: x, cy: y, r: M ? 2.4 : 2.6, fill: MARK });",
     "add('circle', { cx: x, cy: y, r: M ? 2.4 : 2.6, fill: MARK, tabindex: 0 });")},

  {gate: "access", page: "peers", args: ["peers"], expect: /drops focus to <body>/,
   defect: "a search that redraws the scatter after the reader has Tabbed onto a dot, dropping " +
           "them on <body>",
   inject: s => s.replace('"#scatter [aria-label]"', '"#scatter [aria-label=none]"')},

  {gate: "onestyle", page: "timeline", args: ["timeline"], expect: /unseen: img/,
   defect: "a large image outside the named archive photographs on a story, which no gate can inspect",
   inject: s => s.replace("</main>", '<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" width="400" height="200" alt=""></main>')},

  /* From the review round of 5 October 2026. */
  {gate: "access", page: "chain", args: ["chain"], expect: /pressing Feedstock[^;]* drops focus to <body>/,
   defect: "a stage or county press that redraws the ribbon and the map and drops the keyboard " +
           "reader on <body>",
   inject: s => s.replace("  renderAll();\n  if (key && !a.isConnected) {", "  renderAll();\n  if (false) {")},

  {gate: "access", page: "timeline", args: ["timeline"], expect: /closing the panel with Escape leaves focus on <body>/,
   defect: "closing an event's detail panel leaving focus on <body>, not the mark that opened it",
   inject: s => s.replace("const o = opener; opener = null;", "const o = null; opener = null;")},

  /* From the fresh-access review of 1 November 2026. */
  {gate: "access", page: "occupations", args: ["occupations"],
   expect: /chart #\S+ announces \d+ drawn label\(s\) beside its marks' own descriptions/,
   defect: "every chart point announced twice: its drawn label, then its mark's aria-label",
   inject: s => s.replace('t.setAttribute("aria-hidden", "true");\n        else t.removeAttribute("aria-hidden");',
                          'void 0;\n        else void 0;')},

  {gate: "access", page: "occupations", args: ["occupations"],
   expect: /chart #pay hides \d+ drawn annotation\(s\) that no mark, description or table carries/,
   defect: "every drawn chart label hidden, taking occupations' \"Akron 7% under the nation\" out " +
           "of the accessibility tree with nothing else saying it (Codex, 1 November 2026)",
   inject: s => s.replace('if (t.classList.contains("pv-tick") || saidAlready(t.textContent, said)) t.setAttribute',
                          'if (true) t.setAttribute')},

  /* Re-anchored December 2026: a fold now follows atlas's map, so the old code lands on its
     summary there. Chain's map is still followed by another chart's bypass. */
  {gate: "access", page: "chain", args: ["chain"],
   expect: /"Skip the chart" before #map lands on another chart's "Skip the chart"/,
   defect: "a map's bypass landing on the next chart's bypass rather than the map's directory (atlas, until 1 November 2026)",
   inject: s => s.replace("if (own) { own.focus(); return; }", "")
                 .replace('!n.classList.contains("pv-skipchart") &&', "")},

  {gate: "access", page: "occupations", args: ["occupations"],
   expect: /masthead logo is announced beside the link that names it/,
   defect: "the masthead logo carrying aria-label \"Polymer Industry Cluster\" beside the link of the same name",
   inject: s => s.replace('class="pv-mark" viewBox="-30 -30 289.182 294.048" aria-hidden="true"',
                          'class="pv-mark" viewBox="-30 -30 289.182 294.048" role="img" aria-label="Polymer Industry Cluster"')},

  ...["value-per-worker", "forty-billion", "collaboration", "reach", "cost-scissors", "realwage", "revisions", "atlas"].map(page => ({
    gate: "verify", page, args: [page], expect: /nojs:notice says charts and tables need JavaScript/,
    defect: "the JavaScript-off notice says tables need scripting",
    inject: s => s.replace(/To see this page’s charts? you need JavaScript;/,
                          "This page’s charts and tables need JavaScript;"),
  })),
  {gate: "verify", page: "atlas", args: ["atlas"], expect: /nojs:1 of 1 text-version block\(s\) shown with scripting off/,
   defect: "a story that, with scripting off, loses its revision date, breaks-if line and citation",
   inject: s => s.replace(/<noscript><div class="pv-nojs">[\s\S]*?<\/noscript>/, "")},

  {gate: "verify", page: "realwage", args: ["realwage"], expect: /nojs:text version lacks This finding breaks if:/,
   defect: "a no-script byline block without the hero's breaks-if line, on a page whose hero declares one",
   inject: s => s.replace(/<p><b>This finding breaks if:<\/b>[^\n]*<\/p>\n/, "")},

  {gate: "consistency", page: "occupations", file: "occupations/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[static\] occupations\s+the static nojs-byline region is stale/,
   defect: "the no-script text version still printing an old \"This finding breaks if\" after claims.json moved on",
   inject: s => s.replace("<b>This finding breaks if:</b> A new national staffing release",
                          "<b>This finding breaks if:</b> A national staffing release")},

  {gate: "consistency", page: "wages", file: "wages/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[static\] wages\s+no <!-- pv:static nojs --> region/,
   defect: "a prototype page with no no-script region, so its do-not-cite sentence vanishes without scripting",
   inject: s => s.replace(/<!-- pv:static nojs -->[\s\S]*?<!-- \/pv:static -->\n/, "")},

  {gate: "style", page: "cluster-health", args: ["cluster-health"], expect: /withdrawn:fy2026 is still open/,
   defect: "\"FY2026 is still open\" on a dated snapshot, which the withdrawn pattern missed because " +
           "its optional space compiled to a required one. Anchored in the five-measure table the page " +
           "renders, not the inlined health.json, which the style gate does not read",
   inject: s => s.replace("<td>$41.22M in FY2025</td>", "<td>$41.22M in FY2025; FY2026 is still open</td>")},

  {gate: "style", page: "churn", args: ["churn"], expect: /withdrawn:today:.*28 today/,
   defect: "\"today\" against a dated snapshot (churn's 55-and-older share, to 2025Q3)",
   inject: s => s.replace("about 28 in the year to 2025Q3.", "about 28 today.")},

  /* Re-anchored December 2026 (white hero, sentence-case question line in --muted). */
  {gate: "verify", page: "cluster-health", args: ["cluster-health"], expect: /eyebrow[^,]* 3\.06:1/,
   defect: "the question line under AA (the brand lime on the teal hero at 4.12:1, exempt until 5 October 2026; here a pale grey on white)",
   inject: s => s.replace(".eyebrow{margin:0 0 8px;font-size:var(--fs-4);font-weight:700;color:var(--muted)}",
                          ".eyebrow{margin:0 0 8px;font-size:var(--fs-4);font-weight:700;color:#8E9591}")},

  /* Moved from funding-map to cluster-health in the W4 content PR: funding-map's eyebrow became
     a short kicker that ends before the glow, so the injection no longer reached it there. */
  {gate: "verify", page: "cluster-health", args: ["cluster-health"], expect: /1440:contrast-rendered[^:]*: p\.eyebrow/,
   defect: "the hero's radial glow under the eyebrow, 4.35:1 at 1440 (funding-map's, then cluster-health's), " +
           "which the ancestor-colour walk passed because a pseudo-element is not an ancestor (PR #48)",
   /* The template draws no glow, so it is planted on the hero's wrap: a dark radial wash over the centred question line,
      which only the rendered-pixel check can see. */
   inject: s => s.replace("</head>", '<style>body:not(.hub) .hero .wrap{position:relative}body:not(.hub) .hero .wrap::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(900px 450px at 50% 0%,rgba(7,63,73,.7),transparent 64%)}</style></head>')},

  {gate: "provenance", page: "accountability", args: ["accountability"], expect: /UNCREDITED/,
   defect: "a page printing signed-award figures while crediting only the USAspending contract " +
           "pull (accountability, cluster-health and scorecard until 5 October 2026)",
   file: "_data/SOURCES.json",
    inject: s => {
      const registry = JSON.parse(s);
      registry.by_artifact["accountability"] = registry.by_artifact["accountability"]
        .filter(k => !["eda_notices_of_award", "ohio_hub_grant_agreement", "pic_subgrant_agreements",
                       "usaspending_award_lookup"].includes(k));
      return JSON.stringify(registry, null, 1) + "\n";
    }},

  /* tools/launchers.mjs, added 6 October 2026 (ER-021). Pixel gates read 20 to 60px apart on
     macOS and on the Linux runner until every launch turned font hinting off; a tool that
     reaches Playwright on its own measures on the old basis again. */
  {gate: "launchers", page: "coldopen", file: "tools/coldopen.mjs", args: [],
   expect: /coldopen\.mjs:\d+  reaches a browser/,
   defect: "a pixel gate launching chromium itself, with the hinting that made macOS and CI disagree",
   inject: s => s.replace('import {launch} from "./_browser.mjs";',
                          'import {createRequire} from "module";\n' +   /* names split so this */
                          'const {chromium} = createRequire(import.meta.url)("play' + 'wright");')
                 .replace("await launch()", "await chromium." + "launch()")},  /* file passes the gate */

  {gate: "launchers", page: "_browser", file: "tools/_browser.mjs", args: [],
   expect: /no longer launches with --font-render-hinting=none/,
   defect: "the shared launcher losing the flag that makes Linux and macOS render alike",
   inject: s => s.replace('Object.freeze(["--font-render-hinting=none"])', "Object.freeze([])")},

  /* THE W4 READER FURNITURE (DECISIONS.md, 7 October 2026). Each piece, once a page opts in,
     must fail when it goes missing or stops agreeing with what it is rendered from. These
     inject on peers, the worked example, and the hub's table. */
  {gate: "consistency", page: "peers", file: "peers/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[kicker\] peers\s+kicker reads 'Where Northeast Ohio actually sits'/,
   defect: "a story's kicker drifting from the question the hub asks for it (peers' eyebrow " +
           "before W4)",
   inject: s => s.replace("data-kicker>Where does Ohio rank?", "data-kicker>Where Northeast Ohio actually sits")},

  {gate: "consistency", page: "peers", file: "peers/claims.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[quote\] peers\s+the quote prints 54,864/,
   defect: "a Quote this sentence whose figure was retyped wrong, with every claim still passing",
   inject: s => s.replace("2024: 54,846 jobs, which is", "2024: 54,864 jobs, which is")},

  {gate: "consistency", page: "peers", file: "peers/claims.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[glossary\] peers\s+the page uses 'shift-share', which _data\/glossary.json does not define/,
   defect: "a page declaring a glossary term the shared definitions file does not hold",
   inject: s => s.replace('"terms": ["QCEW", ', '"terms": ["QCEW", "shift-share", ')},

  {gate: "consistency", page: "index", file: "_data/jobcounts.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[jobcounts\] peers:18,549/,
   defect: "a job-count table total that no longer matches the claim on the story it names",
   inject: s => s.replace('"total": "18,594"', '"total": "18,549"')},

  {gate: "disclosure", page: "sources", args: ["sources"],
   expect: /claim src-register-size carries a scope and no scope chip renders it/,
   defect: "a headline figure shipped without the scope chip its claim declares",
   inject: s => s.replace(', {scope: "src-register-size"}]', "]")},

  {gate: "disclosure", page: "peers", args: ["peers"],
   expect: /claims\.json declares a quote and the how-we-checked box shows none/,
   defect: "a declared Quote this sentence missing from the how-we-checked box",
   inject: s => s.replace("spec && spec.quote && spec.quote.text ?", "false ?")},

  {gate: "disclosure", page: "peers", args: ["peers"],
   expect: /declares a glossary and 0 Words on this page blocks render/,
   defect: "a page that declares its words losing the block that defines them",
   /* the static block and the script's fallback both, as a page that never ran render_static.py
      and lost the call would ship */
   inject: s => s.replace(/<details class="pv-words">[\s\S]*?<\/details>/, "")
                 .replace('await wordsOnPage(claims, document.querySelector(".pv-breaks-all") || sec);', "")},

  {gate: "disclosure", page: "peers", args: ["peers"],
   expect: /its total 18,594 is in the job-count table and the page has no link to it/,
   defect: "a story whose total is in the hub's job-count table with no link to it",
   inject: s => s.replace("` + PV.differsLink();", "`;")},

  /* 1 November 2026: the check holds the hub's table to every row of the file, not to a count. */
  {gate: "consistency", page: "index", file: "index/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[jobcounts\] index\/index\.html\s+the hub's table prints 17,770, 18,594, 17,725, 24,032/,
   defect: "a job-count row (churn's 17,943) missing from the hub's rendered table while its data file lists it",
   inject: s => s.replace(/<tr><th scope="row">17,943<\/th>.*?<\/tr>\n/s, "")},

  {gate: "disclosure", page: "index", args: ["index"],
   expect: /job-count table differs from _data\/jobcounts\.json: 17,707/,
   defect: "the hub's job-count table rendering a total its data file does not hold",
   inject: s => s.replace('<th scope="row">17,770</th>', '<th scope="row">17,707</th>')},

  /* PR #54 review: the furniture must survive without scripting, and an opened disclosure
     must not widen a phone page. */
  {gate: "consistency", page: "peers", file: "peers/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[static\] peers\s+the static words region is empty/,
   defect: "a Words on this page block left to the script, so a reader without scripting gets " +
           "an empty mount where the glossary was (PR #54 as first pushed)",
   inject: s => s.replace(/(<!-- pv:static words -->)[\s\S]*?(<!-- \/pv:static -->)/, "$1\n    $2")},

  {gate: "consistency", page: "index", file: "index/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[static\] index\s+the static jobcounts region is stale/,
   defect: "the hub's static job-count table edited by hand away from _data/jobcounts.json",
   inject: s => s.replace('<th scope="row">18,594</th>', '<th scope="row">18,549</th>')},

  {gate: "verify", page: "index", args: ["index"], expect: /(390|360):overflow-open/,
   defect: "the job-count table, opened on a phone, widening the whole page past the viewport " +
           "while the closed-disclosure pass stayed clean (394px at 360 and 390, PR #54)",
   inject: s => s.replace(".pv-jobcounts-scroll{overflow-x:auto;max-width:100%}", "")},

  {gate: "consistency", page: "key-figures", file: "key-figures/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[kicker\] key-figures:peers\s+Question .* is 45 characters, over 40/,
   defect: "a numbers Question grown past the 40 characters a short question gets",
   inject: s => s.replace("Where does Ohio rank?", "Where does Ohio rank among states and metros?")},

  {gate: "disclosure", page: "index", args: ["index"],
   expect: /card laborshed: its heading .* is read aloud twice/,
   defect: "a hub card whose heading is repeated aloud in the same link",
   inject: s => s.replace(/(data-slug="laborshed"[^>]*>[\s\S]*?)(<h3>(.*?)<\/h3>)/,
                          '$1<p class="hub-scope">$3</p>$2')},

  {gate: "consistency", page: "key-figures", file: "key-figures/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[kicker\] federal-money\s+kicker reads .* the Key figures page asks 'Where does federal money go\?'/,
   defect: "a numbers Question drifting from the story's eyebrow",
   inject: s => s.replace("How big are Tech Hub grants?", "Where does federal money go?")},

  // The hub's story count, read the way verify.mjs reads it, so a new story does not break this fixture.
  {gate: "verify", page: "index", args: ["index"], expect: (n => new RegExp(`nojs:${n - 1} of ${n} expected hub entries render`))(
     Object.values(JSON.parse(readFileSync("index/story-order.json", "utf8"))).flatMap(Object.keys).length),
   defect: "a hub card that exists only when JavaScript writes it",
   inject: s => s.replace(/<a class="card"[^>]*data-slug="laborshed"[\s\S]*?<\/a>/, card =>
     `<script>document.currentScript.insertAdjacentHTML("beforebegin", ${JSON.stringify(card)});</script>`)},

  {gate: "coldopen", page: "index", args: ["index"], expect: /FAIL  lead chart @\d+px on phone/,
   defect: "the hub lead chart starts below the first phone screen",
   inject: s => s.replace("</head>", "<style>@media (max-width: 390px){.hub-lead{margin-top:900px}}</style></head>")},

  {gate: "coldopen", page: "index", args: ["index"], expect: /FAIL  lead chart missing on desktop/,
   defect: "the hub lead chart with no description, which a reader without sight meets as a blank",
   inject: s => s.replace(/<title id="hub-chart-title">.*?<\/title>/, "")},

  {gate: "breaksif", page: "index", file: "dist/index.html", args: [],
   expect: /the hub has \d+ story cards; story-order\.json lists \d+\. Missing: cost-scissors/,
   defect: "a hub that lists one story fewer than story-order.json, so that story is never checked",
   inject: s => s.replace(/<li><a class="card"[^>]*data-slug="cost-scissors"[\s\S]*?<\/li>/, "")},

  {gate: "consistency", page: "index", file: "federal-money/data/techhub.json",
   command: "python3", args: ["_data/build/render_static.py", "--check"],
   expect: /federal-money: picture inputs changed; run _data\/build\/draw_hub_pictures\.py/,
   defect: "a hub picture left as drawn after the data behind it changed",
   inject: s => s.replace(/"award_2025_dollars": \d+/, m => m + "0")},

  {gate: "coldopen", page: "key-figures", args: ["key-figures"], expect: /FAIL  first data row @\d+px on desktop/,
   defect: "the Key figures page starts its evidence below the first screen",
   inject: s => s.replace("</head>", "<style>.numbers-table{margin-top:1000px}</style></head>")},

  {gate: "consistency", page: "index", file: "index/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[static\] index\s+the static cards region is stale/,
   defect: "a hand-edited list headline differs from the story",
   /* By slug, not by headline text: a headline rewrite left the old text matcher hitting nothing. */
   inject: s => s.replace(/(data-slug="location-quotient"[^>]*>\s*<h3>)([^<]*)/, "$1Paint is exactly $2")},

  {gate: "consistency", page: "index", file: "index/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[static\] index\s+the static seconds region is stale/,
   defect: "a hand-edited second-story headline differs from the story",
   /* found by the card's slug, not its headline, so a new headline cannot strand the fixture */
   inject: s => s.replace(/(data-slug="laborshed"[^>]*>[\s\S]*?<h3>)[^<]+/, "$1One county holds this labor market alone")},

  {gate: "consistency", page: "chain", file: "chain/app.js",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[static\] chain\s+no marked key figure in the story/,
   defect: "a story's key figure lost its key marker",
   inject: s => s.replace('["key", feedstock,', '["", feedstock,')},

  {gate: "consistency", page: "peers", file: "peers/data/peers.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[static\] peers\s+chart or key figure inputs changed/,
   defect: "a chart data input changed without a new picture",
   inject: s => s.replace(/("subject_emp"\s*:\s*)54846/, (_, prefix) => prefix + "50000")},

  {gate: "consistency", page: "peers", file: "peers/claims.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[plant\] peers#3\s+prints 95, which none of its automatically checked claims/,
   defect: "an If you run a plant here sentence printing a figure its claim does not state",
   inject: s => s.replace("average of about 59 jobs a site", "average of about 95 jobs a site")},

  {gate: "consistency", page: "peers", file: "peers/claims.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[plant\] peers#2\s+must name at least one claim on the page, and only claims that exist; metro-visibilty/,
   defect: "an If you run a plant here sentence bound to a claim id that does not exist",
   inject: s => s.replace('"claims": ["oh-complete", "metro-visibility", "county-withheld"]',
                          '"claims": ["oh-complete", "metro-visibilty", "county-withheld"]')},

  {gate: "consistency", page: "peers", file: "peers/claims.json",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[scope\] peers:oh-rank-1\s+scope period '2023 annual avg' names a year neither/,
   defect: "a scope chip dating its figure to a year its claim never states",
   inject: s => s.replace('"period": "2024 annual avg"', '"period": "2023 annual avg"')},

  /* Re-anchored December 2026: cluster-health's claim became the key figure and has a chip.
     Re-anchored 13 December 2026: federal-money's key figure left its tile for claims.json. */
  {gate: "disclosure", page: "reach", args: ["reach"],
   expect: /claim rch-region-leads carries a scope and no scope chip renders it/,
   defect: "a scoped key figure whose chip is no longer drawn and which has no stated reason",
   inject: s => s.replace(', {scope: "rch-region-leads"}', "")},

  {gate: "consistency", page: "peers", file: "peers/index.html",
   command: "python3", args: ["_data/build/verify_consistency.py"],
   expect: /\[static\] peers\s+the static plant region is stale/,
   defect: "the no-script If you run a plant here box drifting from claims.json plant",
   inject: s => s.replace("about 59 jobs a site, which", "about 60 jobs a site, which")},

  {gate: "disclosure", page: "peers", args: ["peers"],
   expect: /claims\.json declares If you run a plant here and 0 such boxes render/,
   defect: "a declared If you run a plant here box missing from the page",
   inject: s => s.replace("    plantBox(claims);\n", "").replace(/<section class="pv-plant-band">[\s\S]*?<\/section>/, "")},

  {gate: "style", page: "sources", args: ["sources"], expect: /scope-chip-form/,
   defect: "a scope chip set as a comma list rather than the house industry · place · period · source form",
   inject: s => s.replace('[s.industry, s.place, s.period, s.source].join(" \u00b7 ")',
                          '[s.industry, s.place, s.period, s.source].join(", ")')},
  /* ---- THE 9 DECEMBER TEMPLATE (DECISIONS.md, 9 and 11 December 2026). One layout; a page's
     kind (tools/_mode.mjs) says which rules hold it. The clean story is tools/fixtures/v2/story.html,
     run by tools/fixtures/v2.mjs on this checkout's shared sheet. Each gate that finds the opening
     by class must fail, not pass, on a story that lacks it. */
  ...[
    ["centres", [".", "v2-story"], /v2-story 1440 p\.lede: left/, "a lede off the column's centre",
     s => s.replace("</head>", "<style>body:not(.hub) section.beat .wrap > .lede{margin-inline:0!important}</style></head>")],
    ["centres", [".", "v2-story"], /story page has no main \.hero \.stand/, "a story whose standfirst lost its class",
     s => s.replace('<p class="stand">', '<p class="standfirst">')],
    ["columns", ["v2-story"], /p\.lede: .*width 980/, "a lede at chart width",
     s => s.replace("</head>", "<style>body:not(.hub) section.beat .wrap > .lede{max-width:var(--figure)!important}</style></head>")],
    ["coldopen", ["v2-story"], /the opening chart sits on a dark ground/, "the opening chart back in a dark panel",
     s => s.replace("</head>", "<style>body:not(.hub) .hero .chart{background:#073F49}</style></head>")],
    ["coldopen", ["v2-story"], /the first chart is not in the opening/, "a story that opens on prose and charts later",
     s => s.replace("</head>", "<style>body:not(.hub) .hero .chart{display:none}</style></head>")],
    ["coldopen", ["v2-story"], /story page has no main \.hero/, "a story opening that lost its class",
     s => s.replace('<section class="hero">', '<section class="opening">')],
    ["collide", ["--sweep", "v2-story"], /nothing probed/, "a story whose charts lost their .chart wrapper",
     s => s.replaceAll('<div class="chart">', '<div class="plot">')],
    ["alttext", ["v2-story"], /story page has no main \.chart svg/, "story charts outside .chart, described to nobody",
     s => s.replaceAll('<div class="chart">', '<div class="plot">')],
    ["onestyle", ["v2-story"], /headline: 9 words/, "a nine-word headline",
     s => s.replace("<h1>The fixture series came back down.</h1>", "<h1>The fixture series came back down in every year.</h1>")],
    ["onestyle", ["v2-story"], /folds: 6 story folds/, "a sixth story fold",
     s => s.replace("</main>", ["a", "b", "c"].map(k => `<details class="pv-more"><summary>Fold ${k}</summary><p>x</p></details>`).join("") + "</main>")],
    ["onestyle", ["v2-story"], /more: a fold named "More"/, "a fold named More",
     s => s.replace("<summary>How section 2 is worked out</summary>", "<summary>More</summary>")],
    ["onestyle", ["v2-story"], /sections: 1 section\.beat, not 2 to 4/, "one section",
     s => s.replaceAll('<section class="beat"><div class="wrap">\n<h2>Section 2', '<section class="band"><div class="wrap">\n<h2>Section 2')
           .replace('<section class="beat"><div class="wrap">\n<h2>Section 3', '<section class="band"><div class="wrap">\n<h2>Section 3')],
    ["onestyle", ["v2-story"], /v2-story\s+PASS/, "two sections, which pass",
     s => s.replace('<section class="beat"><div class="wrap">\n<h2>Section 3', '<section class="band"><div class="wrap">\n<h2>Section 3'), true],
    ["onestyle", ["v2-story"], /sections: 5 section\.beat, not 2 to 4/, "five sections",
     s => { const m = s.match(/<section class="beat"><div class="wrap">\n<h2>Section 3[\s\S]*?<\/section>/)[0];
            return s.replace(m, m + m + m); }],
    ["onestyle", ["v2-story"], /sections: section\.beat 2 .* has no chart/, "a section with no chart",
     s => s.replace('<svg id="c2"', '<svg id="c2" style="display:none"')],
    ["onestyle", ["v2-story"], /tiles: div\.figv in the opening/, "a number tile back in the opening",
     s => s.replace('<p class="byline">', '<div class="figv"><div class="n">+40%</div></div><p class="byline">')],
    ["onestyle", ["v2-story"], /tiles: 2 key figure tiles \(\.figv\.key\) and no claims\.json key_figure/, "a second key figure",
     s => s.replace("</main>", '<div class="figv key"><div class="n">9</div></div></main>')],
    ["onestyle", ["v2-story"], /dark: svg#c1/, "a section chart on a dark ground",
     s => s.replace("</head>", "<style>#c1{background:#052E36}</style></head>")],
    ["onestyle", ["v2-story"], /palette: #ff0000 is not a colour token/, "a chart line in a colour outside the tokens",
     s => s.replace('stroke="#008BA8"', 'stroke="#FF0000"')],
    ["onestyle", ["v2-story"], /unseen: canvas/, "a chart drawn on a canvas",
     s => s.replace("</main>", '<canvas width="600" height="300"></canvas></main>')],
  ].map(([gate, args, expect, defect, inject, exempt]) => ({gate, page: "v2-story", command: "node", exempt,
    args: ["tools/fixtures/v2.mjs", gate, ...args], file: "tools/fixtures/v2/story.html", expect, defect, inject})),

  /* the same gates on real pages. A reference page is not held to the story rules, and is held
     to the type and colour rules and the column like every page. */
  {gate: "onestyle", page: "scorecard", args: ["scorecard"], exempt: true, expect: /scorecard\s+PASS  \(reference: type and colour rules; 0 key figures\)/,
   defect: "a long headline, a fold named More and no key figure on a reference page, which onestyle holds to no story rule",
   /* The stat row's mount is renamed, so no key figure renders; the expect asserts zero
      (PR #100 review: the injected page still drew "8 of 15"). */
   inject: s => s.replace('<div class="hero-row" id="figs">', '<div class="hero-row" id="figs-off">')
                 .replace("<h1>", "<h1>Nine words and more words in this one long headline ")
                 .replace("</main>", '<details class="pv-more"><summary>More</summary><p>x</p></details></main>')},
  {gate: "onestyle", page: "scorecard", args: ["scorecard"], expect: /scorecard\s+FAIL  dark: svg#open/,
   defect: "the opening chart back on a dark panel on a reference page, which the type and colour rules still forbid",
   inject: s => s.replace("</head>", "<style>#open{background:#052E36}</style></head>")},
  {gate: "centres", page: "scorecard", args: [".", "scorecard"], expect: /scorecard 1440 p\.hero-cap: left/,
   defect: "a caption pushed off the column's centre on a reference page, which keeps the one column",
   inject: s => s.replace("</head>", "<style>.hero .wrap > .hero-cap{width:488px;margin-inline:0!important}</style></head>")},
  {gate: "centres", page: "scorecard", args: [".", "scorecard"], expect: /scorecard 1440 a\.mast-all: left/,
   defect: "the masthead's All stories link laid across the publisher's name, hidden inside its nav (PR review, 12 December 2026)",
   inject: s => s.replace("</head>", "<style>.mast .wrap{position:relative}.mast .mast-all{position:absolute;left:120px;top:6px}</style></head>")},
  {gate: "columns", page: "scorecard", args: ["scorecard"], expect: /scorecard 1440 a\.mast-all: left/,
   defect: "a masthead link wider than the text measure, hidden inside its nav (PR review, 12 December 2026)",
   inject: s => s.replace("</head>", "<style>.mast .wrap{position:relative}.mast .mast-all{position:absolute;right:0;top:3px;width:740px}</style></head>")},
  {gate: "centres", page: "scorecard", args: [".", "scorecard"], expect: /scorecard 1440 span\.pv-markwrap: left/,
   defect: "the masthead mark moved over the home link's words, which the centred column must not excuse (PR #100 review)",
   inject: s => s.replace("</head>", "<style>.mast .pv-markwrap{transform:translateX(48px)}</style></head>")},
  /* the REFERENCE exemption (sources): no fold cap and no beat count, every other rule held */
  {gate: "onestyle", page: "sources", args: ["sources"], exempt: true, expect: /sources\s+PASS/,
   defect: "seven extra story folds on the named reference page, which pass because it has no fold cap",
   inject: s => s.replace("</main>", ["a", "b", "c", "d", "e", "f", "g"].map(k => `<details class="pv-more"><summary>Fold ${k}</summary><p>x</p></details>`).join("") + "</main>")},
  {gate: "onestyle", page: "sources", args: ["sources"], expect: /more: a fold named "More"/,
   defect: "a fold named More on the reference page, which the exemption does not cover",
   inject: s => s.replace("</main>", '<details class="pv-more"><summary>More</summary><p>x</p></details></main>')},
  {gate: "onestyle", page: "sources", args: ["sources"], expect: /headline: 9 words/,
   defect: "a nine-word headline on the reference page, which the exemption does not cover",
   inject: s => s.replace(/<h1>[\s\S]*?<\/h1>/, "<h1>One two three four five six seven eight nine</h1>")},

  {gate: "budget", page: "patents", args: ["patents"], expect: /patents FAIL  story page has no main \.hero \.stand/,
   defect: "a story whose standfirst lost its class counts a standfirst of no words",
   inject: s => s.replace('<p class="stand">', '<p class="standfirst">')},
  {gate: "verify", page: "patents", args: ["patents"], expect: /1440:story page has no main \.hero/,
   defect: "a story with no .hero, whose contrast check would read the masthead alone",
   inject: s => s.replace('<section class="hero">', '<section class="opening">')},
  {gate: "measure", page: "wages", args: ["wages"], expect: /OFF-CENTRE.* wages  <p class="lede"> centred at/,
   defect: "a lede pushed off the column's centre",
   inject: s => s.replace("</head>", "<style>body:not(.hub) section.beat .wrap > .lede{margin-inline:0!important}</style></head>")},

  /* numbers.mjs: a number the frozen page never printed, a sign flipped, a unit changed */
  ...[["41.7%", /not on the page at 4f1f213: .*41\.7%/, "a new number"],
      ["−14.3 points", /not on the page at 4f1f213: .*−14\.3pt/, "a sign flipped (14.3 points over becomes under)"],
      ["14.3%", /not on the page at 4f1f213: .*14\.3%/, "a unit changed (14.3 points read as 14.3%)"]].map(([n, expect, defect]) =>
    ({gate: "numbers", page: "cost-scissors", args: ["check", "cost-scissors"], expect, defect,
      inject: s => s.replace("</main>", `<p>Planted: ${n}.</p></main>`)})),
  /* a date inside <time> is the revision date, not a figure; a number beside it still counts */
  {gate: "numbers", page: "cost-scissors", args: ["check", "cost-scissors"], expect: /cost-scissors\s+PASS/, exempt: true,
   defect: "a day number inside a <time> element",
   inject: s => s.replace("</main>", "<p>Revised <time>31 December 2031</time>.</p></main>")},
  {gate: "numbers", page: "cost-scissors", args: ["check", "cost-scissors"], expect: /cost-scissors\s+PASS/, exempt: true,
   defect: "a day number in the correction line that names the revision date",
   inject: s => s.replace("</main>", "<p data-pv-corr-sum>Headline wording last changed 31 December 2031.</p></main>")},
  {gate: "numbers", page: "cost-scissors", args: ["check", "cost-scissors"], expect: /cost-scissors\s+PASS/, exempt: true,
   defect: "a day number in the correction line the page script writes",
   inject: s => s.replace("</main>", '<p class="pv-corr-sum">Headline wording last changed 31 December 2031.</p></main>')},
  {gate: "numbers", page: "cost-scissors", args: ["check", "cost-scissors"], expect: /not on the page at 4f1f213: 77\.7(?!.*31)/, 
   defect: "a number in body text beside a <time> date",
   inject: s => s.replace("</main>", "<p>Revised <time>31 December 2031</time> and 77.7.</p></main>")},

];

const only = process.argv.slice(2).filter(a => !a.startsWith("--"));
/* --shard=K/N runs the Kth of N slices of the fixtures the names above select (all of them
   with no name). The split is deterministic: the selected fixtures in file order, dealt
   round-robin, so the 40 style fixtures and the browser-heavy ones spread across shards
   instead of landing in one. The union of the N shards is exactly the selection. */
const shardArg = process.argv.slice(2).find(a => a.startsWith("--shard"));
let shard = null;
if (shardArg) {
  const m = /^--shard=(\d+)\/(\d+)$/.exec(shardArg);
  if (!m || +m[1] < 1 || +m[1] > +m[2]) { console.error("Usage: --shard=K/N with 1 <= K <= N"); process.exit(2); }
  shard = {k: +m[1], n: +m[2]};
}
const selected = CASES.filter(c => !only.length || only.includes(c.gate) || only.includes(`${c.gate}/${c.page}`))
  .filter((_, i) => !shard || i % shard.n === shard.k - 1);
/* --list prints the fixtures as JSON and runs nothing: tools/all.mjs reads it to pick the
   fixtures a change can affect (a gate's code, a fixture's page or file), and to count a shard. */
if (process.argv.includes("--list")) {
  console.log(JSON.stringify(selected.map(c => ({gate: c.gate, page: c.page, file: c.file || null,
    command: c.command || "node", args: c.args, prepare: c.prepare || null}))));
  process.exit(0);
}
/* A gate that reads a derived file (nouns reads the text tools/pagetext.mjs dumps from the
   bundle) needs it re-derived from whatever the bundle holds before each run, and once more
   after the restore so the clean bundle is not left with the injected page's text. */
/* A failed dump must not pass as a caught defect: a stale or missing dump fails the gate
   too, but as "could not be inspected", which is not the defect the fixture exists for. */
const inBody = (s, html) => s.replace(/<body[^>]*>/, m => m + html);
const prepare = c => {
  if (!c.prepare) return;
  const r = spawnSync("node", c.prepare, {encoding: "utf8"});
  if (r.status !== 0) throw new Error(`${c.prepare.join(" ")} failed: ${(r.stderr || r.stdout || "").trim()}`);
};
const run = c => {
  const r = spawnSync(c.command || "node",
    c.command ? c.args : [`tools/${c.gate}.mjs`, ...c.args], {encoding: "utf8"});
  return {status: r.status ?? 1, output: (r.stdout || "") + (r.stderr || "")};
};

let trusted = 0, broken = [];
const baselines = new CleanBaselines({enabled: !process.argv.includes("--no-baseline-cache")});
const snapshot = () => inputSnapshot(process.cwd());
if (shard) console.log(`SHARD ${shard.k}/${shard.n}: ${selected.length} of ${CASES.length} fixtures`);
/* a name picks a gate's fixtures; gate/page picks that gate's fixtures on one page */
for (const c of selected) {
  const f = c.file || `dist/${c.page}.html`;
  /* a fixture that cannot run is not a fixture that passed: a missing file fails the run */
  if (!existsSync(f)) { console.log(`BROKEN ${c.gate} — ${f} missing, run bundle first`); broken.push(c); continue; }
  const backupDir = c.file ? mkdtempSync(join(tmpdir(), "evidence-room-selftest-")) : null;
  const bak = backupDir ? join(backupDir, "original") : `${f}.selftest-backup`;
  const originalTimes = statSync(f);
  copyFileSync(f, bak);
  const originalBytes = readFileSync(bak);
  let before, after;
  try {
    prepare(c);
    before = baselines.check(c, snapshot, () => run(c)); // fresh inputs, known clean command
    const src = originalBytes.toString("utf8");
    const hurt = c.inject(src);
    if (hurt === src) throw new Error(`injection changed nothing — the fixture is stale: ${c.gate}${c.page ? "/" + c.page : ""} (${c.defect})`);
    writeFileSync(f, hurt);
    restoreTimes(f, originalTimes);
    prepare(c);
    after = run(c);                                     // must now fail
  } finally {
    copyFileSync(bak, f);
    verifyRestoration(f, originalBytes, originalTimes);
    prepare(c);
    if (before) assertRestored(before.snapshot, snapshot());
    restoreTimes(f, originalTimes); // hashing the restored file can update its atime
    // Keep the recovery copy if any restoration check fails.
    unlinkSync(bak);
    if (backupDir) rmdirSync(backupDir);
  }
  const named = !c.expect || c.expect.test(after.output);
  /* an `exempt` case injects something the gate must let through, and say so (expect) */
  const ok = before.status === 0 && (c.exempt ? after.status === 0 : after.status !== 0) && named;
  if (ok) trusted++; else broken.push(c);
  console.log(`${ok ? "  ok  " : "BROKEN"} ${c.gate.padEnd(11)} ${c.page.padEnd(15)} ` +
    `clean=${before.status === 0 ? "pass" : "FAIL"} ` +
    `${before.reused ? "(reused) " : ""}` +
    `injected=${after.status !== 0 ? "FAIL" : "pass"}${c.exempt ? " (must pass)" : ""}` +
    `${named ? "" : " wrong-failure"}  ${c.defect}`);
}

console.log("");
console.log(`CLEAN BASELINES: ${baselines.actual} executed, ${baselines.reused} reused; ` +
  `${selected.length} injections selected${baselines.enabled ? "" : " (cache disabled)"}`);
if (baselines.disabled.size) console.log(`Baseline reuse disabled: ${[...baselines.disabled].join(", ")}`);
if (broken.length) {
  console.log(`${broken.length} gate fixture(s) did not behave. A gate that cannot fail on its`);
  console.log(`own defect is not evidence, and every green board it signs is worth less:`);
  broken.forEach(b => console.log(`  ${b.gate} / ${b.page}: ${b.defect}`));
} else {
  console.log(`${trusted} gate fixture(s) verified: each stays quiet on a clean page and fails`);
  console.log(`on the exact defect that motivated it.`);
}
process.exit(broken.length ? 1 : 0);
