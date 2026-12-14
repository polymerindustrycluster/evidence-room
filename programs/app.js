(async () => {
"use strict";
const D = await PV.data("viz-data.json");
const INK = "#0C6473", GREY = "#656661", GRID = "#E4E0D8", AXIS = "#BDB7AC";
const HALO = {stroke: "#ffffff", "stroke-width": 4, "paint-order": "stroke", "stroke-linejoin": "round"};
const N = n => Math.round(n).toLocaleString("en-US");
const Cap = s => s === s.toUpperCase()
  ? s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bIncorporated\b/, "").trim() : s;
const shortInst = s => Cap(s).replace(/^Pennsylvania College of Technology$/, "Penn College")
  .replace(/^Wichita State University.*$/, "Wichita State Tech").replace(/^Ferris State University$/, "Ferris State")
  .replace(/ Community College$/, " CC").replace(/ Technical College$/, " Technical");
const awardWords = a => /<1/.test(a) ? "short cert" : /1-2/.test(a) ? "1-2 yr cert" : "associate";

/* Redraw an svg from its own width on load, on resize and when a web font lands. */
function sized(id, draw) {
  const svg = document.getElementById(id), g = PV.el("g", {}, svg);
  const run = () => { g.replaceChildren(); const h = draw(g, svg.clientWidth); svg.setAttribute("viewBox", `0 0 ${svg.clientWidth} ${h}`); svg.style.height = h + "px"; };
  run(); new ResizeObserver(run).observe(svg);
  document.fonts.addEventListener("loadingdone", run);
}
const textW = (g, s, cls) => { const t = PV.txt(g, s, {class: cls}), w = t.getBBox().width; t.remove(); return w; };

/* Horizontal bars from zero, the label above each bar and the value at its end. */
function bars(id, rows, max) {
  sized(id, (g, w) => {
    const numW = Math.ceil(Math.max(...rows.map(r => textW(g, r.value, "pv-lab")))) + 10;
    rows.forEach((r, i) => {
      const y = 18 + i * 50, len = Math.max(2, (w - numW) * r.v / max);
      PV.txt(g, r.label, {x: 0, y, class: "pv-lab", fill: "var(--text)", "font-weight": r.lead ? 700 : 400});
      PV.el("rect", {x: 0, y: y + 8, width: len, height: 16, fill: r.lead ? INK : AXIS}, g);
      PV.txt(g, r.value, {x: len + 6, y: y + 21, class: "pv-lab", fill: "var(--text)"});
    });
    return 18 + rows.length * 50 - 16;
  });
}

const L = D.layers;
const share = (label, d, lead) => ({label, v: d.survive_pct, value: `${Math.round(d.survive_pct)}% · ${N(d.still)} of ${N(d.ever)}`, lead});
const spine = [share("Polymer technician programs", L.technician, true), share("Six peer trades combined", L.control), share("Polymer degree programs", L.degree)];
bars("spine", spine, Math.max(...spine.map(r => r.v)));

const B = D.base;
bars("base", [
  {label: "Ten or fewer recorded completions", v: B.le10_awards, value: `${B.le10_awards}, ${B.le10_awards_pct}%`},
  {label: "Span of five years or less", v: B.le5_years, value: `${B.le5_years}, ${B.le5_years_pct}%`},
  {label: "Both at once", v: B.both, value: `${B.both}, ${B.both_pct}%`, lead: true}
], B.ever);

/* A line over years on an axis that starts above zero (said in the figure's reading line),
   with the named years labelled at their points. */
function line(id, rows, {lo, hi, yt, marks}) {
  sized(id, (g, w) => {
    const narrow = w < 560, m = {t: 26, r: 14, b: 26, l: 40}, h = narrow ? 190 : 230;
    const y0 = rows[0].year, y1 = rows[rows.length - 1].year;
    const x = yr => m.l + (w - m.l - m.r) * (yr - y0) / (y1 - y0), y = v => m.t + h * (1 - (v - lo) / (hi - lo));
    for (const v of yt) {
      PV.el("line", {x1: m.l, x2: w - m.r, y1: y(v), y2: y(v), stroke: GRID}, g);
      PV.txt(g, N(v), {x: m.l - 6, y: y(v) + 4, "text-anchor": "end", class: "pv-tick", fill: GREY});
    }
    const xt = narrow ? [y0, 2007, y1] : [y0, 2000, 2007, 2016, y1];
    for (const yr of xt) PV.txt(g, String(yr), {x: x(yr), y: m.t + h + 18, "text-anchor": yr === y0 ? "start" : yr === y1 ? "end" : "middle", class: "pv-tick", fill: GREY});
    PV.el("line", {x1: m.l, x2: w - m.r, y1: m.t + h, y2: m.t + h, stroke: AXIS}, g);
    PV.el("path", {d: rows.map((r, i) => (i ? "L" : "M") + x(r.year).toFixed(1) + "," + y(r.v).toFixed(1)).join(""), fill: "none", stroke: INK, "stroke-width": 2.5}, g);
    for (const [yr, below] of marks) {
      const r = rows.find(d => d.year === yr), cx = x(yr), cy = y(r.v);
      PV.el("circle", {cx, cy, r: 4, fill: INK}, g);
      const t = PV.txt(g, `${N(r.v)} in ${yr}`, {x: cx, y: below ? cy + 18 : cy - 10, "text-anchor": "middle", class: "pv-lab", fill: "var(--text)", ...HALO});
      const b = t.getBBox();
      if (b.x < 0) t.setAttribute("x", cx - b.x); else if (b.x + b.width > w) t.setAttribute("x", cx - (b.x + b.width - w));
    }
    return m.t + h + m.b;
  });
}
line("series", D.series.map(r => ({year: r.year, v: r.awards})), {lo: 300, hi: 1010, yt: [400, 600, 800, 1000],
  marks: [[D.marks.trough.year, true], [D.marks.peak.year, false], [D.marks.latest.year, true]]});
const ua = Object.entries(D.ua.series).map(([year, v]) => ({year: +year, v}));
line("ua", ua, {lo: 20, hi: 125, yt: [25, 50, 75, 100], marks: [[2016, false], [2023, false]]});  // 2023 above: the line climbs into it from 32 and 37 below

/* The largest eight technician programs past 100 completions: the value at each bar's end,
   and for a program with no 2023 completion, the last year it filed. */
const top = D.top_tech.slice(0, 8);
const seen = {};
top.forEach(r => { const k = shortInst(r.institution); seen[k] = (seen[k] || 0) + 1; });
const rowLabel = r => seen[shortInst(r.institution)] > 1 ? `${shortInst(r.institution)}, ${awardWords(r.award)}` : shortInst(r.institution);
const tail = r => N(r.total_awards) + (r.status === "active" ? "" : `, last filed ${r.last_year}`);
sized("working", (g, w) => {
  const narrow = w < 560, nameW = narrow ? 0 : Math.ceil(Math.max(...top.map(r => textW(g, rowLabel(r), "pv-tick")))) + 12;
  const numW = Math.ceil(Math.max(...top.map(r => textW(g, tail(r), "pv-tick")))) + 10, rowH = narrow ? 40 : 26, barY = narrow ? 20 : 4;
  const max = top[0].total_awards;
  top.forEach((r, i) => {
    const y = 6 + i * rowH, len = Math.max(2, (w - nameW - numW) * r.total_awards / max), on = r.status === "active";
    PV.txt(g, rowLabel(r), {x: 0, y: y + 13, class: "pv-tick", fill: "var(--text)"});
    PV.el("rect", {x: nameW, y: y + barY, width: len, height: 13, fill: on ? INK : AXIS}, g);
    PV.txt(g, tail(r), {x: nameW + len + 5, y: y + barY + 11, class: "pv-tick", fill: on ? "var(--text)" : GREY});
  });
  return 6 + top.length * rowH;
});

/* The page’s own corrections, standing together — editorial standard rule 6. */
{
const M = D.marks;  // the 2026-09-08 entry quotes the national series marks
PV.whatWeGotWrong([
  {when: "2026-12-04 &middot; IPEDS mirror years and state appendix",
   was: `Both charts skipped 2020. The national series gave 763 for 2021 and 673 for 2022.
     At Akron those years showed 87 and 32. The appendix counted D.C. and Puerto Rico as states.`,
   is: `In 2020, 2021 and 2022, national completions were 763, 673 and 690.
     At Akron they were 87, 32 and 37. Completions fell in five of the seven years since the peak.
     The appendix covers 28 states, D.C. and Puerto Rico.
     The active shares, the 168 technician records and their small and brief counts, the Ohio and
     state counts, and each program&rsquo;s lifetime total and run still lack 2022. Adding it can
     only raise lifetime totals and the active shares&rsquo; numerators and denominators, so the
     shares can move either way. The small and brief counts and a stopped record&rsquo;s last
     year can also move either way.`,
   why: `The federal mirror filed 2020 and 2021 a year late and skipped 2022. The earlier fix dropped
     the duplicate. The national and Akron series now use the NCES completions file for 2022.`},
  {when: "2026-09-08 &middot; ratio review",
   was: `The small-record comparison said about 2.5 times. Its stored ratio was 2.48,
     and the small-and-brief ratio was 2.37.`,
   is: `The count-based ratios are ${L.control.base.ratio_le10.toFixed(2)} for small records
     (${N(D.base.le10_awards)}/${N(D.base.ever)} divided by ${N(L.control.base.le10_awards)}/${N(L.control.base.ever)})
     and ${L.control.base.ratio_both.toFixed(2)} for small-and-brief records
     (${N(D.base.both)}/${N(D.base.ever)} divided by ${N(L.control.base.both)}/${N(L.control.base.ever)}).
     The displayed small-record comparison is about ${((D.base.le10_awards / D.base.ever) /
       (L.control.base.le10_awards / L.control.base.ever)).toFixed(1)} times.`,
   why: `Dividing integer-rounded percentages instead of the underlying shares inflated
     both ratios. The calculation now uses each numerator and its own denominator before rounding.`},
  {when: "2026-09-08 &middot; time-window review",
   was: `The browser and methodology title said &ldquo;The Hollowing of Polymer Education&rdquo;;
     the article&rsquo;s longer record began in 1991, leaving the decline&rsquo;s time window implicit.`,
   is: `The title now dates the decline to 2016&ndash;2023. Selected-code completions were
     ${N(M.first.awards)} in ${M.first.year}, reached ${N(M.peak.awards)} in ${M.peak.year},
     and were ${N(M.latest.awards)} in ${M.latest.year}. The fall is from the 2016 peak;
     the 2023 total remains above the 1991 starting point.`,
   why: `An undated interpretive title could turn a decline from a peak into an unsupported
     claim of decline across the full historical window.`},
  {when: "2026-09-08 &middot; definition and chronology review",
   was: `&ldquo;Never took hold&rdquo; described both 95 of 168 records and a 45% group.
     The page called the other education layers stable, implied the next rebuilt program
     would be a historical first, and placed later grant investment in the same years as
     a completions decline ending in 2023. Ferris State was described as 33 unbroken years.`,
   is: `Small means ten or fewer lifetime completions: 95 of 168 (57%). Brief means a
     first-to-last reporting span of five years or less: 91 (54%). Both describes 75 (45%).
     The substantive-program comparison is 20 of 73 technician records active in 2023,
     against 37 of 77 degree records and 3,185 of 6,648 peer-trade records. It establishes
     neither stability nor a historical first. Akron&rsquo;s 44 selected-code completions
     include 42 graduate degrees. Later grant outcomes are outside the series. Ferris spans
     1991&ndash;2023 with 32 counted years. The 2026-12-04 correction identifies the missing year as 2022.`,
   why: `Several different measures were given one label, and administrative-record
     absence was extended into claims about failure, history and grant timing. The
     corrected language states the measured population and keeps the missing year visible.`},
  {when: "2026-08-26 · found by an editorial audit, confirmed against the live API",
   was: "Every chart on this page counted a 2020, and the completions line described a flat pandemic year.",
   is: "The page dropped the row labelled 2020. The federal mirror had republished 2019’s award counts under year=2020 - identical totals and identical institution sets, with the 2020 certificate codes applied over the top. Verified across all six census codes and reproduced nationally and in three states. The line broke at 2020 and lifetime totals fell slightly after removing the duplicate: Ferris State 1,282 to 1,253, the small-and-brief share 43% to 45%.",
   why: "Every gate here asked whether the prose matched the data. None asked whether the data matched the world, so a duplicated year read as a credible flat spot and passed everything. A fidelity gate now fails any dataset where several series repeat the same year at once."},
  {when: "2026-08-26 · same audit",
   was: "The peer-trades control survived at 35%, against 27% for polymer technician programs - a gap of 8 points.",
   is: "The control survives at 48%, and the gap is 21 points. The control was never given the certificate canonicalisation the polymer side received on 2026-08-21, so one continuous welding certificate was being counted as one program that ended and another that started, inflating the number that ever existed without inflating the number still running.",
   why: "The two sides of a comparison were fixed on different days. A control measured by a different rule is not a control, and this one was quietly making the finding look weaker than it is."},
  {when: "2026-08-21 · caught by the claims harness at build",
   was: "The completions floor was “2006, at 380”, in the census README and an earlier draft of this page.",
   is: "The floor is 2007, at 379. The two years are a near-tie and the wrong one was named.",
   why: "A hand-read of the series picked the year the narrative expected. The deriver now computes the minimum and asserts it."},
  {when: "2026-08-21 · written, investigated, and retracted before publication",
   was: "“Nineteen technician programs ended in 2018–19”, a collapse attributed to a federal grant cycle ending, with what looked like striking corroboration: all nineteen were certificates.",
   is: "There was no 2018–19 wave. IPEDS renumbered certificate award levels in 2020, splitting every continuous certificate into a row that “ended 2018” and one that “started 2020.” The corroborating detail was the signature of the bug: only certificate codes were renumbered.",
   why: "A longitudinal count keyed on an administrative code was not checked for code changes across its span. Codes are now canonicalised before any counting, and the rule travels with the dataset."},
  {when: "2026-08-21 · corrected against the public institutional record",
   was: "An earlier telling said the University of Akron’s December 2024 polymer faculty cuts were carried out.",
   is: "The cuts were proposed and the board voted NOT to make them, through a formal retrenchment committee whose report is public. The threat was real, and the cuts did not happen.",
   why: "A proposal circulated more widely than the vote that rejected it."},
  {when: "2026-08-21 · caught at build",
   was: "Internal notes carried the Akron decline as “62% off peak.”",
   is: "The computed figure is 61% (44 completions against 114).",
   why: "A hand-rounded number outlived the calculation that produced it. The published figure is now computed and asserted."},
]);
}

/* The earnings panel and the state table were cut on 12 December 2026, so their method
   notes go too; the Ohio count in the plant box keeps its rule. */
const NONDEG = "Non-degree training is out of scope;";
if (!D.meta.excludes.includes(NONDEG)) throw new Error("programs meta.excludes changed; recheck the certificate note");
/* The 2021 and 2022 repair covers the national and Akron series only (source_correction.not_recomputed_here). */
const NCES = "taken from the NCES completions files;";
if (!D.meta.source.includes(NCES)) throw new Error("programs meta.source changed; recheck the repair scope");
Object.assign(D.meta, {
  source: D.meta.source.replace(NCES, "taken from the NCES completions files in the national and Akron series only;"),
  sources: "the same IPEDS pull re-run for six peer technician CIPs as a control",
  definition: "Technician records are associate degrees and certificates; the degree group runs from bachelor’s to " +
    "doctoral programs. Established means more than ten recorded completions; active, at least one in 2023. Small means " +
    "ten or fewer; brief, a first-to-last span of five years or less, gaps included. The six peer trades follow the same " +
    "rules. None of these measures shows closure, failure or current capacity.",
  row: "One row is one institution, program code and award level, with its completions in each of 32 counted years from 1991 to 2023, without 2022; " +
    "a year without completions does not drop it.",
  excludes: D.meta.excludes.replace(NONDEG, "Training that earns no IPEDS award is out of scope, though certificates count;"),
  size_control: "Ohio’s count in the plant box covers programs at every award level with more than ten recorded completions."});
delete D.meta.small_numbers;
await PV.methodology({page: "programs", meta: D.meta});
})();
