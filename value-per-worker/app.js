(async () => {
"use strict";
const d = await PV.data("value-added.json");
const edition = await PV.data("edition.json");
const years = Object.entries(d.years);
const dollars = n => "$" + n.toFixed(2);
const percent = n => (n < 0 ? "−" : "+") + Math.abs(n).toFixed(2) + "%";
const money = n => "$" + Math.round(n).toLocaleString("en-US");
const teal = "#0c6473";
function plot(svg, height, draw) {
  const marks = PV.el("g", {}, svg);
  function resize() {
    const w = svg.clientWidth;
    svg.setAttribute("viewBox", "0 0 " + w + " " + height);
    marks.replaceChildren();
    draw(marks, w);
  }
  resize();
  new ResizeObserver(resize).observe(svg);
}
/* Paired bars on one dollar scale: each year's gap as its heading, the value at each bar's end. */
const GREY = "#5f6663";
function pairs(svg, groups, max, fmt) {
  const h = groups.length * 70;
  plot(svg, h, (g, w) => {
    const nameW = 118, numW = 64, x = v => (w - nameW - numW) * v / max;
    groups.forEach(([head, rows], i) => {
      const y = i * 70 + 15;
      PV.txt(g, head, {x: 0, y, "font-weight": "bold"});
      rows.forEach(([label, value], j) => {
        const top = y + 8 + j * 22;
        PV.txt(g, label, {x: 0, y: top + 12});
        PV.el("rect", {x: nameW, y: top + 1, width: x(value), height: 14, fill: j ? GREY : teal}, g);
        PV.txt(g, fmt(value), {x: nameW + x(value) + 5, y: top + 12, "font-weight": "bold"});
      });
    });
  });
  svg.style.height = h + "px";
}
pairs(document.getElementById("rates"), years.map(([year, row]) => {
  const rate = row.ohio["6"].HOURS;
  return [year + " · Ohio " + percent(rate.gap_pct), [["Ohio", rate.ohio], ["US at Ohio’s mix", rate.us_at_ohio_mix]]];
}), 125, dollars);
const states = document.getElementById("states");
/* One row per state, in 2022 order: 2017 as a hollow grey mark, 2022 as a teal one; a line where hours are withheld. */
{
  const [[y0, r0], [y1, r1]] = years, k0 = r0.hourly_rank["6"], k1 = r1.hourly_rank["6"];
  const by0 = Object.fromEntries(k0.included.map(r => [r.state, r]));
  const range = r => r.exact ? percent(r.gap_low_pct) : percent(r.gap_low_pct) + " to " + percent(r.gap_high_pct);
  const svg = PV.el("svg", {role: "img", "aria-labelledby": "states-t"}, states);
  PV.el("title", {id: "states-t"}, svg).textContent = "Ohio placed " + k0.ohio.rank_low + "th of " + k0.ohio.of + " in " + y0 +
    " and " + k1.ohio.rank_low + "th of " + k1.ohio.of + " in " + y1 +
    " by value added per production-worker hour against each state’s benchmark. " +
    k1.included.map(r => r.state + " " + y0 + " " + range(by0[r.state]) + ", " + y1 + " " + range(r)).join(". ");
  /* Each year on its own track, 11px apart, so the two marks never overlap; ranges to scale,
     and a range too short to draw gets a diamond keyed below (PR #104 review). */
  const ROW = 30, TOP = 64, H = TOP + k1.included.length * ROW;
  svg.style.height = H + "px";
  plot(svg, H, (g, w) => {
    const all = [...k0.included, ...k1.included].flatMap(r => [r.gap_low_pct, r.gap_high_pct]);
    const lo = Math.floor(Math.min(...all) / 5) * 5, hi = Math.ceil(Math.max(...all) / 5) * 5;
    const left = 100, right = w - 122, x = n => left + (n - lo) / (hi - lo) * (right - left);
    PV.el("circle", {cx: 6, cy: 10, r: 4, fill: "#ffffff", stroke: GREY, "stroke-width": 1.5}, g);
    PV.txt(g, y0 + ", Ohio " + k0.ohio.rank_low + "th of " + k0.ohio.of, {x: 14, y: 14});
    const lx = Math.min(w / 2, 190);
    PV.el("circle", {cx: lx + 6, cy: 10, r: 4, fill: teal}, g);
    PV.txt(g, y1 + ", Ohio " + k1.ohio.rank_low + "th of " + k1.ohio.of, {x: lx + 14, y: 14});
    const diamond = (cx, cy, stroke, parent) => PV.el("path", {d: `M${cx},${cy - 5}L${cx + 5},${cy}L${cx},${cy + 5}L${cx - 5},${cy}Z`,
      fill: "#ffffff", stroke, "stroke-width": 1.5}, parent);
    diamond(6, 30, GREY, g);
    PV.txt(g, "a range too narrow to draw at this scale; the table prints it", {x: 14, y: 34});
    PV.txt(g, "0%", {x: x(0), y: 52, "text-anchor": "middle"});
    PV.el("line", {x1: x(0), x2: x(0), y1: 57, y2: H, stroke: "#bdb7ac"}, g);
    k1.included.forEach((r, i) => {
      const y = TOP + 18 + i * ROW, ohio = r.state === "Ohio", line = PV.el("g", {class: ohio ? "ohio" : "peer"}, g);
      PV.txt(line, r.state, {x: 1, y});
      const mark = (q, hollow) => {
        const cy = y - (hollow ? 15 : 4), stroke = hollow ? GREY : teal;
        if (!q.exact) {
          const x1 = x(q.gap_low_pct), x2 = x(q.gap_high_pct);
          if (x2 - x1 < 3) diamond((x1 + x2) / 2, cy, stroke, line);
          else PV.el("line", {x1, x2, y1: cy, y2: cy, stroke, "stroke-width": 4}, line);
        } else PV.el("circle", {cx: x(q.gap_low_pct), cy, r: 4, fill: hollow ? "#ffffff" : teal,
          stroke, "stroke-width": 1.5}, line);
      };
      mark(by0[r.state], true);
      mark(r, false);
      PV.txt(line, range(r), {x: w - 1, y, "text-anchor": "end"});
    });
  });
}
const comparisons = years.map(([year, row]) => {
  const rates = Object.entries(row.ohio).map(([depth, measures]) => {
    const rate = measures.HOURS, emp = measures.EMP;
    return depth + "-digit industries, Ohio and benchmark respectively: value added per production-worker hour " +
      dollars(rate.ohio) + " and " + dollars(rate.us_at_ohio_mix) + " (" + percent(rate.gap_pct) +
      "). Value added per employee " + money(emp.ohio) + " and " + money(emp.us_at_ohio_mix) + " (" + percent(emp.gap_pct) + ").";
  });
  return year + ". " + rates.join(" ");
});
const capital = d.capital_spending;
const earlier = capital["2017"], later = capital["2022"];
const gap = (n, digits = 1) => Math.abs(n).toFixed(digits) + "%";
const relative = n => gap(n) + (n < 0 ? " below" : " above");
const figures = {
  ohio: money(later["6"].EMP.ohio),
  us: money(later["6"].EMP.us_at_ohio_mix),
  industries: String(later.six_digit_industries),
  "six-gap": relative(earlier["6"].EMP.gap_pct),
  "four-gap": relative(earlier["4"].EMP.gap_pct),
};
for (const [year, data] of Object.entries(capital)) {
  figures["ohio-" + year] = money(data["6"].EMP.ohio);
  figures["us-" + year] = money(data["6"].EMP.us_at_ohio_mix);
}
// Check the text available with scripting off against the same data as the claims.
for (const [id, text] of Object.entries(figures)) {
  if (document.getElementById("capex-" + id).textContent !== text) {
    throw new Error("Capital spending text differs from data for " + id + ": expected " + text);
  }
}
pairs(document.getElementById("capex"), Object.entries(capital).map(([year, data]) =>
  [year, [["Ohio", data["6"].EMP.ohio], ["US at Ohio’s mix", data["6"].EMP.us_at_ohio_mix]]]), 14000, money);
const imputation = later.ohio_employment_imputation;
const capitalMethod = "Capital spending covers new and used buildings, structures, machinery and equipment. " +
  "Using production-worker hours and Ohio’s mix of those hours across six-digit industries, Ohio spent " +
  gap(later["6"].HOURS.gap_pct, 2) + " less per hour than its US benchmark in 2022. At four digits it spent " +
  gap(later["4"].HOURS.gap_pct, 2) + " less.";
const capitalLimits = "Capital spending uses each year’s prices and covers two census years. The US benchmark includes Ohio. " +
  "Census withheld spending for " + earlier.ohio_withheld_six_digit + " six-digit Ohio industries in 2017 and " +
  later.ohio_withheld_six_digit + " in 2022. The comparison uses Ohio’s published statewide spending total, so how that " +
  "spending splits across the withheld industries cannot change the result. One large project can move a state’s figure. " +
  "In each census, Census imputed " + imputation.low_pct + "% to under " + imputation.high_pct_exclusive +
  "% of Ohio employment. That uncertainty carries into the per-employee comparison and its industry weights. " +
  "The lack of a Census margin of error applies to spending too.";
const exportData = await PV.data("exports-per-job.json");
const exportYears = Object.keys(exportData.years);
const exportOhio = exportData.years[exportData.cohort_year].states.OH;
const exportRank = exportData.years[exportData.cohort_year].ohio_rank;
const [wisconsinLow, wisconsinHigh] = exportData.years[exportData.cohort_year].states.WI.jobs;
const count = n => n.toLocaleString("en-US");
const exportSection = document.getElementById("exports-per-job");
const exportTable = exportSection.querySelector("table");
const exportText = {
  h2: "Ohio exports less plastics and rubber per polymer job than most big polymer states",
  "#exports-per-job-result": "In " + exportData.cohort_year +
    ", Ohio ranked seventh in exports per job among the ten states with the most polymer jobs. Its " +
    money(exportOhio.exports) + " in plastics and rubber exports came to " + money(exportOhio.per_job[0]) +
    " per job across " + count(exportOhio.jobs[0]) + " jobs.",
  "#exports-per-job-cohort": "We divide the value of exports in Harmonized System chapters 39 and 40 by the sum of private annual average jobs in the three industries. " +
    "We use the same ten states in every column, chosen by their " + exportData.cohort_year +
    " job counts. Ohio ranked seventh in exports per job within this group in all five years. " +
    "The 2017 and 2022 Economic Census peer groups include Georgia. The 2024 export group includes Tennessee in its place.",
  "#exports-per-job-bounds": "The Bureau of Labor Statistics withheld one of Wisconsin’s three job counts in " +
    exportData.cohort_year + ". Its job count lies between " + count(wisconsinLow) + " and " + count(wisconsinHigh) +
    ". We bound withheld or absent counts using the jobs left after subtracting published counts from the national total, with room for rounding.",
};
for (const [selector, expected] of Object.entries(exportText)) {
  if (exportSection.querySelector(selector)?.textContent !== expected) {
    throw new Error("Exports per job text differs from data for " + selector);
  }
}
const exportStates = {CA: "California", GA: "Georgia", IL: "Illinois", IN: "Indiana", MI: "Michigan",
  NC: "North Carolina", OH: "Ohio", PA: "Pennsylvania", TN: "Tennessee", TX: "Texas", WI: "Wisconsin"};
const exportGroup = new Set(exportData.cohort.map(state => exportStates[state]));
for (const [, row] of years) {
  const censusGroup = new Set(row.hourly_rank["6"].included.map(state => state.state));
  if (censusGroup.size !== 10 ||
      [...censusGroup].filter(state => !exportGroup.has(state)).join() !== "Georgia" ||
      [...exportGroup].filter(state => !censusGroup.has(state)).join() !== "Tennessee") {
    throw new Error("Exports per job cohort differs from the published comparison");
  }
}
if (exportRank.join() !== "7,7" || exportGroup.size !== 10 || exportYears.length !== 5 ||
    !exportYears.every(year => exportData.years[year].ohio_rank.join() === "7,7")) {
  throw new Error("Exports per job rank, cohort size or year count changed");
}
const expectedTable = [["State", ...exportYears], ...exportData.cohort.map(state => [
  state, ...exportYears.map(year => [...new Set(exportData.years[year].states[state].per_job)].map(money).join("–"))
])];
const printedTable = [...exportTable.rows].map(row => [...row.cells].map(cell => cell.textContent));
if (JSON.stringify(printedTable) !== JSON.stringify(expectedTable)) {
  throw new Error("Exports per job table differs from data");
}
/* 2024 exports per job, highest first; a withheld job count gives a range, drawn as a thin line past the bar. */
const exportRows = exportData.cohort.map(st => [exportStates[st], exportData.years[exportData.cohort_year].states[st].per_job])
  .sort((a, b) => Math.max(...b[1]) - Math.max(...a[1]));
const exportMax = Math.max(...exportRows.flatMap(r => r[1]));
const exportsSvg = document.getElementById("exports");
plot(exportsSvg, exportRows.length * 21 + 4, (g, w) => {
  const nameW = 104, numW = 112, x = v => (w - nameW - numW) * v / exportMax;
  exportRows.forEach(([name, vals], i) => {
    const y = 16 + i * 21, lo = Math.min(...vals), hi = Math.max(...vals), ohio = name === "Ohio";
    PV.txt(g, name, {x: 0, y, "font-weight": ohio ? "bold" : "normal"});
    PV.el("rect", {x: nameW, y: y - 11, width: x(lo), height: 13, fill: ohio ? teal : GREY}, g);
    if (hi > lo) PV.el("line", {x1: nameW + x(lo), x2: nameW + x(hi), y1: y - 4.5, y2: y - 4.5, stroke: GREY, "stroke-width": 2}, g);
    PV.txt(g, [...new Set(vals)].map(money).join("–"), {x: nameW + x(hi) + 5, y, "font-weight": ohio ? "bold" : "normal"});
  });
});
exportsSvg.style.height = (exportRows.length * 21 + 4) + "px";
await PV.methodology({page: "value-per-worker", meta: {...edition.meta,
  as_of: exportData.meta.fetched,
  source: "US Census Bureau, 2017 and 2022 Economic Census manufacturing tables. Dollar amounts use each census year’s prices.",
  definition: "Value added is shipments less materials, supplies, fuel, electricity and contract work, plus resale margin and the change in finished-goods and work-in-process inventories. Employment counts everyone on payroll in the pay period that includes March 12, full- and part-time. Hours count time worked by production workers only.",
  bases: [...comparisons, capitalMethod].join("<br><br>"),
  method: "Each gap equals the state rate divided by its benchmark, minus one. The hourly benchmark weights each industry by its share of production-worker hours; the per-employee benchmark weights by its share of employment. When the Census table withholds a state’s hours for an industry (flag D, to protect individual companies), the state’s published total sets the hours left to assign. Assigning these to the missing industries with the highest or lowest US rates gives the ends of its range.",
  suppression: "Census withheld Ohio value added for two industries in 2022. The statewide total less the published industries gives one residual for the pair. Any split gives the same statewide gap. We never fill a withheld cell or count it as zero. For the comparison excluding Ohio, we pool those two industries in 2022.",
  limitations: "Census publishes no margin of error for these gaps. The desk chose the 5% threshold for this story. It has no Census basis.<br><br>" + capitalLimits
}});
})();
