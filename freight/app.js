(async () => {
"use strict";
const d = await PV.data("freight.json");
const edition = await PV.data("edition.json");
const s = d.survey, f = d.framework;
const INK = "#0c6473", GREY = "#656661", GRID = "#e4e0d8", AXIS = "#bdb7ac";
/* a white outline keeps a label readable where a gridline runs behind it */
const HALO = {stroke: "#ffffff", "stroke-width": 4, "paint-order": "stroke", "stroke-linejoin": "round"};
const bn = n => "$" + (n / 1000).toFixed(1) + "bn";
const whole = n => Math.round(n).toLocaleString("en-US");
/* Census's 90% range: the estimate plus and minus 1.833 standard errors (claim freight-ranges) */
const range90 = (v, cv) => [v * (1 - 1.833 * cv / 100), v * (1 + 1.833 * cv / 100)];

/* Redraw an svg from its own width on load and on resize. */
function sized(id, draw) {
  const svg = document.getElementById(id), g = PV.el("g", {}, svg);
  const run = () => { g.replaceChildren(); const h = draw(g, svg.clientWidth); svg.setAttribute("viewBox", `0 0 ${svg.clientWidth} ${h}`); svg.style.height = h + "px"; };
  run(); new ResizeObserver(run).observe(svg);
}
/* Keep a label inside the chart: shift it left if it runs past the right edge. */
function fit(node, w) { const b = node.getBBox(); if (b.x + b.width > w - 2) node.setAttribute("x", +node.getAttribute("x") - (b.x + b.width - w + 2)); }

/* Dots with their 90% ranges on one axis; each label sits directly above its line,
   the range below it, the axis and gridlines underneath. */
function rangeChart(id, rows, max, step, tick, rangeText) {
  sized(id, (g, w) => {
    const x = v => 6 + (w - 12) * v / max, rowH = 70, top = 8, base = top + rows.length * rowH;
    for (let v = 0; v <= max + 1e-9; v += step) {
      PV.el("line", {x1: x(v), x2: x(v), y1: top, y2: base, stroke: v ? GRID : AXIS, "stroke-width": 1}, g);
      const t = PV.txt(g, tick(v), {x: x(v), y: base + 16, "text-anchor": v ? "middle" : "start", class: "pv-tick", fill: GREY});
      fit(t, w);
    }
    rows.forEach((r, i) => {
      const y = top + i * rowH + 34;
      PV.el("line", {x1: x(r.lo), x2: x(r.hi), y1: y, y2: y, stroke: INK, "stroke-width": 3}, g);
      PV.el("circle", {cx: x(r.v), cy: y, r: 6, fill: INK}, g);
      fit(PV.txt(g, r.label, {x: x(r.lo), y: y - 12, class: "pv-lab", fill: "var(--text)", ...HALO}), w);
      if (rangeText) fit(PV.txt(g, rangeText(r), {x: x(r.lo), y: y + 20, class: "pv-tick", fill: GREY, ...HALO}), w);
    });
    return base + 24;
  });
}

const [vOut, vIn] = [s.from_zone, s.to_zone];
rangeChart("value", [
  {label: "Shipped from the zone · " + bn(vOut.value_millions), v: vOut.value_millions, lo: vOut.value_range_90_millions[0], hi: vOut.value_range_90_millions[1]},
  {label: "Shipped to it · " + bn(vIn.value_millions), v: vIn.value_millions, lo: vIn.value_range_90_millions[0], hi: vIn.value_range_90_millions[1]}
], 20000, 5000, v => v ? "$" + v / 1000 + "bn" : "$0",
  r => "$" + (r.lo / 1000).toFixed(1) + "–" + (r.hi / 1000).toFixed(1) + "bn");

rangeChart("weight", [vOut, vIn].map((r, i) => {
  const [lo, hi] = range90(r.weight_thousand_short_tons, r.weight_cv_pct);
  return {label: (i ? "Shipped to it · " : "Shipped from the zone · ") + (r.weight_thousand_short_tons / 1000).toFixed(2),
    v: r.weight_thousand_short_tons, lo, hi};
}), 4000, 1000, v => String(v / 1000));

PV.figures([["key", "$5.8 billion", "more plastics and rubber, by value, shipped out of the zone than into it in 2022", ""]]);

/* The six largest domestic sources and destinations: a value bar and a weight bar per
   place, each on one scale across both lists, with the number at the bar's end. */
const NAMES = {"189": "Rest of Indiana", "429": "Rest of Pennsylvania", "171": "Chicago", "182": "Indianapolis",
  "559": "Rest of Wisconsin", "131": "Atlanta", "486": "Houston", "261": "Detroit", "482": "Beaumont, Texas",
  "223": "New Orleans", "422": "Pittsburgh"};
const short = r => { if (!NAMES[r.zone]) throw new Error("freight: no short name for zone " + r.zone); return NAMES[r.zone]; };
const groups = [["Largest sources of shipments in", f.top_domestic_partners.arrives],
  ["Largest destinations of shipments out", f.top_domestic_partners.leaves]];
const all = groups.flatMap(([, rows]) => rows);
const maxV = Math.max(...all.map(r => r.value_millions)), maxW = Math.max(...all.map(r => r.weight_thousand_short_tons));
sized("partners", (g, w) => {
  /* Wide: the name in its own column. Narrow: the name on its own line above the bars. */
  const narrow = w < 560, nameW = narrow ? 0 : 150, gap = narrow ? 22 : 12, col = (w - nameW - gap) / 2, numW = 34;
  const rowH = narrow ? 40 : 24, barY = narrow ? 21 : 5, xV = nameW, xW = nameW + col + gap;
  PV.txt(g, "Dollars, $ million", {x: xV, y: 14, class: "pv-tick", fill: GREY});
  PV.txt(g, narrow ? "Weight, thousand" : "Weight, thousand short tons", {x: xW, y: 14, class: "pv-tick", fill: GREY});
  if (narrow) PV.txt(g, "short tons", {x: xW, y: 30, class: "pv-tick", fill: GREY});
  let y = narrow ? 44 : 30;
  for (const [head, rows] of groups) {
    y += 18;
    PV.txt(g, head, {x: 0, y, class: "pv-lab", fill: "var(--text)", "font-weight": 700});
    y += 8;
    for (const r of rows) {
      const bar = (x0, v, max, fill) => {
        const len = Math.max(2, (col - numW) * v / max);
        PV.el("rect", {x: x0, y: y + barY, width: len, height: 12, fill}, g);
        PV.txt(g, whole(v), {x: x0 + len + 4, y: y + barY + 10, class: "pv-tick", fill: "var(--text)"});
      };
      PV.txt(g, short(r), {x: 0, y: y + 14, class: "pv-tick", fill: "var(--text)"});
      bar(xV, r.value_millions, maxV, INK);
      bar(xW, r.weight_thousand_short_tons, maxW, GREY);
      y += rowH;
    }
  }
  return y + 6;
});
/* The same figures as two tables, with the model's full zone names, for screen readers and checking. */
const tables = document.getElementById("partner-tables");
for (const [dir, label] of [["arrives", "Largest domestic sources of shipments to the zone"], ["leaves", "Largest domestic destinations of shipments from the zone"]]) {
  const table = document.createElement("table");
  table.className = "freight-table";
  table.innerHTML = '<caption>' + label + '</caption><thead><tr><th scope="col">Freight zone</th><th scope="col">$&nbsp;million</th><th scope="col">Thousand short tons</th></tr></thead>';
  const body = table.createTBody();
  for (const row of f.top_domestic_partners[dir]) {
    const tr = body.insertRow(), head = document.createElement("th");
    head.scope = "row"; head.textContent = row.name; tr.append(head);
    tr.insertCell().textContent = whole(row.value_millions);
    tr.insertCell().textContent = whole(row.weight_thousand_short_tons);
  }
  tables.append(table);
}

/* Shipped out minus shipped in, three ways; the label sits above each bar, the value at its end. */
const end = f.by_true_end;
const gapRows = [
  ["Survey", s.difference.value_millions],
  ["Model, at the zone’s edge", f.difference.value_millions],
  ["Model, by first start and last stop", end.starts_value_millions - end.ends_value_millions]];
sized("gaps", (g, w) => {
  const max = Math.max(...gapRows.map(r => r[1])), numW = 52;
  gapRows.forEach(([name, v], i) => {
    const y = 18 + i * 50, len = (w - numW) * v / max;
    PV.txt(g, name, {x: 0, y, class: "pv-lab", fill: "var(--text)"});
    PV.el("rect", {x: 0, y: y + 8, width: len, height: 16, fill: INK}, g);
    PV.txt(g, bn(v), {x: len + 6, y: y + 21, class: "pv-lab", fill: "var(--text)"});
  });
  return 18 + gapRows.length * 50 - 18;
});

await PV.methodology({page: "freight", meta: {...edition.meta,
  source: "The Commodity Flow Survey counts shipments by US shippers in the industries it covers. The Freight Analysis Framework is a national model built on the survey, with foreign-trade records and other sources added.",
  method: "Shipments worth $" + whole(s.within_zone.value_millions) + " million start and end within the zone; the survey counts them in both the out and in totals. This page worked out each 90% range by Census’s method: the estimate plus and minus 1.833 standard errors. Each standard error is the estimate times the published percentage error, which Census rounds to one decimal place.",
  limitations: "An estimate built from few shipments can have too narrow a range, and the public file does not say which estimates those are. The survey leaves out the leg from abroad to the first US stop. The net effect of what it leaves out is unknown.",
  excludes: "The national model publishes no margin of error for these flows and is not tailored to this region. Counted at the zone’s edge, it includes imports that land here and move on, but leaves out foreign shipments whose US trip stays inside the zone. Neither model count includes shipments that start and end inside the zone. On legs crossing the zone’s edge, imports were about $" + whole(f.by_trade_type.imports.leaves.value_millions) + " million leaving and $" + whole(f.by_trade_type.imports.arrives.value_millions) + " million arriving; exports about $" + whole(f.by_trade_type.exports.leaves.value_millions) + " million leaving and $" + whole(f.by_trade_type.exports.arrives.value_millions) + " million arriving.",
  geography: "The official zone is “" + d.meta.zone.official_name + "”. It covers 13 of the cluster’s 18 counties plus Carroll; Ashland, Columbiana, Mahoning, Richland and Trumbull fall outside it. On March " + d.meta.year + " County Business Patterns counts, the cluster counties in the zone held " + d.footprint.zone_jobs_share_bounds_pct.join("% to ") + "% of its plastics and rubber manufacturing jobs. Carroll County publishes no count for that industry, so the lower bound takes all of Carroll’s manufacturing jobs as the ceiling. Job shares cannot allocate freight to counties.",
  no_raw_trends: "The earlier model release rests on a different survey. This comparison covers " + d.meta.year + " only."
}});
})();
