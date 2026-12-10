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
plot(document.getElementById("rates"), 166, (g, w) => {
  years.forEach(([year, row], i) => {
    const rate = row.ohio["6"].HOURS;
    const y = i * 84 + 15;
    PV.txt(g, year + " · " + percent(rate.gap_pct), {x: 2, y, "font-weight": "bold"});
    for (const [j, [label, value]] of [["Ohio", rate.ohio], ["US at Ohio’s mix", rate.us_at_ohio_mix]].entries()) {
      const top = y + j * 27 + 17;
      PV.txt(g, label + " · " + dollars(value), {x: 2, y: top});
      PV.el("rect", {x: 2, y: top + 4, width: (w - 4) * value / 125, height: 5, fill: j ? "#5f6663" : teal}, g);
    }
  });
});
PV.figures([["key", "About " + Math.round(-d.years["2022"].ohio["6"].HOURS.gap_pct) + "%", "lower value added per production-worker hour in Ohio", "Compared with the same mix of industries nationally", {scope: "ohio-gap"}]]);
const states = document.getElementById("states");
const hours = document.getElementById("hours");
for (const [year, row] of years) {
  const ranking = row.hourly_rank["6"];
  const rank = ranking.ohio.rank_low;
  const caption = document.createElement("p");
  caption.textContent = year + " · Ohio placed " + rank + "th of " + ranking.ohio.of;
  states.append(caption);
  const svg = PV.el("svg", {role: "img", "aria-labelledby": "states-" + year}, states);
  const label = PV.el("title", {id: "states-" + year}, svg);
  label.textContent = caption.textContent + " by value added per production-worker hour relative to each state’s industry benchmark.";
  svg.setAttribute("aria-describedby", "gaps-" + year);
  const desc = PV.el("desc", {id: "gaps-" + year}, svg);
  desc.textContent = ranking.included.map(r => r.state + " " + percent(r.gap_low_pct) +
    (r.exact ? "" : " to " + percent(r.gap_high_pct))).join(". ");
  plot(svg, 250, (g, w) => {
    const left = 90, right = w - 127;
    const x = n => left + (n + 25) / 50 * (right - left);
    PV.el("line", {x1: x(0), x2: x(0), y1: 15, y2: 248, stroke: "#bdb7ac"}, g);
    PV.txt(g, "0%", {x: x(0), y: 12, "text-anchor": "middle"});
    ranking.included.forEach((r, i) => {
      const y = 31 + i * 23;
      const line = PV.el("g", {class: r.state === "Ohio" ? "ohio" : "peer"}, g);
      PV.txt(line, r.state, {x: 1, y});
      if (!r.exact) {
        // A range under 3 px would vanish; widen it away from zero so it stays on its own side of the axis.
        let x1 = x(r.gap_low_pct), x2 = x(r.gap_high_pct);
        if (x2 - x1 < 3) { if (r.gap_high_pct <= 0) x1 = x2 - 3; else x2 = x1 + 3; }
        PV.el("line", {x1, x2, y1: y-4, y2: y-4,
          stroke: teal, "stroke-width": 6, "stroke-linecap": "butt"}, line);
      } else {
        PV.el("circle", {cx: x(r.gap_low_pct), cy: y-4, r: 3.5, fill: teal}, line);
      }
      const range = r.exact ? percent(r.gap_low_pct) : percent(r.gap_low_pct) + " to " + percent(r.gap_high_pct);
      PV.txt(line, range, {x: w-1, y, "text-anchor": "end"});
    });
  });
}
plot(hours, years.length * 44 + 4, (g, w) => years.forEach(([year, row], i) => {
  const share = row.industries["326199"].ohio_hours_share_pct, y = 16 + i * 44;
  PV.txt(g, year + " · about " + Math.round(share) + "%", {x: 1, y, "font-weight": "bold"});
  PV.el("rect", {x: 1, y: y + 8, width: (w - 2) * share / 100, height: 9, fill: teal}, g);
}));
hours.querySelector("title").textContent += ". " + years.map(([y, r]) => y + " about " + Math.round(r.industries["326199"].ohio_hours_share_pct) + "%").join(". ");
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
  h2: "Ohio exports less plastics and rubber per polymer job than most big polymer states.",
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
