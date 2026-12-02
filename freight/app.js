(async () => {
"use strict";
const d = await PV.data("freight.json");
const edition = await PV.data("edition.json");
const s = d.survey, f = d.framework;
const scope = d.meta.commodity.name + " · " + d.meta.zone.name + " · " + d.meta.year;
const bn = n => "$" + (n / 1000).toFixed(1) + " billion";
const whole = n => Math.round(n).toLocaleString("en-US");
const set = (id, str) => { document.getElementById(id).textContent = str; };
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
    PV.el("line", {x1: x(lo), x2: x(hi), y1: y, y2: y, stroke: "white", "stroke-width": 3}, marks);
    PV.el("circle", {cx: x(r.value_millions), cy: y, r: 5, fill: "white"}, marks);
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
  ["US legs · leaving minus arriving", f.difference.value_millions],
  ["True ends · starts minus ends", end.starts_value_millions - end.ends_value_millions]
];
document.getElementById("gaps").innerHTML = '<p class="fig-title">The gap narrows with broader coverage</p>' +
  gapRows.map(([name, value]) => '<p>' + name + ' · about <b>' + bn(value) +
    '</b><span style="width:' + 100 * value / s.difference.value_millions + '%"></span></p>').join("") +
  '<p class="src">Commodity Flow Survey and Freight Analysis Framework · ' + scope + '</p>';
set("ends", "In the model, about " + bn(end.starts_value_millions) + " starts in the zone and " + bn(end.ends_value_millions) + " ends there.");
set("premium", "Divide value by weight. Shipments from the zone averaged about " + s.difference.dollars_per_short_ton_premium_pct + "% more per ton than shipments to it. US legs leaving the zone averaged about " + f.difference.dollars_per_short_ton_premium_pct + "% more than those arriving. Neither ratio has a published error.");
function bars(id, field, format, title) {
  const box = document.getElementById(id);
  const rows = [...survey, ...legs];
  const max = Math.max(...rows.map(r => r[field]));
  const labels = ["Survey · shipped from the zone", "Survey · shipped to it", "Model · US legs leaving the zone", "Model · US legs arriving"];
  box.className = "freight-bars";
  box.innerHTML = '<p class="fig-title">' + title + '</p>' + rows.map((r, i) =>
    '<p>' + labels[i] + ' · <b>' + format(r[field]) + '</b><span style="width:' + 100*r[field]/max + '%"></span></p>').join("") +
    '<p class="src">Commodity Flow Survey and Freight Analysis Framework · ' + scope + '</p>';
}
bars("weight", "weight_thousand_short_tons", n => (n/1000).toFixed(2), "Both measures put weight near 3 million short tons each way");
bars("ratio", "dollars_per_short_ton", n => "$" + whole(n), "A ton is worth more on shipments from the zone");
const tables = document.getElementById("partners");
for (const [dir, label] of [["leaves","Shipped to"], ["arrives","Shipped from"]]) {
  const table = document.createElement("table");
  table.className = "freight-table";
  table.innerHTML = '<caption>' + label + ' · largest domestic partners by value</caption><thead><tr><th scope="col">Freight zone</th><th scope="col">$ million</th><th scope="col">Thousand short tons</th></tr></thead>';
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
const t = f.by_trade_type;
set("legs", "On US legs crossing the boundary, imports account for about $" + whole(t.imports.leaves.value_millions) + " million leaving and $" + whole(t.imports.arrives.value_millions) + " million arriving. For exports the figures are about $" + whole(t.exports.leaves.value_millions) + " million leaving and $" + whole(t.exports.arrives.value_millions) + " million arriving.");
await PV.methodology({page: "freight", meta: {...edition.meta,
  source: "The Commodity Flow Survey counts shipments by covered US shippers. The Freight Analysis Framework adds foreign-trade records and other sources to the survey to check coverage.",
  method: "Shipments worth $" + whole(s.within_zone.value_millions) + " million start and end within the zone and appear in both survey totals. Census builds each 90% range by adding and subtracting 1.833 standard errors, using the published percentage error times the estimate.",
  limitations: "A cell built from few shipments can have fewer than ten random groups and too narrow a range. The public file does not give the group count. The survey omits the leg from abroad to the first US stop. The net effect of all its omissions is unknown.",
  excludes: "The national framework has no published error for these flows and is not tailored to this region. Its US-leg sums include imports that land here and move on, but omit foreign shipments whose US legs stay within the zone.",
  geography: "The official zone is “" + d.meta.zone.official_name + "”. In March " + d.meta.year + " County Business Patterns, the cluster counties in the zone held " + d.footprint.zone_jobs_share_bounds_pct.join("% to ") + "% of its plastics and rubber jobs. Job shares cannot allocate freight to counties.",
  no_raw_trends: "The earlier framework release rests on a different survey. This comparison covers " + d.meta.year + " only."
}});
})();
