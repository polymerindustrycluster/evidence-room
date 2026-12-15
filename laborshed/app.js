/* Where the workers in twelve Northeast Ohio counties live: the short page.
 *
 * ONE DECISION. A plant manager deciding how far to recruit. The opening chart answers it:
 * each county's own-resident share against the twelve counted as one place, with the 70%
 * line no county reaches. One beat shows where the rest come from (the other eleven before
 * anywhere beyond), and one says what the records cannot show. The peer comparison, the
 * two-direction chart, the outside-source groups and the full matrix left the page on
 * 12 December 2026 (owner's short-shape pilot); their data stay in data/ and the README.
 *
 * TWO BASES, NAMED WHERE THEY PRINT. The top bar counts every home-work county pair
 * (D.totals). The county rows are built from the 4,000 largest pairs, so they come to
 * 2,552 jobs short; every missing job is held by someone living outside the twelve
 * (ls-tail-reconciles). A county's own share on every pair can only be lower, so the 70%
 * line holds on both; the printed county figures say which basis they use.
 *
 * COLOR. Orange (CAT[1]) means one thing: a county whose own residents hold under half
 * its jobs. Teal is magnitude; the region bar is the darkest teal.
 */
(async () => {
"use strict";
const {el, txt, frame, hoverable, tableView, chart, N, CAT} = PV;
/* Greys and the teal ramp come from the colour tokens in _shared/pic-viz.css, not from PV.GRAY and PV.SEQ. */
const tealA = a => `rgba(12, 100, 115, ${a})`;
const SEQ = [tealA(.12), tealA(.3), tealA(.45), tealA(.65), "#188295", "#0C6473"];
const OUTSIDE_FILL = "#E4E0D8";
const D = await PV.data("laborshed.json");
const FP = PV.footprint(D.meta);
const M = D.matrix;
/* ONE ROUNDING. The builder stores shares already rounded to four places, so printing them
   at one decimal rounded twice: Wayne's 10,685 outside jobs of 47,389 printed 22.6%, not
   22.5%. Every share is recomputed here from the integer counts and rounded once, by pct(). */
M.forEach(r => {
  r.in_county = r.cells.find(c => c.diagonal).jobs / r.jobs_total;
  r.outside_share = r.outside / r.jobs_total;
  r.rest_share = (r.jobs_total - r.cells.find(c => c.diagonal).jobs - r.outside) / r.jobs_total;
});
const pct = v => (v * 100).toFixed(1) + "%";

/* ---------------------------------------------------------------- derived facts */
const CEIL = 0.70;
const CEIL_PCT = Math.round(CEIL * 100);
const PAIRS = 4000;                       // the builder's cut: fetch_lodes.py keeps rows[:4000]
const rowsTotal = M.reduce((a, r) => a + r.jobs_total, 0);
const TAIL = D.totals.jobs_worked_in_pic12 - rowsTotal;
/* The page's two sections rest on these; a revision that breaks one stops the page. */
if (!M.every(r => r.in_county < CEIL)) throw new Error("laborshed: a county reached the 70% line");
if (!M.every(r => r.rest_share > r.outside_share)) throw new Error("laborshed: a county draws more from outside the twelve than from its neighbors");
const mostOutside = M.reduce((a, r) => r.outside_share > a.outside_share ? r : a);
/* THE VISIBLE CITATION, cut from the full one so the two cannot drift (ls-citation-fields). */
const CITE = "Census job records: " + D.meta.source.split(",").slice(0, 3).join(",").trim() + ".";

const MOBILE = matchMedia("(max-width: 760px)");

/* ------------------------------------------------------- measured leading

   THE PHONE'S LEADING WAS TYPED AND THE PHONE'S TYPE IS NOT, WHICH IS ONE BUG WEARING
   FIFTEEN FACES. Every phone chart below stacked its label lines 16 user units apart, a
   number chosen against the desktop face. Below 760px the shared sheet raises chart type
   in the SAME user units the geometry is drawn in — 13.6 to 15.5 for .pv-labq and .pv-tick,
   14.2 to 16 for .pv-lab — and a 15.5-unit face paints an 18.8-unit line box. So every
   16-unit slot on this page sat three units under the height of its own type, and all
   fifteen of the collisions collide.mjs found in five charts trace to that one constant:
   two annotation lines in the ranked bars, a label over its sub-label in each of three
   external buckets, two header lines and two ceiling lines in the strip, and a direction
   caption printed across the whole tick row in three charts at once.

   Leading is measured off the face actually in use, in the chart's own units, and every
   stacked pair below is spaced and every bottom margin sized from it. Re-measured when
   the breakpoint changes, because that is when the face changes. Guarded by
   tools/collide.mjs --sweep, which failed at 7 of 14 widths on this page before. */
const leadCache = new Map();
function lead() {
  const key = MOBILE.matches ? "phone" : "wide";
  if (leadCache.has(key)) return leadCache.get(key);
  /* getBBox reports USER UNITS, which is the space the geometry around it is written in,
     and it agrees with the client rect the collision gate measures divided by the render
     scale. Probed off-canvas in a chart that is always in the document. */
  const probe = txt(document.getElementById("diag"), "Hxpqg 48.4% jobs",
    {x: -999, y: 0, class: "pv-lab"});
  const measured = probe.getBBox().height;
  /* A probe that runs before layout measures 0, and a typed constant standing in for a
     measurement is the failure this whole block exists to end. The fallback is the
     computed face size, which is available whether or not the box has been laid out. */
  const face = parseFloat(getComputedStyle(probe).fontSize) || 16;
  probe.remove();
  const v = Math.ceil(measured || face * 1.25) + 2;
  leadCache.set(key, v);
  return v;
}
/* Where the tick row sits below the plot floor. The direction caption then sits one
   measured leading below the ticks, and the bottom margin is the two of them plus air —
   stated once because three phone charts draw the same foot. */
const AX_TICK = 22;
const axisFootDepth = () => AX_TICK + lead() + 10;
function axisFoot(svg, H, m, marks, caption) {
  const y = H - m.b + AX_TICK;
  marks.forEach(([x, label, anchor]) =>
    txt(svg, label, {x, y, "text-anchor": anchor, class: "pv-tick"}));
  txt(svg, caption, {x: m.l, y: y + lead(), class: "pv-labq"});
}

/* THE LEFT MARGIN IS MEASURED, NOT TYPED — same class of bug as the leading above.
   A row label set `end`-anchored at `m.l - GAP` needs the margin to hold the LONGEST
   RENDERED label plus that gap. Both wide charts here typed l:80 against county names
   that paint up to 70.7 units, so "Ashtabula", "Cuyahoga" and "Mahoning" each started
   left of x=0. At 1440 the svg has overflow:visible and the overhang paints harmlessly
   into the page gutter, which is why it survived every eyeball pass; between 761px and
   1099px the shared sheet puts the chart in an overflow-x:auto box and the same units are
   CLIPPED, and scrolling right moves the label further out, so a reader cannot reach it.
   Two units is the left stem of a capital.

   getComputedTextLength reports USER units, so the probe has to run inside the viewBox
   the margin will be written in — set here, and set again by chart() a moment later. */
const GUT = 12;                       // the gap this page keeps between label and plot
function gutter(id, W, labels, gap = GUT) {
  const svg = document.getElementById(id);
  svg.setAttribute("viewBox", `0 0 ${W} 100`);
  let max = 0;
  for (const [s, cls] of labels) {
    const t = txt(svg, s, {x: 0, y: 0, class: cls});
    let len = 0;
    try { len = t.getComputedTextLength(); } catch { len = 0; }
    svg.removeChild(t);
    max = Math.max(max, len);
  }
  return Math.ceil(max + gap);
}


/* --------------------------------------------------------- 1. the opening chart */
/* THE OPENING CHART TESTS THE HEADLINE. The top bar is the twelve counties counted as one
   place (home_inside_pic12 over jobs_worked_in_pic12, every pair); each county bar below is
   the same measure for one county, on the 4,000 largest pairs. The rule is the 70% line. */
const diagRows = [...M].sort((a, b) => b.in_county - a.in_county);
const REGION_ROW = {work_name: "All twelve together", in_county: D.totals.home_inside_pic12 /
  D.totals.jobs_worked_in_pic12, region: true};
const diagAll = [REGION_ROW, ...diagRows];
const barFill = r => r.region ? SEQ[5] : r.in_county < 0.5 ? CAT[1] : SEQ[2];
function drawDiag() { MOBILE.matches ? drawDiagMobile() : drawDiagDesktop(); }

function drawDiagDesktop() {
  const {svg, W, m, w, h} = chart("diag", {rows: diagAll.length, rowH: 34,
    m: {t: 44, r: 17, b: 58,
        l: gutter("diag", 1100, diagAll.map(r => [r.work_name, "pv-lab"]))}});
  const xs = v => m.l + v * w;
  frame(svg, {x: m.l, y: m.t, w, h, xs, ys: () => 0, yt: [],
    xt: [0, .2, .4, .6, .8, 1], xfmt: v => (v * 100).toFixed(0) + "%",
    xlab: "share of the place’s jobs held by people living there"});
  diagAll.forEach((r, i) => {
    const g = el("g", {}, svg);
    const y = m.t + i * 34 + 6, bh = 22;
    el("rect", {x: m.l, y, width: Math.max(3, xs(r.in_county) - m.l), height: bh,
      fill: barFill(r), rx: 4}, g);
    txt(g, r.work_name, {x: m.l - GUT, y: y + bh - 6, "text-anchor": "end",
      class: "pv-lab"});
    /* County values sit inside the bar end so the 70% rule never crosses them; the dark
       region bar keeps its value outside. */
    txt(g, pct(r.in_county), r.region
      ? {x: xs(r.in_county) + 10, y: y + bh - 6, class: "pv-lab"}
      : {x: xs(r.in_county) - 8, y: y + bh - 6, "text-anchor": "end", class: "pv-lab",
         fill: "#fff"});
    hoverable(el("rect", {x: 0, y: y - 6, width: W, height: bh + 12,
      fill: "transparent"}, g),
      `<b>${r.work_name}</b><br><span class="v">${pct(r.in_county)}</span> held by
       ${r.region ? "residents of the twelve" : r.work_name + " residents"}`,
      `${r.work_name}: ${pct(r.in_county)}`);
  });
  /* The rule is drawn per county row so it never crosses a label or the region bar. */
  diagRows.forEach((r, i) => {
    const y = m.t + (i + 1) * 34 + 2;
    el("line", {x1: xs(CEIL), y1: y, x2: xs(CEIL), y2: y + 30, stroke: "var(--hover)",
      "stroke-width": 1.5}, svg);
  });
  txt(svg, `${CEIL_PCT}%: no county reaches it`, {x: xs(CEIL) + 8, y: m.t + diagRows.length * 34 + 22,
    class: "pv-lab", fill: "var(--hover)"});
}

function drawDiagMobile() {
  const W = 375, m = {t: 8, r: 12, b: axisFootDepth(), l: 12}, rowH = 40;
  const H = m.t + diagAll.length * rowH + m.b;
  const {svg} = chart("diag", {W, H});
  const w = W - m.l - m.r;
  const xs = v => m.l + v * w;
  diagAll.forEach((r, i) => {
    const g = el("g", {}, svg);
    const y0 = m.t + i * rowH;
    txt(g, `${r.work_name} · ${pct(r.in_county)}`,
      {x: m.l, y: y0 + 11, class: r.region ? "pv-lab" : "pv-labq"});
    el("rect", {x: m.l, y: y0 + 17, width: Math.max(3, xs(r.in_county) - m.l),
      height: 15, fill: barFill(r), rx: 3}, g);
    /* The 70% rule over each county's bar band only, so it never strikes a label. */
    if (!r.region) el("line", {x1: xs(CEIL), y1: y0 + 15, x2: xs(CEIL), y2: y0 + 34,
      stroke: "var(--hover)", "stroke-width": 1.4}, svg);
    hoverable(el("rect", {x: 0, y: y0, width: W, height: rowH, fill: "transparent"}, g),
      `<b>${r.work_name}</b><br><span class="v">${pct(r.in_county)}</span> held by
       ${r.region ? "residents of the twelve" : "its own residents"}`, `${r.work_name}: ${pct(r.in_county)}`);
  });
  axisFoot(svg, H, m, [0, CEIL, 1].map(v =>
      [xs(v), Math.round(v * 100) + "%", v ? (v === 1 ? "end" : "middle") : "start"]),
    "the line is 70%; no county reaches it");
}
document.getElementById("diagfigtitle").textContent =
  `No county’s residents held ${CEIL_PCT}% of its jobs`;

/* ----------------------------------------------------------- 2. the three-way split */
/* One stacked bar per county, own residents / the other eleven / outside the twelve, the
   same form at every width (it was the phone form of the old matrix). Order follows the
   opening chart so a reader keeps their county's place. */
function drawSplit() {
  const W = MOBILE.matches ? 375 : 640, m = {t: 40, b: 16, l: 12, r: 12}, rowH = 44;
  const H = m.t + diagRows.length * rowH + m.b;
  const {svg} = chart("split", {W, H});
  const w = W - m.l - m.r;
  const leg = [["own residents", SEQ[4]], ["other eleven", SEQ[1]],
               ["outside", OUTSIDE_FILL]];
  let lx = m.l;
  leg.forEach(([s, c]) => {
    el("rect", {x: lx, y: 10, width: 10, height: 10, fill: c}, svg);
    const t = txt(svg, s, {x: lx + 14, y: 19, class: "pv-labq"});
    let len = s.length * 6.9;
    try { len = t.getComputedTextLength(); } catch { /* keep the estimate */ }
    lx += 14 + len + 14;
  });
  diagRows.forEach((r, i) => {
    const g = el("g", {}, svg);
    const y0 = m.t + i * rowH;
    txt(g, r.work_name, {x: m.l, y: y0 + 11, class: "pv-labq"});
    /* The outside share is labelled on the row, not in its own segment, which is too narrow
       in some counties to hold a number. */
    txt(g, `${pct(r.outside_share)} from outside`,
      {x: m.l + w, y: y0 + 11, "text-anchor": "end", class: "pv-labq"});
    const y = y0 + 17, h = 17;
    let x = m.l;
    const seg = (v, c) => { const wv = v * w;
      el("rect", {x, y, width: Math.max(0, wv - 1), height: h, fill: c}, g);
      const cx = x + wv / 2; x += wv; return {wv, cx}; };
    const s1 = seg(r.in_county, r.in_county < 0.5 ? CAT[1] : SEQ[4]);
    const s2 = seg(r.rest_share, SEQ[1]);
    seg(r.outside_share, OUTSIDE_FILL);
    txt(g, pct(r.in_county), {x: s1.cx, y: y + 13, "text-anchor": "middle",
      class: "pv-labq", fill: "#fff"});
    txt(g, pct(r.rest_share), {x: s2.cx, y: y + 13, "text-anchor": "middle",
      class: "pv-labq"});
    hoverable(el("rect", {x: m.l, y: y0, width: w, height: rowH, fill: "transparent"}, g),
      `<b>${r.work_name}</b><br><span class="v">${pct(r.in_county)}</span> held by its own residents<br>
       <span class="v">${pct(r.rest_share)}</span> by residents of the other eleven<br>
       <span class="v">${pct(r.outside_share)}</span> from outside the twelve`,
      `${r.work_name}: ${pct(r.in_county)} own, ${pct(r.rest_share)} other eleven, ${pct(r.outside_share)} outside`);
  });
}

/* -------------------------------------------------------- tables + prose slots */
document.getElementById("diagtable").innerHTML = tableView("dg",
  `Share of 2022 jobs held by people living in the same place (counties: largest ${N(PAIRS)} pairs)`,
  ["Place", "Held by residents"],
  [[REGION_ROW.work_name, pct(REGION_ROW.in_county)],
   ...diagRows.map(r => [r.work_name, pct(r.in_county)])]);
document.getElementById("diagsrc").innerHTML =
  `<p class="src">${CITE} Counties: largest ${N(PAIRS)} pairs; top bar: every pair.</p>`;
document.getElementById("fold-diag").innerHTML =
  `<p>The counts come from the Census Bureau’s Origin-Destination Employment Statistics (LODES): the home and work county of each job held at the start of April, in every industry and from any state, covering jobs reported for unemployment insurance and federal civilian jobs but not the self-employed. A two-job worker counts twice. County bars use the ${N(PAIRS)} largest home-work pairs; the ${N(TAIL)} jobs left out are held from outside the twelve, so counting every pair would only lower a county’s own share.</p>`;

document.getElementById("splitlede").textContent =
  `In every county, residents of the other eleven held more of its jobs than people from beyond the twelve, even in ${mostOutside.work_name}, where outsiders held the largest share.`;
document.getElementById("splittable").innerHTML = tableView("sp",
  "Share of each county’s 2022 jobs by where the jobholder lives",
  ["County", "Own residents", "Other eleven", "Outside the twelve"],
  diagRows.map(r => [r.work_name, pct(r.in_county), pct(r.rest_share),
    pct(r.outside_share)]));
document.getElementById("splitsrc").innerHTML =
  `<p class="src">${CITE} Largest ${N(PAIRS)} home-work pairs.</p>`;


/* ------------------------------------------------- 3. the largest single supplier */
/* For each county, the one other county of the twelve whose residents held the most of its
   jobs. Pairs inside the twelve all survive the 4,000-pair cut, so each count is whole; the
   denominator is the cut total, as in the bars above. */
const TENTH = 0.1;
const topRows = M.map(r => {
  const c = r.cells.filter(c => !c.diagonal).reduce((a, b) => b.jobs > a.jobs ? b : a);
  return {work_name: r.work_name, from: c.home_name, share: c.jobs / r.jobs_total};
}).sort((a, b) => b.share - a.share);
const tenthPlus = topRows.filter(r => r.share >= TENTH).length;
function drawTop() {
  const W = MOBILE.matches ? 375 : 640, m = {t: 8, r: 12, b: axisFootDepth(), l: 12}, rowH = 40;
  const H = m.t + topRows.length * rowH + m.b;
  const {svg} = chart("top", {W, H});
  const w = W - m.l - m.r, MAX = 0.25, xs = v => m.l + v / MAX * w;
  topRows.forEach((r, i) => {
    const g = el("g", {}, svg), y0 = m.t + i * rowH;
    txt(g, `${r.work_name} · from ${r.from} · ${pct(r.share)}`, {x: m.l, y: y0 + 11, class: "pv-labq"});
    el("rect", {x: m.l, y: y0 + 17, width: Math.max(3, xs(r.share) - m.l), height: 15,
      fill: SEQ[4], rx: 3}, g);
    el("line", {x1: xs(TENTH), y1: y0 + 15, x2: xs(TENTH), y2: y0 + 34, stroke: "var(--hover)",
      "stroke-width": 1.4}, svg);
    hoverable(el("rect", {x: 0, y: y0, width: W, height: rowH, fill: "transparent"}, g),
      `<b>${r.work_name}</b><br><span class="v">${pct(r.share)}</span> of its jobs held by ${r.from} residents`,
      `${r.work_name}: ${pct(r.share)} from ${r.from}`);
  });
  axisFoot(svg, H, m, [[xs(0), "0%", "start"], [xs(TENTH), "10%", "middle"], [xs(0.2), "20%", "middle"]],
    "the line is one job in ten");
}
document.getElementById("toplede").textContent =
  `In ${"zero one two three four five six seven eight nine ten eleven twelve".split(" ")[tenthPlus]} of the twelve counties, residents of one other county held at least one job in ten.`;
document.getElementById("toptable").innerHTML = tableView("tp",
  "Largest share of each county’s jobs held from one other county",
  ["County", "Other county", "Share of jobs"],
  topRows.map(r => [r.work_name, r.from, pct(r.share)]));
document.getElementById("topsrc").innerHTML =
  `<p class="src">${CITE} Largest ${N(PAIRS)} home-work pairs.</p>`;

/* EVERY NUMBER ONE TAP AWAY (owner, 13 December 2026). What the page no longer draws, as CSV
   files built from the same data files, each opening with "#" lines that state its basis.
   Shares from counts are rounded once here; shares the builder stored (bench.json, four
   places) are printed as stored, in percent to two places, so nothing is rounded twice. */
{
  const B = await PV.data("bench.json");
  const q = s => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const p2 = v => v == null ? "" : (v * 100).toFixed(2);
  const p1 = v => (v * 100).toFixed(1);
  const offer = (id, file, notes, head, rows) => {
    const text = [...notes.map(n => q("# " + n)), head.map(q).join(","),
      ...rows.map(r => r.map(v => typeof v === "number" || /^-?\d+(\.\d+)?$/.test(v) ? v : q(v)).join(","))].join("\n") + "\n";
    const a = document.getElementById(id);
    a.href = URL.createObjectURL(new Blob([text], {type: "text/csv"}));
    a.download = file;
  };
  const yr = D.meta.year, base = D.meta.baseline_year;
  offer("csv-pairs", `laborshed-largest-${PAIRS}-county-pairs-${yr}.csv`,
    [`Jobs in each of the twelve counties by the home county of the jobholder, ${yr}. ${CITE}`,
     `Built from the ${N(PAIRS)} largest home-work county pairs, which leave out ${N(TAIL)} jobs, all held by people living outside the twelve.`,
     "Jobs, not people: a worker with two jobs counts twice. A home county is not a commute."],
    ["work county", "home county", "jobs", "share of the work county’s jobs (%)"],
    M.flatMap(r => [...r.cells.map(c => [r.work_name, c.home_name, c.jobs, p1(c.jobs / r.jobs_total)]),
      [r.work_name, "outside the twelve", r.outside, p1(r.outside / r.jobs_total)]]));
  const X = D.external;
  offer("csv-outside", `laborshed-from-outside-the-twelve-${base}-${yr}.csv`,
    [`Jobs in the twelve counties held by people living outside them, ${base} and ${yr}. Census job records: LEHD LODES8 origin-destination, Ohio, ${base} and ${yr}.`,
     `Built from the ${N(PAIRS)} largest home-work county pairs in each year. Rows name the largest home counties; the group rows add up all of them.`,
     "Adjacent and distant are this page’s judgment about distance, not a field the Census publishes. Codes are county FIPS codes where the data gives no name.",
     D.meta.baseline,
     "Rows of kind subtotal add up other rows of this file and are not part of any group row. Each names its rows. Only the 2022 column is summed."],
    ["home county or group", "kind", `jobs ${base}`, `jobs ${yr}`, "change in jobs", "change (%)"],
    (() => {
      const groups = ["adjacent", "distant", "other"].map(k => [`all ${k} counties`, "group", X[base][k], X[yr][k]]);
      const named = X.top.map(t => [t.name, t.kind, t.jobs_2019, t.jobs_2022]);
      const sum = rows => [0, 1].map(i => rows.reduce((a, r) => a + r[2 + i], 0));
      const codeOnly = X.top.filter(t => t.name === t.fips).map(t => [t.name, t.kind, t.jobs_2019, t.jobs_2022]);
      const top4 = k => named.filter(r => r[1] === k).slice(0, 4);
      const sub = (label, rows) => [`subtotal: ${label}`, "subtotal", "", sum(rows)[1]];
      return [...groups, ...named,
        sub(`the ${codeOnly.length} rows that carry a county code and no place name`, codeOnly),
        sub(`the four largest rows of kind adjacent (${top4("adjacent").map(r => r[0]).join(", ")})`, top4("adjacent")),
        sub(`the four largest rows of kind distant (${top4("distant").map(r => r[0]).join(", ")})`, top4("distant")),
        sub("the three group rows (adjacent, distant, other)", groups)]
        .map(([n, k, a, b]) => a === "" ? [n, k, a, b, "", ""] : [n, k, a, b, b - a, p1((b - a) / a)]);
    })());
  offer("csv-both", `laborshed-both-directions-${yr}.csv`,
    [`Each county measured both ways, ${yr}: the jobs located in it, and the jobs held by its residents in the job files for Ohio, Pennsylvania, Michigan, West Virginia, Indiana, Kentucky and New York. Census job records: LEHD LODES8 origin-destination, ${yr}.`,
     `Jobs located use the ${N(PAIRS)} largest home-work county pairs. Shares are as stored in the data, to two decimals of a percent.`],
    ["county", "jobs located in the county", "share held by its own residents (%)",
     "jobs held by its residents", "share of residents’ jobs in their own county (%)",
     "share of residents’ jobs in the twelve (%)"],
    B.pairs.map(r => [r.name, r.work_jobs, p2(r.work_own), r.res_jobs, p2(r.res_own), p2(r.res_region)]));
  /* THE PEER COMPARISON IS RETIRED, NOT REPUBLISHED (DECISIONS.md, 13 December 2026): its
     peer values, region results and county percentiles are not offered (DECISIONS.md, 13 December
     2026, second entry). The twelve counties' in-state shares are, with that basis named. */
  const T = D.totals, ohio = B.benchmark.pic12_counties;
  const jobsOhio = ohio.reduce((a, r) => a + r.jobs_located, 0);
  const ANY = "workers living in any state; every home-work county pair";
  offer("csv-totals", `laborshed-totals-${yr}.csv`,
    [`Totals for the twelve counties, ${yr}, and each county’s share counted on Ohio residents only. ${CITE}`,
     "Each row names its basis. Shares from counts are rounded once; stored shares are printed as stored."],
    ["measure", "value", "basis"],
    [["jobs located in the twelve counties", T.jobs_worked_in_pic12, ANY],
     ["jobs held by residents of the twelve", T.home_inside_pic12, ANY],
     ["share held by residents of the twelve (%)", p1(T.home_inside_pic12 / T.jobs_worked_in_pic12), ANY],
     ["jobs held by people living outside the twelve", T.home_outside_pic12, ANY],
     ["share held by people living outside the twelve (%)", p1(T.home_outside_pic12 / T.jobs_worked_in_pic12), ANY],
     ["jobs located in the twelve counties, counting only Ohio residents", jobsOhio, "workers living in Ohio"],
     ["jobs held by residents of other states", T.jobs_worked_in_pic12 - jobsOhio, "the any-state total less the Ohio-only total"],
     ["subtotal: jobs held by Ohio residents living beyond the twelve", jobsOhio - T.home_inside_pic12, "workers living in Ohio: the Ohio-only jobs located in the twelve counties less the jobs held by residents of the twelve"],
     ["share of Ohio-resident jobs held by Ohio residents living beyond the twelve (%)", p1((jobsOhio - T.home_inside_pic12) / jobsOhio), "workers living in Ohio: that subtotal divided by the Ohio-only jobs located in the twelve counties"],
     ["jobs in the largest home-work county pairs", rowsTotal, `the ${N(PAIRS)} largest pairs`],
     ["jobs left out of the largest pairs, all held from outside the twelve", TAIL, ANY],
     ...ohio.map(r => [`${r.name}: share of its jobs held by its own residents (%)`, p2(r.own_share_work), "workers living in Ohio; share as stored"])]);
}

/* --------------------------------------------------------------------- assemble */
function drawAll() { drawDiag(); drawSplit(); drawTop(); }
drawAll();
/* MEASURE THE FACE THAT WILL PAINT (the peers/app.js helper, same reasons). Lato ships with
   font-display:swap, so the first draw measures in the fallback. The page draws at once,
   never waits on a font file, and draws again as each face that was loading arrives. */
const onFonts = redraw => {
  /* A redraw replaces the chart's nodes. Geometry follows every face as it lands (faces
     landing in one frame share a redraw), never waiting on one still loading. A reader
     tabbing through the marks gets focus back ONCE, when no face is loading, since a
     screen reader announces every focus(); and not at all if they have moved on. */
  const count = () => [...document.fonts].filter(f => f.status === "loaded").length;
  let lost = null, queued = false, seen = count();
  const settle = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (count() !== seen) {           // a face landed; the last face and loadingdone share one
        seen = count();
        const a = document.activeElement, k = a && a.getAttribute && a.getAttribute("aria-label");
        redraw();
        if (k && !a.isConnected) lost = k;
      }
      if (!lost || [...document.fonts].some(f => f.status === "loading")) return;
      const now = document.activeElement;
      if (!now || now === document.body) {
        const n = [...document.querySelectorAll("[aria-label]")].find(e => e.getAttribute("aria-label") === lost);
        if (n) n.focus({preventScroll: true});
      }
      lost = null;
    });
  };
  document.fonts.forEach(f => { if (f.status === "loading") f.loaded.then(settle, () => {}); });
  document.fonts.addEventListener("loadingdone", settle);
};
onFonts(() => { leadCache.clear(); drawAll(); });
MOBILE.addEventListener ? MOBILE.addEventListener("change", drawAll)
                        : MOBILE.addListener(drawAll);

