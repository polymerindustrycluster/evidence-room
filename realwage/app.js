(async () => {
"use strict";
const D = await PV.data("realwage.json");
const M = D.metros, B = D.big;
const INK = "#0C6473", GREY = "#656661", GRID = "#E4E0D8", AXIS = "#BDB7AC", AKRON = "#C85F0C";
/* a white outline keeps a label readable where a gridline runs behind it */
const HALO = {stroke: "#ffffff", "stroke-width": 4, "paint-order": "stroke", "stroke-linejoin": "round"};
const usd = v => "$" + Math.round(v).toLocaleString("en-US");
const ord = n => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const short = r => r.name.replace(/'/g, "’").split(" (")[0].split("-")[0].split(",")[0];
const AK = M.find(r => r.area === "10420"), AKB = B.find(r => r.area === "10420");
const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

/* Redraw an svg from its own width on load, on resize and when a web font lands. */
function sized(id, draw) {
  const svg = document.getElementById(id), g = PV.el("g", {}, svg);
  const run = () => { g.replaceChildren(); const h = draw(g, svg.clientWidth); svg.setAttribute("viewBox", `0 0 ${svg.clientWidth} ${h}`); svg.style.height = h + "px"; };
  run(); new ResizeObserver(run).observe(svg);
  document.fonts.addEventListener("loadingdone", run);
}
const width = (g, s, cls) => { const t = PV.txt(g, s, {class: cls}), w = t.getBBox().width; t.remove(); return w; };

/* Each metro on one row: a hollow dot at its average weekly wage, a filled dot at what that
   wage buys at US-average prices, on one dollar scale with the scale at top and bottom. */
function dumbbell(id, rows, label) {
  sized(id, (g, w) => {
    const narrow = w < 560, all = rows.length < 10, rowH = all ? 28 : narrow ? 17 : 16, nameW = Math.ceil(Math.max(...rows.map(r => width(g, label(r), "pv-tick")))) + 10;
    const vals = rows.flatMap(r => [r.nominal, r.real]);
    const lo = Math.floor(Math.min(...vals) / 200) * 200, hi = Math.ceil(Math.max(...vals) / 200) * 200;
    const pad = all ? 50 : 10, x0 = nameW + pad, x1 = w - pad, x = v => x0 + (x1 - x0) * (v - lo) / (hi - lo);
    /* the key, before the data */
    let y = 12;
    PV.el("circle", {cx: 5, cy: y - 4, r: 4, fill: "#fff", stroke: GREY, "stroke-width": 1.5}, g);
    PV.txt(g, "Average weekly wage", {x: 14, y, class: "pv-tick", fill: "var(--text)"});
    const second = narrow ? [5, y + 18] : [180, y];
    PV.el("circle", {cx: second[0], cy: second[1] - 4, r: 4, fill: INK}, g);
    PV.txt(g, "What it buys at US-average prices", {x: second[0] + 9, y: second[1], class: "pv-tick", fill: "var(--text)"});
    y = second[1] + 24;
    const step = narrow ? 400 : 200, top = y + 6, base = top + rows.length * rowH;
    for (let v = lo; v <= hi; v += step) {
      PV.el("line", {x1: x(v), x2: x(v), y1: top, y2: base, stroke: GRID}, g);
      for (const ty of [y, base + 16]) PV.txt(g, usd(v), {x: x(v), y: ty, "text-anchor": "middle", class: "pv-tick", fill: GREY});
    }
    rows.forEach((r, i) => {
      const cy = top + i * rowH + rowH / 2, me = r.area === AK.area, c = me ? AKRON : INK;
      PV.txt(g, label(r), {x: 0, y: cy + 4, class: "pv-tick", fill: me ? AKRON : "var(--text)", "font-weight": me ? 700 : 400});
      PV.el("line", {x1: x(r.nominal), x2: x(r.real), y1: cy, y2: cy, stroke: me ? AKRON : AXIS, "stroke-width": 2}, g);
      PV.el("circle", {cx: x(r.nominal), cy, r: 4, fill: "#fff", stroke: me ? AKRON : GREY, "stroke-width": 1.5}, g);
      PV.el("circle", {cx: x(r.real), cy, r: 4, fill: c}, g);
      if (me || all) {
        const left = Math.min(r.nominal, r.real), right = Math.max(r.nominal, r.real);
        PV.txt(g, usd(left), {x: x(left) - 7, y: cy + 4, "text-anchor": "end", class: "pv-tick", fill: c, ...HALO});
        PV.txt(g, usd(right), {x: x(right) + 7, y: cy + 4, class: "pv-tick", fill: c, ...HALO});
      }
    });
    return base + 24;
  });
}

dumbbell("open", [...B].sort((a, b) => a.big_rank_real - b.big_rank_real), r => `${r.big_rank_real} ${short(r)}`);
const flips = B.filter(r => r.nominal > AK.nominal && r.real < AK.real).sort((a, b) => b.real - a.real);
dumbbell("flips", [AKB, ...flips], short);

/* Every matched metro's price index as one tick, Akron and the middle metro labelled. */
sized("strip", (g, w) => {
  const rpps = M.map(r => r.rpp), lo = Math.floor(Math.min(...rpps) / 5) * 5, hi = Math.ceil(Math.max(...rpps) / 5) * 5;
  const x = v => 4 + (w - 8) * (v - lo) / (hi - lo), mid = med(rpps), top = 44, bot = 84;
  PV.el("line", {x1: x(100), x2: x(100), y1: 6, y2: bot, stroke: GREY, "stroke-dasharray": "3 3"}, g);
  PV.txt(g, "US average 100", {x: x(100) + 5, y: 14, class: "pv-tick", fill: GREY});
  M.forEach(r => { if (r.area !== AK.area) PV.el("line", {x1: x(r.rpp), x2: x(r.rpp), y1: top + 8, y2: bot, stroke: AXIS}, g); });
  PV.el("line", {x1: x(mid), x2: x(mid), y1: top - 10, y2: bot, stroke: INK, "stroke-width": 2}, g);
  PV.el("line", {x1: x(AK.rpp), x2: x(AK.rpp), y1: top - 10, y2: bot + 4, stroke: AKRON, "stroke-width": 3}, g);
  PV.txt(g, `Akron ${AK.rpp.toFixed(1)}`, {x: x(AK.rpp) - 5, y: top - 14, "text-anchor": "end", class: "pv-lab", fill: AKRON, ...HALO});
  PV.txt(g, `Middle metro ${mid.toFixed(1)}`, {x: x(mid) + 5, y: top - 14, class: "pv-lab", fill: INK, ...HALO});
  PV.el("line", {x1: 0, x2: w, y1: bot, y2: bot, stroke: AXIS}, g);
  for (let v = lo; v <= hi; v += 5) PV.txt(g, String(v), {x: x(v), y: bot + 18, "text-anchor": "middle", class: "pv-tick", fill: GREY});
  PV.txt(g, "Lower prices", {x: 0, y: bot + 38, class: "pv-tick", fill: GREY});
  PV.txt(g, "Higher prices", {x: w, y: bot + 38, "text-anchor": "end", class: "pv-tick", fill: GREY});
  return bot + 44;
});

/* Akron's two ranks in four fields of metros, each row on its own scale from last to first. */
const at = floor => { const S = M.filter(r => r.emp >= floor);
  return {n: S.length, nominal: 1 + S.filter(r => r.nominal > AK.nominal).length, real: 1 + S.filter(r => r.real > AK.real).length}; };
const fields = [
  [`All ${M.length} matched metros`, {n: M.length, nominal: AK.rank_nominal, real: AK.rank_real}],
  ...[1000, 2000, 5000].map(f => { const a = at(f); return [`${a.n} metros with ${f.toLocaleString("en-US")}+ jobs`, a]; })];
sized("floors", (g, w) => {
  const rowH = 76, fit = t => { const b = t.getBBox(); if (b.x < 0) t.setAttribute("x", +t.getAttribute("x") - b.x);
    else if (b.x + b.width > w) t.setAttribute("x", +t.getAttribute("x") - (b.x + b.width - w)); };
  fields.forEach(([label, a], i) => {
    const y = 14 + i * rowH, ty = y + 28, x0 = 44, x1 = w - 30, x = r => x0 + (x1 - x0) * (a.n - r) / (a.n - 1);
    PV.txt(g, label, {x: 0, y, class: "pv-lab", fill: "var(--text)", "font-weight": a.n === B.length ? 700 : 400});
    PV.el("line", {x1: x0, x2: x1, y1: ty, y2: ty, stroke: AXIS, "stroke-width": 2}, g);
    PV.txt(g, ord(a.n), {x: x0 - 6, y: ty + 4, "text-anchor": "end", class: "pv-tick", fill: GREY});
    PV.txt(g, "1st", {x: x1 + 6, y: ty + 4, class: "pv-tick", fill: GREY});
    PV.el("line", {x1: x(a.nominal), x2: x(a.real), y1: ty, y2: ty, stroke: AKRON, "stroke-width": 2}, g);
    PV.el("circle", {cx: x(a.nominal), cy: ty, r: 5, fill: "#fff", stroke: AKRON, "stroke-width": 1.5}, g);
    PV.el("circle", {cx: x(a.real), cy: ty, r: 5, fill: AKRON}, g);
    fit(PV.txt(g, ord(a.nominal) + " on wage", {x: x(a.nominal), y: ty + 20, "text-anchor": "middle", class: "pv-tick", fill: GREY, ...HALO}));
    fit(PV.txt(g, ord(a.real) + " on what it buys", {x: x(a.real), y: ty - 10, "text-anchor": "middle", class: "pv-tick", fill: AKRON, ...HALO}));
  });
  return 14 + fields.length * rowH - 8;
});

await PV.methodology({page: "realwage", meta: D.meta});
})();
