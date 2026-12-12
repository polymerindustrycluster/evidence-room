(async () => {
"use strict";
const {el, txt, hoverable, tableView, CAT, INK, N} = PV;
const D = await PV.data("wages.json");
const FP = PV.footprint(D.meta);
const money = v => "$" + Math.round(v).toLocaleString("en-US");
const med = a => { const s = [...a].sort((x, y) => x - y);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const quart = (a, p) => { const s = [...a].sort((x, y) => x - y), n = s.length;
  const k = p * (n + 1) - 1, f = Math.max(0, Math.min(n - 1, Math.floor(k)));
  const c = Math.min(n - 1, f + 1); return s[f] + (s[c] - s[f]) * (k - f); };
const rows = D.latest_rows.filter(r => r.vs_local_all)
  .sort((a, b) => b.vs_local_all - a.vs_local_all);
const T = D.trend.filter(r => r.vs_local_all);
const years = [...new Set(T.map(r => r.year))].sort();
const pts = years.map(y => {
  const v = T.filter(r => r.year === y).map(r => r.vs_local_all);
  return {year: y, med: med(v), q1: quart(v, .25), q3: quart(v, .75), n: v.length};
});
const dip = pts.reduce((a, b) => b.med < a.med ? b : a);
const manufacturing = await PV.data("mfg.json");
const factoryRows = [];
for (const [name, county] of Object.entries(manufacturing.counties)) {
  const cells = county.payroll_and_jobs;
  if (!cells["325"] || !cells["326"] || !cells["31-33"]) continue;
  const [total, chemicals, products] = ["31-33", "325", "326"].map(code => cells[code]);
  const other = (total[0] - chemicals[0] - products[0]) / (total[1] - chemicals[1] - products[1]);
  factoryRows.push({name, chemicals: chemicals[0] / chemicals[1] / other, products: products[0] / products[1] / other});
}
factoryRows.sort((a, b) => b.chemicals - a.chemicals);
// Draw at the column width. Skip height-only notifications so focus stays on the mark.
function sized(id, draw) {
  const svg = document.getElementById(id), g = el("g", {}, svg);
  let width;
  const run = () => {
    const focus = g.contains(document.activeElement) && document.activeElement.getAttribute("aria-label");
    width = svg.clientWidth;
    g.replaceChildren();
    const h = draw(g, width);
    svg.setAttribute("viewBox", `0 0 ${width} ${h}`);
    svg.style.height = h + "px";
    if (focus) Array.from(g.querySelectorAll("[aria-label]"))
      .find(n => n.getAttribute("aria-label") === focus)?.focus({preventScroll: true});
  };
  run();
  new ResizeObserver(() => { if (svg.clientWidth !== width) run(); }).observe(svg);
  return run;
}

const times = n => n.toFixed(2) + "×";
function label(g, text, x, y, anchor = "start", bold = false) {
  return txt(g, text, {x, y, "text-anchor": anchor, "font-weight": bold ? 900 : 400});
}
function guide(g, x, h, name, same = false) {
  el("line", {x1:x, x2:x, y1:25, y2:h-4, stroke:same ? "#3a4448" : "#ddd9d2",
    "stroke-width":same ? 2 : 1}, g);
  label(g, name, x, 15, "middle", same);
}

sized("open", (g, w) => {
  const h = 30 + factoryRows.length * 23;
  const x = v => 76 + (v - .65) / 1.1 * (w - 88);
  for (const t of (w < 400 ? [1, 1.5] : [.75, 1, 1.25, 1.5]))
    guide(g, x(t), h, t === 1 ? "Same pay" : t + "×", t === 1);
  factoryRows.forEach((r, i) => {
    const y = 39 + i * 23, a = x(r.chemicals), b = x(r.products);
    const shift = Math.abs(a - b) < 14 ? 5 : 0;
    label(g, r.name, 0, y+4);
    el("line", {x1:b, x2:a, y1:y+shift, y2:y-shift, stroke:"#bdb7ac"}, g);
    const circle = el("circle", {cx:a, cy:y-shift, r:5, fill:INK}, g);
    const diamond = el("path", {d:`M${b} ${y+shift-6}l6 6 -6 6 -6 -6z`, fill:CAT[1]}, g);
    const c = r.name + " chemicals, " + times(r.chemicals) + " other factory pay";
    const p = r.name + " plastics and rubber, " + times(r.products) + " other factory pay";
    hoverable(circle, c, c);
    hoverable(diamond, p, p);
    if (r.chemicals < 1) label(g, times(r.chemicals) + " · chemicals", x(1)+9, y+4, "start", true);
  });
  return h;
});
document.getElementById("factorytable").innerHTML = tableView("open",
  "Average payroll per job divided by pay at private factories outside both groups in the same county, 2025",
  ["County", "Chemicals", "Plastics and rubber"],
  factoryRows.map(r => [r.name, times(r.chemicals), times(r.products)]), {label:"Pay compared with other factories"});

const names = {"325":"Chemicals", "3252":"Resin, synthetic rubber and fibers", "3255":"Paint, coatings and adhesives",
  "326":"Plastics and rubber", "3261":"Plastics products", "3262":"Rubber products"};
const rowName = r => r.name + " · " + names[r.naics];
const all = "Highs and lows";
let county = all;
const redraw = sized("prem", (g, w) => {
  const overview = county === all;
  const shown = overview ? [...rows.slice(0, 3), ...rows.slice(-3)] : rows.filter(r => r.name === county);
  const count = shown.filter(r => r.vs_local_all > 1).length;
  document.getElementById("verdict").textContent = overview
    ? "The three highest and three lowest ratios"
    : county + " County · " + count + " of " + shown.length + " published averages beat local pay.";
  const title = document.getElementById("prem-t");
  title.textContent = (overview ? "Highest and lowest pay ratios." : county + " County.") +
    " Average weekly pay relative to local jobs in 2025. " + shown.map(r => rowName(r) + " " + r.vs_local_all.toFixed(2) + " times local pay").join(". ");
  const h = 32 + shown.length * 49, x = v => 43 + (v - .7) / 1.4 * (w - 88);
  for (const t of [1, 1.5, 2]) guide(g, x(t), h, t === 1 ? "Same pay" : t + "×", t === 1);
  shown.forEach((r, i) => {
    const y = 61 + i * 49, pos = x(r.vs_local_all);
    const name = label(g, overview ? rowName(r) : names[r.naics], 1, y-13);
    name.setAttribute("style", "paint-order:stroke;stroke:white;stroke-width:4");
    el("line", {x1:x(1), x2:pos, y1:y, y2:y, stroke:INK, "stroke-width":3}, g);
    const dot = el("circle", {cx:pos, cy:y, r:5, fill:INK}, g);
    const below = r.vs_local_all < 1;
    label(g, r.vs_local_all.toFixed(2), pos+(below ? -9 : 9), y+4, below ? "end" : "start", true);
    const tip = rowName(r) + ", " + money(r.weekly_wage) + " per week, " + N(r.emp) + " jobs";
    hoverable(dot, tip, tip);
  });
  return h;
});
const selector = document.getElementById("csel");
for (const name of [all, ...FP.counties]) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = name;
  b.setAttribute("aria-pressed", String(county === name));
  b.addEventListener("click", () => {
    county = name;
    for (const button of selector.children) button.setAttribute("aria-pressed", String(b === button));
    redraw();
  });
  selector.append(b);
}
document.getElementById("cover-count").insertAdjacentHTML("afterend", PV.differsLink());
document.getElementById("premtable").innerHTML = tableView("prem",
  "All published county and industry pairs in twelve Northeast Ohio counties, 2025. Compare each weekly average with all local jobs and the same private industry nationally. Groups include subgroups, so adding jobs would count some twice.",
  ["County and industry", "× local pay", "× US industry pay", "Weekly pay", "Jobs (overlap)"],
  rows.map(r => [rowName(r) + (r.naics.length === 3 ? " (group)" : " (subgroup)"),
    r.vs_local_all.toFixed(2), r.vs_us.toFixed(2), money(r.weekly_wage), N(r.emp)]),
  {label:"All counties and industries"});
PV.tableTools("#premtable", {placeholder:"County or industry"});

const groups = [
  ["Above local pay, below US industry", true, false],
  ["Below both averages", false, false],
  ["Above both averages", true, true],
  ["Below local pay, above US industry", false, true]
].map(([name, local, us]) => [name, rows.filter(r => (r.vs_local_all > 1) === local && (r.vs_us > 1) === us).length]);
sized("scat", (g, w) => {
  const max = Math.max(...groups.map(([, n]) => n));
  groups.forEach(([name, n], i) => {
    const y = i*48 + 24, width = n / max * (w-36);
    label(g, name, 0, y-8);
    el("rect", {x:0, y, width, height:13, fill:INK}, g);
    label(g, n, width+7, y+12, "start", true);
  });
  return groups.length * 48;
});
document.getElementById("scattable").innerHTML = tableView("scat",
  "Pairings in twelve Northeast Ohio counties. Weekly pay compared with all county jobs and the same industry across the US, 2025",
  ["Comparison", "Pairings"], groups, {label:"Local and national comparisons"});

sized("trend", (g, w) => {
  const x = i => 48 + (w - 96) * i / (pts.length-1);
  const y = v => 197 - (v - 1) * 360;
  for (const t of [1, 1.2, 1.4]) {
    el("line", {x1:42, x2:w-34, y1:y(t), y2:y(t), stroke:t === 1 ? "#3a4448" : "#ddd9d2"}, g);
    label(g, t + "×", 34, y(t)+4, "end");
  }
  const line = key => pts.map((p,i) => x(i) + "," + y(p[key]));
  el("polygon", {points:line("q3").concat(line("q1").reverse()).join(" "), fill:INK, "fill-opacity":.17}, g);
  el("polyline", {points:line("med").join(" "), fill:"none", stroke:INK, "stroke-width":3}, g);
  pts.forEach((p,i) => {
    const dot = el("circle", {cx:x(i), cy:y(p.med), r:4, fill:INK}, g);
    const tip = p.year + " median " + p.med.toFixed(3) + "×, " + p.n + " pairings";
    hoverable(dot, tip, tip);
    if (i === 0 || p === dip || i === pts.length-1) {
      label(g, times(p.med), x(i), y(p.med) + (p === dip ? 21 : -12), "middle", true);
      label(g, p.year, x(i), 221, "middle");
    }
  });
  return 228;
});
document.getElementById("trendtable").innerHTML = tableView("trend",
  "Weekly pay relative to all jobs in each of twelve Northeast Ohio counties, 2015–2025. The low and high columns bound the middle half.",
  ["Year", "Median", "Low", "High", "Pairs"],
  pts.map(p => [p.year, p.med.toFixed(3) + "×", p.q1.toFixed(2), p.q3.toFixed(2), p.n]),
  {label:"Annual medians and spread"});

D.meta.as_of = manufacturing.meta.payroll_and_jobs_retrieved;
await PV.methodology({page:"wages", meta:D.meta, definitions:
  `The opening chart uses private annual payroll and average employment from ${manufacturing.meta.payroll_and_jobs_retrieved}.
  Subtract both industries from manufacturing payroll and jobs before dividing. Each county counts once.
  The other charts use published average weekly pay from ${D.meta.fetched}. The comparison with all factories
  uses manufacturing averages downloaded on ${manufacturing.meta.baseline_retrieved}. BLS can revise earlier releases.
  The industry codes are 325 chemicals, 3252 resins, synthetic rubber and fibers, 3255 paint, coatings and adhesives,
  326 plastics and rubber, 3261 plastics products and 3262 rubber products.
  We count each published county and industry pair once, regardless of size. Weighting the two broad
  groups’ county averages by employment gives a median of 1.26× local pay. Keeping only 3252, 3255 and 326
  covers 24,032 jobs and gives 1.17×. Neither tells us the median worker’s pay.
  Counties in this comparison are ${FP.counties.join(", ")}. The chain page adds Columbiana and Tuscarawas.
  The older fourteen-county region instead includes Crawford, Huron, Richland and Tuscarawas and omits
  Ashtabula and Trumbull.`});
})();