/* Footprint banner: one line, below the hero rather than above the headline — the
   scope disclosure follows the story's first screen instead of preceding it. */
/* THREE NAMES FOR ONE THING, TIED TOGETHER WHERE THE READER FIRST MEETS ANY OF THEM.
   The page says PIC-12, "the twelve counties" and "the footprint" interchangeably, and
   the banner defined only the first. It also said "work end" and "home end", which are
   the register's words for two ordinary ideas. Both fixed here, at first contact. */
{
  const fb = PV.footprintBanner({label: FP.label, words: FP.words,
    note: "", differs: ""});
  const hero = document.querySelector(".hero");
  if (hero && fb) hero.after(fb);
  // A paragraph, so the line sits on the centred column like every other block of a converted page.
  fb.firstElementChild.innerHTML = `<p>${fb.firstElementChild.innerHTML}</p>`;
}

/* Standard methodology + AI disclosure. Generated, not written — see picviz.js.
   One register word is glossed on the way into the box; the data files stay unedited. */
/* The 2019 baseline and the adjacent/distant split belong to the outside-sources section,
   which left the page on 12 December 2026, so their limits leave the box with it. */
delete D.meta.baseline;
delete D.meta.split_is_judgment;
Object.assign(D.meta, {
  not_a_commute: D.meta.not_a_commute.replace("The home end is",
    "The home county on a job record is")});
