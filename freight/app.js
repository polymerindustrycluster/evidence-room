(async () => {
"use strict";
const d = await PV.data("freight.json");
const edition = await PV.data("edition.json");
const s = d.survey, f = d.framework;
const scope = d.meta.commodity.name + " · " + d.meta.zone.name + " · " + d.meta.year;
const bn = n => "$" + (n / 1000).toFixed(1) + " billion";
const whole = n => Math.round(n).toLocaleString("en-US");
const survey = [s.from_zone, s.to_zone], legs = [f.leaves, f.arrives];
const svg = document.getElementById("value");
const marks = PV.el("g", {}, svg);
function drawRange() {
  const width = svg.clientWidth;
  svg.setAttribute("viewBox", "0 0 " + width + " 112");
  const x = n => 5 + (width - 10) * n / 20000;
  marks.replaceChildren();
  survey.forEach((r, i) => {
    const [lo, hi] = r.value_range_90_millions;
    const y = 33 + i * 53;
    const side = i ? "Shipped to it" : "Shipped from the zone";
    PV.txt(marks, side + " · " + bn(r.value_millions), {x: 4, y: y - 16});
    PV.el("line", {x1: x(lo), x2: x(hi), y1: y, y2: y, stroke: "#0c6473", "stroke-width": 3}, marks);
    PV.el("circle", {cx: x(r.value_millions), cy: y, r: 5, fill: "#0c6473"}, marks);
    PV.txt(marks, "$" + (lo/1000).toFixed(1) + "–" + (hi/1000).toFixed(1) + "bn",
      {x: x((lo+hi)/2), y: y+17, "text-anchor": "middle"});
  });
}
drawRange();
new ResizeObserver(drawRange).observe(svg);
PV.figures([["key", bn(s.from_zone.value_millions), "in plastics and rubber shipments that start in the zone", "Commodity group 24", {scope: "freight-value"}]]);
const end = f.by_true_end;
const gapRows = [
  ["Survey · shipped from minus shipped to", s.difference.value_millions],
  ["Model · US legs · leaving minus arriving", f.difference.value_millions],
  ["Model · true ends · starts minus ends", end.starts_value_millions - end.ends_value_millions]
];
/* horizontal bars: a label above each bar, longest bar full width */
function hbars(id, rows, scope) {
  const svg = document.getElementById(id), g = PV.el("g", {}, svg);
  const draw = () => {
    const w = svg.clientWidth, h = rows.length * 44 + 4;
    svg.setAttribute("viewBox", "0 0 " + w + " " + h); svg.style.height = h + "px";
    g.replaceChildren();
    const max = Math.max(...rows.map(r => r[1]));
    rows.forEach(([name, value, text], i) => {
      const y = 16 + i * 44;
      PV.txt(g, name + " · " + text, {x: 1, y});
      PV.el("rect", {x: 1, y: y + 8, width: Math.max(2, (w - 2) * value / max), height: 9, fill: "#0c6473"}, g);
    });
  };
  draw(); new ResizeObserver(draw).observe(svg);
  svg.querySelector("title").textContent += ". " + rows.map(r => r[0] + " " + r[2]).join(". ");
  document.getElementById(id + "-src").textContent = "Commodity Flow Survey and Freight Analysis Framework · " + scope;
}
hbars("gaps", gapRows.map(([name, value]) => [name, value, "about " + bn(value)]), scope);
function bars(id, field, format) {
  const labels = ["Survey · shipped from the zone", "Survey · shipped to it", "Model · US legs leaving the zone", "Model · US legs arriving"];
  hbars(id, [...survey, ...legs].map((r, i) => [labels[i], r[field], format(r[field])]), scope);
}
bars("weight", "weight_thousand_short_tons", n => (n/1000).toFixed(2));
bars("ratio", "dollars_per_short_ton", n => "$" + whole(n));
const tables = document.getElementById("partners");
for (const [dir, label] of [["leaves","Where the zone’s shipments went · largest domestic destinations"], ["arrives","Where shipments to the zone came from · largest domestic origins"]]) {
  const table = document.createElement("table");
  table.className = "freight-table";
  table.innerHTML = '<caption>' + label + '</caption><thead><tr><th scope="col">Freight zone</th><th scope="col">$&nbsp;million</th><th scope="col">Thousand short tons</th></tr></thead>';
  const body = table.createTBody();
  for (const row of f.top_domestic_partners[dir]) {
    const tr = body.insertRow();
    const head = document.createElement("th");
    head.scope = "row"; head.textContent = row.name; tr.append(head);
    tr.insertCell().textContent = whole(row.value_millions);
    tr.insertCell().textContent = whole(row.weight_thousand_short_tons);
  }
  tables.append(table);
}
await PV.methodology({page: "freight", meta: {...edition.meta,
  source: "The Commodity Flow Survey counts shipments by covered US shippers. The Freight Analysis Framework is a model built on the survey, with foreign-trade records and other sources added. This page uses it to check coverage.",
  method: "Shipments worth $" + whole(s.within_zone.value_millions) + " million start and end within the zone and appear in both survey totals. This page worked out each 90% range by Census’s method: the estimate plus and minus 1.833 standard errors. Each standard error is the estimate times the published percentage error, which Census rounds to one decimal place.",
  limitations: "An estimate built from few shipments can rest on fewer than ten random groups and have too narrow a range. The public file does not give the group count. The survey omits the leg from abroad to the first US stop. The net effect of all its omissions is unknown.",
  excludes: "The national framework has no published error for these flows and is not tailored to this region. Its US-leg sums include imports that land here and move on, but omit foreign shipments whose US legs stay within the zone. Neither model count includes domestic shipments that start and end inside the zone.",
  geography: "The official zone is “" + d.meta.zone.official_name + "”. On March " + d.meta.year + " County Business Patterns counts, the cluster counties in the zone held " + d.footprint.zone_jobs_share_bounds_pct.join("% to ") + "% of its plastics and rubber manufacturing jobs. Carroll County publishes no count for that industry, so the lower bound takes all of Carroll’s manufacturing jobs as the ceiling. Job shares cannot allocate freight to counties.",
  no_raw_trends: "The earlier framework release rests on a different survey. This comparison covers " + d.meta.year + " only."
}});
})();
