(async () => {
"use strict";
const {el, txt, hoverable, tableView, INK} = PV;
const D = await PV.data("federal.json");
const A = await PV.data("techhub.json");
const R = await PV.data("awards.json");
const FP = PV.footprint(D.meta);
const usd = v => "$" + Math.round(v).toLocaleString("en-US");

// Round the integer first. Rounding 2.65 as a float would understate the smallest grant.
const short = v => "$" + (Math.round(v / 1e5) / 10).toFixed(1) + "M";
const PARTIAL = 2026;
const fys = [...new Set(D.naics.map(r => r.fy))].sort((a, b) => a - b);
const sumBy = (key, pred) => D.naics.filter(pred).reduce((s, r) => s + r[key], 0);
const real = {}, nom = {};
fys.forEach(fy => { real[fy] = sumBy("real", r => r.fy === fy);
                    nom[fy] = sumBy("amount", r => r.fy === fy); });
const totalReal = fys.reduce((s, fy) => s + real[fy], 0);
const totalNom = fys.reduce((s, fy) => s + nom[fy], 0);
const closed = fys.filter(fy => fy !== PARTIAL);
const avgClosed = closed.reduce((s, fy) => s + real[fy], 0) / closed.length;
const byCode = {};
D.naics.forEach(r => {
  const c = byCode[r.code] = byCode[r.code] ||
    {code: r.code, name: r.name, amount: 0, real: 0, years: new Set()};
  c.amount += r.amount; c.real += r.real; c.years.add(r.fy);
});
const codes = Object.values(byCode).sort((a, b) => b.real - a.real);
const Cap = s => (s || "").toLowerCase()
  .replace(/(^|[\s\-./(&])([a-z])/g, (m0, p, c) => p + c.toUpperCase())
  .replace(/'/g, "’")
  .replace(/\b(Llc|Rfd|Hdt|Mqm|Usa|Iii|Idiq|Jwod)\b/g, m => m.toUpperCase());
const esc = s => (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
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

PV.figures([
  ["key", short(avgClosed), "per year in federal prime contract commitments",
    "Seven finished fiscal years, 2025 dollars", {scope: "fed-closed-average"}]
]);

function bar(g, x, y, width, value, name, detail = usd(value)) {
  const mark = el("rect", {x, y, width, height:15, fill:INK}, g);
  const tip = name + " · " + detail;
  hoverable(mark, esc(tip), tip);
  txt(g, short(value), {x:x+width+6, y:y+12, class:"amount"});
}

sized("fy", (g, w) => {
  const left = 42, h = 34 + 32 * closed.length;
  const scale = v => (w - left - 60) * v / Math.max(A.award, ...closed.map(fy => real[fy]));
  // The two rules share a scale. Keep the bar-end amounts legible across both.
  for (const [name, value, average] of [["Average", avgClosed, true], ["Grant", A.award, false]]) {
    const x = left + scale(value);
    txt(g, name + " " + short(value), {x:average ? x-15 : x+3, y:16, "text-anchor":average ? "end" : "middle", class:"amount"});
    el("line", {x1:x, x2:x, y1:24, y2:h, stroke:average ? "#3a4448" : "#c85f0c",
      "stroke-width":average ? 2 : 3, "stroke-dasharray":average ? "5 3" : "none"}, g);
  }
  closed.forEach((fy, i) => {
    const y = 40 + 32*i;
    txt(g, fy, {x:0, y:y+12});
    bar(g, left, y, scale(real[fy]), real[fy], "Fiscal " + fy + " in 2025 dollars");
  });
  return h+2;
});

// On narrow screens each name moves above its own bar. The amount stays at the end.
function ranked(id, rows) {
  sized(id, (g, w) => {
    const stacked = w < 540, left = stacked ? 0 : 222, step = stacked ? 49 : 35;
    const max = Math.max(...rows.map(r => r.value));
    rows.forEach(({name, value, detail}, i) => {
      const y = i * step + (stacked ? 24 : 8);
      txt(g, name, {x:0, y:y+(stacked ? -7 : 12)});
      bar(g, left, y, (w-left-66)*value/max, value, name, detail);
    });
    return rows.length*step;
  });
}
const industries = {"326299":"All other rubber products", "326211":"Tires, excluding retreading",
  "325510":"Paint and coatings", "326122":"Plastics pipe and fittings", "325998":"Other chemical preparations"};
ranked("na", codes.slice(0, 5).map(c => ({name:industries[c.code] || c.name, value:c.real})));
const companies = {"RFD BEAUFORT INC.":"RFD Beaufort", "GOODYEAR TIRE & RUBBER COMPANY, THE":"Goodyear",
  "HDT EXPEDITIONARY SYSTEMS INC":"HDT Expeditionary Systems",
  "THE SHERWIN-WILLIAMS COMPANY":"Sherwin-Williams",
  "STRATEGIC TECHNOLOGY ENTERPRISES, INC.":"Strategic Technology Enterprises"};
ranked("rc", R.recipients.slice(0, 5).map(r => ({name:companies[r.name] || Cap(r.name), value:r.total})));
ranked("leads", A.leads.map(r => ({name:r.name, value:r.amount, detail:short(r.amount) + " for " + r.funds})));

function table(id, label, caption, head, rows, note) {
  const html = tableView(id, caption, head, rows, {label});
  document.getElementById(id + "table").innerHTML = note
    ? html.replace("</details>", `<p class="tnote">${note}</p></details>`) : html;
}
table("fy", "Fiscal years and the grant",
  "Federal prime contract commitments by fiscal year. The average excludes the partial year. The grant is a separate comparison.",
  ["Fiscal year", "2025 dollars", "Original dollars"],
  [...fys.map(fy => [fy === PARTIAL ? fy+" (partial)" : fy, usd(real[fy]), usd(nom[fy])]),
    ["Annual average", short(avgClosed), "—"], ["Tech Hub grant", short(A.award_2025_dollars).replace("M", " million"), usd(A.award)]],
  `Including partial fiscal ${PARTIAL}, commitments total ${short(totalReal)} in 2025 dollars and ${short(totalNom)} at original prices.
  Annual totals include reductions, even when a whole industry ends the year below zero.`);

table("na", "All manufacturing categories in both groups",
  "Net commitments for chemical, plastics and rubber manufacturing, fiscal 2019 through partial 2026. The last column counts years with a reported amount.",
  ["Industry", "2025 dollars", "Original dollars", "NAICS", "Years"],
  codes.map(r => [esc(r.name), usd(r.real), usd(r.amount), r.code, r.years.size]),
  `USAspending reports ${D.naics.length} of the ${codes.length * fys.length} possible industry and year combinations.
  A missing entry does not establish zero activity.`);
PV.tableTools("#natable", {placeholder:"Industry or code"});

table("rc", "All contract recipients",
  "Prime contracts with activity in fiscal 2019 through partial 2026. Amounts cover whole contract lives, in original dollars.",
  ["Recipient", "Commitments", "Contracts", "Chief buyer", "Industry code", "Largest contract"],
  R.recipients.map(r => [esc(Cap(r.name)), usd(r.total), r.awards, esc(r.agency), r.naics, usd(r.largest.amount)]),
  `We combined ${R.meta.name_variants_merged} spelling variants. The count includes ${R.meta.zero_awards} contracts with zero net commitments.`);
PV.tableTools("#rctable", {placeholder:"Company, agency or code"});

table("rg", "Contracts of $500,000 or more",
  "Whole contract commitments in original dollars. Years give the period of performance. The issuing office supplied the descriptions, some incomplete.",
  ["Recipient", "Commitments", "Buying office", "Industry code", "Years", "Description", "Record"],
  R.register.map(r => [esc(Cap(r.recipient)), usd(r.amount), esc(r.sub_agency), r.naics,
    `${r.start.slice(0,4)}–${r.end.slice(0,4)}`, esc(r.what),
    `<a href="https://www.usaspending.gov/award/${encodeURIComponent(r.usaspending_id)}">USAspending</a>`]));
PV.tableTools("#rgtable", {placeholder:"Recipient, office or purchase"});

table("leads", "Project leads and grants", "Sustainable Polymers Tech Hub grants as awarded",
  ["Lead", "Grant", "Project"], A.leads.map(l => [esc(l.name), short(l.amount), esc(l.funds)]));


D.meta.basis = R.meta.basis;
D.meta.sources = R.meta.source;
await PV.methodology({page:"federal-money", meta:D.meta, definitions:
  `We use the former PIC-12 counties of Northeast Ohio. They are ${FP.counties.join(", ")}.
  ${FP.differs.replace("the vault’s", "the older")}`});
})();
