(async () => {
"use strict";
const d = await PV.data("defense-awards.json");
const INK = "#0c6473", GREY = "#5f6663", GRID = "#ddd9d2";
const pct = n => n.toFixed(1) + "%";
const count = n => n.toLocaleString("en-US");
/* Redraw an svg from its own width on load and on resize; draw returns the height. */
function chart(id, draw) {
  const svg = document.getElementById(id), g = PV.el("g", {}, svg);
  const run = () => { g.replaceChildren(); const h = draw(g, svg.clientWidth); svg.setAttribute("viewBox", `0 0 ${svg.clientWidth} ${h}`); svg.style.height = h + "px"; };
  run(); new ResizeObserver(run).observe(svg);
}
const table = (id, ...args) => { document.getElementById(id).innerHTML = PV.tableView(...args); };

/* Ohio against the US, by awards and by dollars: the label above each pair, the value at each bar's end. */
chart("lead", (g, w) => {
  [["Share of awards", "share"], ["Share of award dollars", "dollar_share"]].forEach(([label, key], i) => {
    const top = 16 + i * 70;
    PV.txt(g, label, {x: 0, y: top, "font-weight": "bold"});
    [["Ohio", d.ohio], ["US", d.us]].forEach(([name, row], j) => {
      const y = top + 22 + j * 22, len = (w - 96) * row[key] / 100;
      PV.txt(g, name, {x: 0, y});
      PV.el("rect", {x: 40, y: y - 12, height: 14, width: len, fill: j ? GREY : INK, "data-pv-id": name}, g);
      PV.txt(g, pct(row[key]), {x: 46 + len, y, "font-weight": j ? "normal" : "bold"});
    });
  });
  return 16 + 70 + 22 + 22 + 8;
});
table("leadtable", "lead", "Defense share, 2020–23", ["Place", "Awards", "Dollars"],
  [["Ohio", d.ohio], ["US", d.us]].map(([n, r]) => [n, pct(r.share), pct(r.dollar_share)]), {twin: "lead", label: "Ohio and US", ids: ["Ohio", "US"]});

/* Dots on a track, with the value at the row's end; gridlines and ticks are drawn after the rows. */
function dots(id, rows, max, step, tickText) {
  document.getElementById(id + "-t").textContent += ". " + rows.map(r => r.label + " " + r.unit).join(". ");
  chart(id, (g, w) => {
    const annual = id === "annual", left = annual ? 45 : 110, right = w - 64, rowH = annual ? 24 : 16;
    const x = v => left + (right - left) * v / max;
    rows.forEach(({label, value, unit}, i) => {
      const y = 16 + i * rowH, ohio = label === "Ohio";
      PV.txt(g, label, {x: 0, y, "font-weight": ohio ? "bold" : "normal"});
      PV.el("line", {x1: left, x2: right, y1: y - 4, y2: y - 4, stroke: GRID}, g);
      PV.el("circle", {cx: x(value), cy: y - 4, r: ohio || annual ? 6 : 4, fill: ohio || annual ? INK : GREY, "data-pv-id": label}, g);
      PV.txt(g, unit, {x: w - 1, y, "text-anchor": "end", "font-weight": ohio ? "bold" : "normal"});
    });
    const base = 16 + (rows.length - 1) * rowH + 10;
    for (let v = 0; v <= max; v += step) PV.txt(g, tickText(v), {x: x(v), y: base + 12, "text-anchor": v ? "middle" : "start", class: "pv-tick", fill: GREY});
    return base + 18;
  });
}
const years = Object.entries(d.years);
dots("annual", years.map(([label, r]) => ({label, value: r.gap, unit: r.gap.toFixed(1) + " pts"})), 25, 5, v => String(v));
table("annualtable", "annual", "Ohio minus US Defense share", ["Year", "Gap"],
  years.map(([y, r]) => [y, r.gap.toFixed(1) + " pts"]), {twin: "annual", label: "each year", ids: years.map(([y]) => y)});
dots("states", d.states.map(r => ({label: r.name, value: r.share, unit: pct(r.share)})), 100, 25, v => v + "%");
table("statestable", "states", "Defense share of awards", ["State", "Share"],
  d.states.map(r => [r.name, pct(r.share)]), {twin: "states", label: "all 26 states", ids: d.states.map(r => r.name)});

await PV.methodology({page: "defense-awards", meta: {...d.meta,
  definition: "One row is one award in the Small Business Innovation Research (SBIR) or Small Business Technology Transfer (STTR) program, any phase, from one department to a firm at its recorded address.",
  method: "The national share includes Ohio, DC and territories; the state ranking leaves out DC and territories.",
  bases: "The award file held " + count(d.file_rows) + " rows. We left out " + d.excluded_year + ", for which it held only " + d.excluded_2024 + ".",
  source: d.meta.source + " Dollar shares use the award amount as recorded.",
  limitations: "The file gives no applications, win rates or reason for the Ohio gap. The polymer screen matches eleven words listed in the README; the exact " + d.polymer.confidence + "% binomial interval for the matched Ohio share is " +
    d.polymer.interval.map(Math.round).join("–") + "%."}});
})();