/* The shared source registry is loaded here, not left to the methods box, so this page’s copy
   of its entry can be narrowed to what the page reads; the registry file stays untouched.
   If the fetch fails the box loads it as before. */
let REGISTRY = null;
try {
  REGISTRY = await PV.data("SOURCES.json");
  const e = REGISTRY && REGISTRY.sources && REGISTRY.sources.lodes
    && REGISTRY.sources.lodes.filters;
  /* The registry's wider entry also covers the peer files that left the page on 12 December
     2026. This page reads the workplace matrix and the residents' cut, so its geography says
     so. The segment's industry caveat is the Limitations line in the same box, so it is
     not said twice. */
  if (e) {
    e.segment = "JT00 all jobs, using S000 all-industry totals.";
    e.geography = "work in PIC-12, home in any state; residents\u2019 jobs: home in PIC-12, work in seven states";
  }
} catch (err) { REGISTRY = null; }
/* The call keeps its literal-object shape: verify_consistency.py matches
   PV.methodology({...}) and an Object.assign wrapper made this page read as publishing no
   provenance at all. A null registry is the same as passing none; the box loads its own. */
await PV.methodology({page: "laborshed", meta: D.meta, registry: REGISTRY});
/* No count of assertions on this page: the count is not a finding, and each change to the
   claims would print a new number. Done here so the shared box, and every other page, stay put. */
const checked = [...document.querySelectorAll("h3")].find(h => h.textContent === "How we checked it");
const count = checked && checked.nextElementSibling.querySelector("b");
if (!count) throw new Error("laborshed: the method box no longer prints its assertion count in <b>");
count.nextSibling.textContent = count.nextSibling.textContent.replace(/^\s+/, "");
count.remove();
})();
