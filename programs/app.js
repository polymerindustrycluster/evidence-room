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
const spine = [share("Polymer technician programs", L.technician, true), share("Six peer trades", L.control), share("Polymer degree programs", L.degree)];
bars("spine", spine, Math.max(...spine.map(r => r.v)));

const B = D.base;
bars("base", [
  {label: "Ten or fewer lifetime completions", v: B.le10_awards, value: `${B.le10_awards}, ${B.le10_awards_pct}%`},
  {label: "Five years of filing or less", v: B.le5_years, value: `${B.le5_years}, ${B.le5_years_pct}%`},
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
line("ua", ua, {lo: 20, hi: 125, yt: [25, 50, 75, 100], marks: [[2016, false], [2023, true]]});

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

await PV.methodology({page: "programs", meta: D.meta});
})();
