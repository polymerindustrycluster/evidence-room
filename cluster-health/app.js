/* Cluster health: did the region's plastics and rubber job loss since 2022 come
   from fewer workplaces, and was it the region's alone?

   Three charts, all from data/workplaces.json (BLS QCEW, private NAICS 326): jobs against
   workplaces indexed to 2022, the 2022-2025 change against Ohio, the US and the bordering
   states, and the change in each county.

   The five wider measures this page used to draw (jobs across three industries, paint
   concentration, pay, degrees, federal contracting) keep their two static tables, and every
   figure their charts, tiles and notes printed is offered as a CSV built below from
   data/health.json. Nothing is typed: derive_health.py rebuilds health.json from the shipped
   data of six other pages, and the claims re-run against those files. */
(async () => {
"use strict";
const {el, txt, ticks, hoverable, tableView, GRAY} = PV;
const D = await PV.data("health.json");
const E = await PV.data("workplaces.json");
const FP = PV.footprint(D.meta);
const T = D.tiles;
const byId = id => T.find(t => t.id === id);

const N = n => Math.round(n).toLocaleString("en-US");
const MOBILE = matchMedia("(max-width: 760px)");
/* Direction is separated by LUMINANCE as well as hue, so up and down survive grayscale
   and a colourblind reader: #0C6473 sits at relative luminance 0.104, #C85F0C at 0.205.
   Any recolour has to keep roughly that 2:1 ratio or the two directions become one gray. */
const UP = "#0C6473", DOWN = "#C85F0C", MARK = "#6A716D";
const dirColor = t => t.band.latest >= 0 ? UP : DOWN;

/* The verdict, written out rather than left as a class name. A median is a description of
   the middle, never a threshold somebody set, so the sentence always carries the count.
   The count alone settles it: nine moves with seven smaller leaves two larger, and saying
   both halves reads as new information that never arrives. */
function verdictText(t) {
  const b = t.band, rest = b.n_prior - b.beats;
  const w = n => WORDS[n] || String(n);
  if (b.verdict === "ordinary")
    return `Inside the range this measure normally moves: ${w(rest)} of its ${w(b.n_prior)}
      earlier year-to-year moves were at least this big.`;
  if (b.verdict === "record")
    return `Larger than every one of its ${w(b.n_prior)} earlier year-to-year moves.
      Nothing in the published series has moved this far before.`;
  return `Larger than ${w(b.beats)} of its ${w(b.n_prior)} earlier year-to-year moves.`;
}
const verdictShort = t => t.band.verdict === "ordinary" ? "Ordinary year"
  : t.band.verdict === "record" ? "Never moved this far" : "Bigger than usual";

const cap1 = t => t.charAt(0).toUpperCase() + t.slice(1);

/* ------------------------------------------------------------------------ hero copy */
const scale = byId("scale"), conc = byId("concentration"), pay = byId("pay");
const talent = byId("talent"), cap = byId("capital");
const moved = D.moved_more_than_usual;
const WORD = {1: "One", 2: "Two", 3: "Three", 4: "Four", 5: "All five"};

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight",
  "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen"];

/* Each hero figure carries its industry, time window and annual-average unit. */
const employment = E.groups[0], endpoint = employment.series.at(-1);
const NC = WORDS[E.counties.length];   // the counties compared: published in every year
const signedPct = v => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(1) + "%";

document.getElementById("workplaceslede").textContent =
  `Jobs fell ${Math.abs(employment.windows[0].jobs_pct).toFixed(1)} percent and the count of workplaces rose ${employment.windows[0].establishments_pct.toFixed(1)} percent, so the loss came as fewer jobs per workplace, not as fewer workplaces.`;
const decade = employment.windows.find(r => r.start === 2015);
const prePandemic = employment.windows.find(r => r.start === 2019);
const latestWindow = employment.windows.find(r => r.start === 2024);
/* Direction read from the two endpoints, never typed: "unchanged" shipped over 364 to 365. */
const estab2019 = employment.series.find(r => r.year === 2019).establishments;
const estabSince2019 = estab2019 === endpoint.establishments
  ? `were unchanged at ${N(endpoint.establishments)}`
  : `${endpoint.establishments > estab2019 ? "rose" : "fell"} from ${N(estab2019)} to ${N(endpoint.establishments)}`;
document.getElementById("workplaceswindows").textContent =
  `The 2022 starting point is the highest job count in all eleven annual observations; the establishment minimum was in 2021, not 2022. It marks the start of three consecutive job declines.
   From the pre-pandemic year 2019 to 2025, jobs fell ${Math.abs(prePandemic.jobs_pct).toFixed(1)}% and establishments ${estabSince2019}.
   From 2015 to 2025, jobs fell ${Math.abs(decade.jobs_pct).toFixed(1)}% and establishments fell ${Math.abs(decade.establishments_pct).toFixed(1)}%.
   In the final year alone, jobs fell ${Math.abs(latestWindow.jobs_pct).toFixed(1)}% and establishments fell ${Math.abs(latestWindow.establishments_pct).toFixed(1)}%.
   Roughly stable workplaces describes 2022–2025, not a continuous rise or the full decade.`;
document.getElementById("workplacescompare").textContent =
  `From 2022 to 2025, these jobs fell ${Math.abs(E.groups[1].windows[0].jobs_pct).toFixed(1)}% across Ohio and ${Math.abs(E.groups[2].windows[0].jobs_pct).toFixed(1)}% nationally, against ${Math.abs(employment.windows[0].jobs_pct).toFixed(1)}% in the ${NC} counties, and the count of workplaces rose in all three.
   Every bordering state but West Virginia lost them too, all more slowly than the ${NC} counties.
   Across all manufacturing in the ${NC} counties, jobs fell ${Math.abs(E.groups.at(-1).windows[0].jobs_pct).toFixed(1)}%.`;
document.getElementById("workplacescomparemore").textContent =
  `Establishment growth of ${employment.windows[0].establishments_pct.toFixed(1)}% in the ${NC} counties trailed Ohio’s ${E.groups[1].windows[0].establishments_pct.toFixed(1)}% and the national industry’s ${E.groups[2].windows[0].establishments_pct.toFixed(1)}%.`;
const summit = E.counties.find(r => r.name === "Summit");
document.getElementById("workplacescounty").textContent =
  `Summit lost ${N(-summit.jobs_change)} plastics-and-rubber jobs while establishments rose from ${N(summit.establishments_2022)} to ${N(summit.establishments_2025)}.`;
const huron = E.counties.find(r => r.name === "Huron");
const but = k => E.counties.reduce((s, r) => s + (r === huron ? 0 : r[k]), 0);
const withoutHuron = ((1 - but("jobs_2025") / but("jobs_2022")) * 100).toFixed(1);
document.getElementById("workplacescountymore").textContent =
  `${cap1(WORDS[E.counties.filter(r => r.jobs_change < 0).length])} of the ${NC} counties lost jobs; ${WORDS[E.counties.filter(r => r.jobs_change > 0).length]} gained.
   Huron gained the most, ${N(huron.jobs_change)}, a gain that came in 2024. Without Huron, jobs in the other ${WORDS[E.counties.length - 1]} counties fell ${withoutHuron} percent.
   Counties with growing establishment counts added ${N(E.counties.reduce((s, r) => s + Math.max(0, r.establishments_change), 0))} in total; counties with shrinking counts lost ${N(-E.counties.reduce((s, r) => s + Math.min(0, r.establishments_change), 0))}, leaving a net increase of ${N(E.counties.reduce((s, r) => s + r.establishments_change, 0))}.
   These sum changes in county totals, not firm openings and closures; offsetting changes within a county remain invisible.`;
/* The job-count link (W4) sits under the first chart, inside the table block and after
   the table that prints the 2025 total: on the hero card or after the lede above the chart
   it would push the first chart past its cold-open ceiling, and directly after the block
   the breaks-if line, which follows the chart's tail, would come between them. */
document.getElementById("workplacestable").insertAdjacentHTML("beforeend", PV.differsLink());

/* Direct-labelled bars from the numbers the two tables beneath print. */
function drawBars(id, rows, fmt) {
  const W = Math.max(300, Math.round(document.getElementById(id).parentElement.clientWidth)), small = W < 600;
  const bh = 20, gap = small ? 12 : 10, lh = small ? 20 : 0, lw = small ? 0 : 250, pad = small ? 56 : 56, rh = bh + lh + gap;
  const {svg} = PV.chart(id, {W, H: 20 + rows.length * rh, m: {t: 4, r: 4, b: 4, l: 4}});
  const lo = Math.min(0, ...rows.map(r => r[1])), hi = Math.max(0, ...rows.map(r => r[1]));
  const x = v => lw + pad + (v - lo) / ((hi - lo) || 1) * (W - lw - pad * 2);
  rows.forEach(([lab, v, c], i) => {
    const y = 4 + i * rh + lh;
    PV.txt(svg, lab, small ? {x: 0, y: y - 5, class: "pv-lab"} : {x: lw - 6, y: y + bh - 5, "text-anchor": "end", class: "pv-lab"});
    PV.el("rect", {x: Math.min(x(0), x(v)), y, width: Math.max(Math.abs(x(v) - x(0)), 2), height: bh, fill: c}, svg);
    PV.txt(svg, fmt(v), {x: v < 0 ? x(v) - 6 : x(v) + 6, y: y + bh - 5, "text-anchor": v < 0 ? "end" : "start", class: "pv-lab"}, svg);
  });
  PV.el("line", {x1: x(0), x2: x(0), y1: 0, y2: rows.length * rh, stroke: PV.INK, "stroke-width": 1}, svg);
  svg.setAttribute("viewBox", `0 0 ${W} ${rows.length * rh + 8}`);
}
const DOWNC = "#C85F0C", UPC = "#0C6473";
function drawCompare() {
  drawBars("cmp", E.groups.map((g, i) => [g.name + " / " + g.naics, g.windows[0].jobs_pct, i === 0 ? DOWNC : "#BDB7AC"]), signedPct);
  drawBars("cty", E.counties.map(r => [r.name, r.jobs_change, r.jobs_change < 0 ? DOWNC : UPC]), v => String(v).replace("-", "−"));
}
function drawWorkplaces() {
  const W = Math.max(300, Math.round(document.getElementById("workplaces-chart").parentElement.clientWidth));
  const small = W < 600;
  const {svg, m, w, h} = PV.chart("workplaces-chart", {W, H: small ? 340 : 380, m: {t: 30, r: 20, b: 72, l: 42}});
  const base = employment.series.find(r => r.year === E.base_year);
  const values = employment.series.flatMap(r => [r.jobs / base.jobs * 100, r.establishments / base.establishments * 100]);
  const lo = Math.floor(Math.min(...values) / 5) * 5, hi = Math.ceil(Math.max(...values) / 5) * 5;
  const x = year => m.l + (year - E.years[0]) / (E.years.at(-1) - E.years[0]) * w;
  const y = value => m.t + h - (value - lo) / (hi - lo) * h;
  for (const v of ticks(lo, hi, 5)) {
    el("line", {x1: m.l, x2: m.l + w, y1: y(v), y2: y(v), stroke: v === 100 ? "#BDB7AC" : "#E4E0D8"}, svg);
    txt(svg, String(v), {x: m.l - 9, y: y(v) + 4, "text-anchor": "end", fill: "#6A716D", class: "pv-axis"});
  }
  for (const year of [2015, 2019, 2022, 2025])
    txt(svg, String(year), {x: x(year), y: m.t + h + 23, "text-anchor": year === 2015 ? "start" : year === 2025 ? "end" : "middle", fill: "#6A716D", class: "pv-axis"});
  txt(svg, "2022 = 100", {x: m.l, y: 18, fill: "#6A716D", class: "pv-axis"});
  for (const [key, label, color] of [["jobs", "Jobs", DOWN], ["establishments", "Establishments", UP]]) {
    el("path", {d: employment.series.map((r, i) => `${i ? "L" : "M"}${x(r.year)},${y(r[key] / base[key] * 100)}`).join(" "), fill: "none", stroke: color, "stroke-width": 3}, svg);
    for (const r of employment.series) {
      const dot = el("circle", {cx: x(r.year), cy: y(r[key] / base[key] * 100), r: 4, fill: color}, svg);
      hoverable(dot, `${r.year}: ${N(r[key])} annual-average ${label.toLowerCase()}`, `${r.year}: ${N(r[key])} ${label.toLowerCase()}`);
    }
    const endY = y(endpoint[key] / base[key] * 100);
    const labelY = key === "jobs" ? endY + 23 : m.t - 12;   // above the plot: the 2024 point sits just under the top line
    if (key === "establishments")
      el("line", {x1: m.l + w, x2: m.l + w, y1: labelY + 5, y2: endY - 7,
        stroke: color, "stroke-width": 1, "stroke-dasharray": "2 3"}, svg);
    txt(svg, label + " " + signedPct(employment.windows[0][key === "jobs" ? "jobs_pct" : "establishments_pct"]),
      {x: m.l + w, y: labelY, "text-anchor": "end", fill: color, class: "pv-lab"});
  }
  txt(svg, "Annual averages · private NAICS 326", {x: m.l, y: m.t + h + 52, fill: "#6A716D", class: "pv-axis"});
}

/* ---------------------------------------------------------- EVERY NUMBER ONE TAP AWAY
   (owner, 13 December 2026). What the page no longer draws, as one CSV built from the same
   data the five-measure view drew from. One row per printed figure: the figure alone in its
   cell, the sentence that carried it, and that figure’s own source, period, place and unit.
   A tile mixes sources (the Talent tile's openings are a state projection, not degrees), so
   each part below names the source of ITS figures, never the tile's headline source. */
{
  const q = v => `"${String(v ?? "").replace(/\s+/g, " ").trim().replace(/"/g, '""')}"`;
  const NUM = /(?<![\d.\w])−?\$?\d[\d,]*(?:\.\d+)?(?:\s?(?:percent|million|billion|%|×|M\b))?/g;
  const NOUNS = new Set(["jobs", "degrees", "counties", "programs", "institutions", "years",
    "awards", "organizations", "pairings", "months", "figures", "combinations"]);
  const unitOf = (fig, before, after, m) => {
    if (/NAICS[\d ,and]*$/.test(before)) return "industry code (NAICS)";
    const of = (after.match(/^\s+of\s+(?:those\s+|the\s+)?[\d,]+\s+(?:county-industry\s+)?([a-z]+)/) || [])[1];
    if (of && NOUNS.has(of)) return of;
    if (/%|percent/.test(fig)) return "percent";
    if (/×/.test(fig)) return "times (a ratio)";
    if (/^−?\$/.test(fig)) return "US dollars" + (m.money ? `, ${m.money}` : "");
    if (/^(19|20)\d\d$/.test(fig)) return "year";
    const next = (after.match(/^\s*(?:county-industry\s+|county\s+|published\s+|disclosed\s+|polymer\s+|materials\s+|such\s+|reference\s+)*([a-z]+)/i) || [])[1];
    if (next && NOUNS.has(next.toLowerCase())) return next.toLowerCase();
    if (next && /^times?$/i.test(next)) return "times (a ratio)";
    if (m.unit) return m.unit;
    return /\./.test(fig) ? "ratio" : "count; the sentence names what is counted";
  };
  const rows = [];
  const add = (measure, part, text, m) => {
    const plain = String(text ?? "").replace(/<[^>]+>/g, "").replace(/&rarr;|&nbsp;/g, " ")
      .replace(/&rsquo;/g, "’").replace(/&ldquo;|&rdquo;/g, "\"").replace(/\s+/g, " ").trim();
    for (const x of plain.matchAll(NUM)) {
      const fig = x[0].replace(/,$/, ""), before = plain.slice(0, x.index);
      const r = typeof m === "function" ? m(before) : m;  // one sentence can carry two sources
      rows.push([measure, part, fig, plain, r.source, r.period, r.place,
        unitOf(fig, before, plain.slice(x.index + x[0].length), r)]);
    }
  };

  /* Sources, periods and places, read from the data files where they hold them. */
  const yrs = D.register.years, y0 = yrs[0], y1 = yrs.at(-1);
  const C = D.completions, c0 = C[0].year, c1 = C.at(-1).year;
  const OBL = D.obligations.filter(r => !r.open), f0 = OBL[0].fy, f1 = OBL.at(-1).fy;
  const QCEW = "BLS QCEW annual averages, private ownership";
  const REG = "NAICS 3252, 3255 and 326";
  const P18 = "the eighteen counties (PIC-18)";
  const span = (a, b) => `${a}–${b}`;
  const step = `${y1 - 1} to ${y1}`;
  const M = {
    Scale: {
      level: {source: `${QCEW}, ${REG}`, period: String(y1), place: `${P18}, every county figure published for ${y1}`},
      fixed: {source: `${QCEW}, ${REG}`, period: span(y0, y1), place: `${P18}, the county figures published in every year since ${y0}`, unit: "jobs"},
      step: {source: `${QCEW}, ${REG}`, period: step, place: P18, unit: "jobs"},
      driver: {source: QCEW, period: step, place: P18, unit: "jobs"},
    },
    Distinctiveness: {
      level: {source: `${QCEW}, location quotients (private industry jobs as a share of every job in the area, public and private, against the same share nationally)`, period: String(y1), place: `${P18} against the US`},
      fixed: {source: `${QCEW}, location quotients`, period: span(y0, y1), place: `${P18} against the US, counties published in every year`},
      step: {source: `${QCEW}, location quotients`, period: step, place: `${P18} against the US`},
    },
    "Job quality": {
      level: {source: `${QCEW}, average weekly wages, ${REG}`, period: String(y1), place: `${P18}, against each county’s all-industry average and the US average for the same industry`, money: "average weekly wage"},
      fixed: {source: `${QCEW}, average weekly wages, ${REG}`, period: span(y0, y1), place: `${P18} against the US average for the same industry`},
      step: {source: `${QCEW}, average weekly wages, ${REG}`, period: step, place: `${P18} against the US average for the same industry`},
    },
    "Talent supply": {
      polymer: {source: "IPEDS completions, polymer programs at the University of Akron and Case Western", period: String(c1), place: "the University of Akron and Case Western", unit: "degrees"},
      both: {source: "IPEDS completions: polymer programs at the University of Akron and Case Western; materials programs at Case Western and Kent State", period: span(c0, c1), place: "the University of Akron, Case Western and Kent State", unit: "degrees"},
      materials: {source: "IPEDS completions, materials programs at Case Western and Kent State", period: String(c1), place: "Case Western and Kent State", unit: "degrees"},
      openings: {source: "Ohio Department of Job and Family Services long-term occupation projections, annual openings for materials engineers (SOC 17-2131) and chemical engineers (SOC 17-2041)", period: "2022–2032 projection", place: "the state’s JobsOhio Northeast projection region", unit: "openings a year"},
      fixed: {source: "IPEDS completions, polymer programs at the University of Akron and Case Western", period: span(c0, c1), place: "the University of Akron and Case Western", unit: "degrees"},
      step: {source: "IPEDS completions, polymer programs at the University of Akron and Case Western", period: `${c1 - 1} to ${c1}, against the 2016 high`, place: "the University of Akron and Case Western", unit: "degrees"},
    },
    Capital: {
      awards: {source: "Signed federal Notices of Award, as listed on the funding map", period: `awards on record to ${D.asof.funding_asof}`, place: "recipients named in the awards", money: "face value as signed"},
      contracts: {source: "USAspending prime-contract obligations, NAICS 325 and 326", period: `FY${f1 - 1} to FY${f1}`, place: `place of performance in ${P18}`, money: "2025 dollars"},
      average: {source: "USAspending prime-contract obligations, NAICS 325 and 326", period: `FY${f0}–FY${f1}, the closed fiscal years`, place: `place of performance in ${P18}`, money: "2025 dollars"},
      ratio: {source: "Signed federal Notices of Award (in 2025 dollars) against USAspending prime-contract obligations", period: `awards on record to ${D.asof.funding_asof}; obligations FY${f0}–FY${f1}`, place: `${P18}`, money: "2025 dollars"},
      mixed: {source: "Signed federal Notices of Award (face value) and USAspending prime-contract obligations (2025 dollars); the sentence says which", period: `awards on record to ${D.asof.funding_asof}; obligations through FY${f1 + 1}, partial`, place: `${P18}`},
    },
  };
  const S = M.Scale, Di = M.Distinctiveness, J = M["Job quality"], Ta = M["Talent supply"], Ca = M.Capital;
  /* Each tile part, and which of the definitions above its figures rest on. */
  const PARTS = {
    Scale: {value: S.level, reading: S.level, blind: S.level, means: S.fixed, basis: S.fixed, direction: {...S.fixed, period: step},
      unusual: S.fixed, move: S.fixed, baseline: S.step, drivers_note: S.step, asof: S.level, question: S.level,
      driver: () => before => before.endsWith(". ") ? {...S.driver, period: String(y1)} : S.driver},
    Distinctiveness: {value: Di.level, reading: Di.level, blind: Di.level, means: Di.step,
      basis: Di.fixed, direction: {...Di.fixed, period: step}, unusual: Di.fixed, move: Di.fixed, baseline: Di.level, drivers_note: Di.level,
      asof: Di.level, question: Di.level, driver: () => Di.level},
    "Job quality": {value: J.level, reading: J.level, blind: J.level, means: J.level, basis: J.fixed, direction: J.step,
      unusual: J.fixed, move: J.fixed, baseline: J.level, drivers_note: J.level, asof: J.level, question: J.level,
      driver: () => J.level},
    "Talent supply": {value: Ta.polymer,
      reading: before => /other group/.test(before) ? {...Ta.materials, period: `${c1 - 1} and ${c1}`} : {...Ta.polymer, period: `2016 and ${c1}`}, blind: Ta.both, means: Ta.polymer, basis: Ta.fixed,
      direction: Ta.step, unusual: Ta.fixed, move: Ta.fixed, baseline: Ta.fixed, drivers_note: Ta.polymer,
      asof: {...Ta.both, period: String(c1)}, question: Ta.polymer,
      driver: d => /^Polymer/.test(d.label) ? {...Ta.polymer, period: `${c1}, against the ${c1 - 2}–${c1} average`}
        : /^Materials/.test(d.label) ? Ta.materials : Ta.openings},
    Capital: {value: Ca.awards,
      reading: before => /of the $/.test(before) ? {...Ca.awards, source: "Federal awards listed on the funding map, the announced total", place: "every federal award on the funding map", money: "announced amounts"} : Ca.awards, blind: Ca.mixed,
      means: before => /printed beside it/.test(before) ? Ca.contracts : Ca.awards, basis: Ca.average,
      direction: Ca.contracts, unusual: Ca.average, move: Ca.average, baseline: Ca.average, drivers_note: Ca.mixed,
      asof: {...Ca.average, period: `FY${f0}–FY${f1 + 1}; FY${f1 + 1} partial`}, question: Ca.awards,
      driver: d => /^Signed/.test(d.label) ? Ca.awards : /^Routine/.test(d.label) ? Ca.contracts : Ca.ratio},
  };
  for (const t of T) {
    const P = PARTS[t.dimension], add1 = (part, key, text) => add(t.dimension, part, text, P[key]);
    (t.value_parts || [{v: t.value, k: t.unit}]).forEach(p => add1("latest value", "value", `${p.v} ${p.k}`));
    add1("question", "question", t.question);
    add1("basis of its range and its move", "basis", t.standing.basis);
    add1("this year", "direction", t.direction.words);
    add1("reading", "reading", t.reading);
    add1("what it means", "means", t.means);
    t.drivers.forEach(d => add(t.dimension, "driver: " + d.label, `${d.label}: ${d.value}. ${d.note}`, P.driver(d)));
    add1("drivers note", "drivers_note", t.drivers_note);
    add1("baseline", "baseline", `${t.baseline.name}. ${t.baseline.why}`);
    add1("unusual?", "unusual", verdictText(t));
    add1("move against its usual move", "move", `${t.band.typicals.toFixed(2)} times its usual move; the furthest it has moved is ${t.band.max_typicals.toFixed(2)} times its usual move`);
    add1("cannot see", "blind", t.blind);
    add1("data as of", "asof", `${t.vintage.as_of}. ${t.vintage.changes_it}`);
  }
  const R = D.measured_revisions, HS = D.human_scale;
  add("All five", "revisions", `The archived releases cover ${R.n_periods} reference months of three producer-price indexes. The middle revision moved the published level by ${R.median_pct.toFixed(2)}% and the largest by ${R.max_pct.toFixed(2)}%. Series here with a measured revision: 0.`,
    {source: `ALFRED archived releases of ${R.series.join("; ")}`, period: `reference months ${R.span[0].slice(0, 7)} to ${R.span[1].slice(0, 7)}`, place: "the US"});
  add("All five", "how many moved more than usual", `${WORD[moved]} of the five moved further than they usually do.`,
    {source: "Each measure against the median of its own earlier year-to-year moves (sources above)", period: "each measure’s latest step", place: P18});
  add("Scale", "human scale (jobs)",
    `The ${N(HS.jobs_lost)} jobs lost across the three industries on the fixed county-industry set from ${y1 - 1} to ${y1} are close to the whole disclosed plastics-and-rubber payroll of ${HS.nearest_county} County, ${N(HS.nearest_county_emp)} jobs.`,
    {source: `${QCEW}; ${REG} for the jobs lost, NAICS 326 for the county payroll`, period: `${step}; the payroll in ${y1}`, place: `${P18}; ${HS.nearest_county} County`});
  add("Capital", "human scale (awards)",
    `The $${(HS.largest_award / 1e6).toFixed(1)} million award to ${HS.largest_award_name} is the largest of the ${WORDS[D.federal_awards.leads.length]}, which average $${(HS.mean_award / 1e6).toFixed(1)} million each.`,
    Ca.awards);
  add("Talent supply", "lag", `Polymer degrees lag the job figures by ${WORDS[D.asof.qcew_year - D.asof.ipeds_year]} years: ${D.asof.ipeds_year} against ${D.asof.qcew_year}.`,
    {source: "IPEDS completions against BLS QCEW", period: `${D.asof.ipeds_year} and ${D.asof.qcew_year}`, place: "the University of Akron and Case Western; the eighteen counties"});
  const [p24, p25] = D.pay_series.slice(-2);
  add("Job quality", "latest move", `In ${p25.year} the median county-industry wage ratio against its national industry moved ${(p25.ratio - p24.ratio).toFixed(3)}, from ${p24.ratio.toFixed(3)} to ${p25.ratio.toFixed(3)} times that rate.`,
    J.step);
  const TD = await PV.data("tide.json"), us = y => TD.trend.find(r => r.year === y).us_register_emp;
  const bal = y => D.register.disclosed.find(r => r.year === y).balanced;
  const fall = (a, b) => ((a - b) / a * 100).toFixed(1);
  add("Scale", "against the nation",
    `Across plastics and rubber, resin, and paint, the 2022–2025 job count fell ${fall(bal(2022), bal(2025))} percent on the county-industry figures published in every year, against ${fall(us(2022), us(2025))} percent nationally, where it went from ${N(us(2022))} in 2022 to ${N(us(2025))} in 2025.`,
    {source: `${QCEW}, ${REG}`, period: "2022–2025", place: `${P18}, county figures published in every year; the US`, unit: "jobs"});
  const text = [
    q("# Five measures of the eighteen-county polymer cluster, as the Polymer Industry Cluster Evidence Room printed them. One row per figure."),
    q("# Each row gives the figure, the sentence that carried it, and that figure’s own source, period, place and unit. Rows from one measure can rest on different sources."),
    ["measure", "part", "figure", "text", "source", "period", "place", "unit"].map(q).join(","),
    ...rows.map(r => r.map(q).join(","))].join("\n") + "\n";
  const a = document.getElementById("csv-measures");
  a.href = URL.createObjectURL(new Blob([text], {type: "text/csv"}));
  a.download = `cluster-health-five-measures-${D.asof.qcew_year}.csv`;
  a.hidden = false;
}

/* -------------------------------------------------------------------------- assemble */
const redraw = () => { drawWorkplaces(); drawCompare(); };
redraw();
MOBILE.addEventListener ? MOBILE.addEventListener("change", redraw)
                        : MOBILE.addListener(redraw);

/* Page-local copy of the baseline note: the tiles it described left the page on
   13 December 2026, so it now names the tables and the download. health.json is unchanged. */
D.meta.baseline = "Each measure is read against a stated baseline, with its reason in the download. PIC has set no target for any of these five measures, so none is a distance from a target. The tables report instead where the latest level sits in the same measure’s own published range, which end of that range is the better one for the region where there is one, and how far this year’s step was by that measure’s own history. The five are never added into a score, because that would need weights nobody has set.";
const meth = await PV.methodology({page: "cluster-health", meta: D.meta,
  definitions: `The five-measure tables are recomputed by <span class="mono">derive_health.py</span>, which
    reads the published data files of six other pages in the Evidence
    Room: wages, concentration, occupations, federal
    money, the funding map and revisions. The jobs-and-workplaces comparison uses the held BLS QCEW annual by-area and
    by-industry extracts, through <span class="mono">derive_health.py --workplaces-only</span>.
    Establishments average quarterly counts
    with rounding. Jobs are published for ${E.counties.length} of the 18 counties in every year; the other three are left out of every year, so each
    year counts the same places. The two held
    extracts agree on ${E.vintage_check.compared_cells} overlapping NAICS 326 area-year cells, though not a fresh
    revision audit. Both were downloaded on ${E.meta.fetched}. Hashes and
    windows are in <a href="data/workplaces.json">the downloadable data</a>.`});

{
  const h = [...meth.querySelectorAll("h3")]
    .find(x => x.textContent.trim() === "Data sources");
  if (h) {
    const p = document.createElement("p");
    p.className = "pv-method-note";
    p.textContent = `Coverage: the ${FP.words} counties PIC has used as its region since 3 November 2026 ` +
      `(${FP.counties.join(", ")}), all in Northeast Ohio. A different ` +
      `definition of the region, used by some other sources, shares thirteen of these: it adds ` +
      `Crawford and leaves out Ashland, Ashtabula, Columbiana, Erie and Trumbull. ` +
      `The two never reconcile, and this page does not mix them. Polymer degrees come ` +
      `from two universities, Akron and Case Western; Kent State adds materials degrees only. ` +
      `The openings estimate printed beside the degrees is a state projection for its JobsOhio ` +
      `Northeast region; they are shown side by side and never divided into one another.`;
    h.parentNode.appendChild(p);
  }
}
})();
