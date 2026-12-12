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
    "Average for seven full fiscal years", {scope: "fed-closed-average"}]
]);

function bar(g, x, y, width, value, name, detail = usd(value)) {
  const mark = el("rect", {x, y, width, height:15, fill:INK}, g);
  const tip = name + " · " + detail;
  hoverable(mark, esc(tip), tip);
  txt(g, short(value), {x:x+width+6, y:y+12, class:"amount"});
}

const awards = A.award_2025_dollars;
const inMillions = v => short(v).replace("M", " million");
sized("fy", (g, w) => {
  const left = 38, gap = 34, top = 57;
  const scale = v => (w - left - 59) * v / Math.max(awards, ...closed.map(fy => real[fy]));
  const mid = left + scale((avgClosed + awards) / 2);
  const rules = [
    {x:left+scale(avgClosed), title:"Average", amount:inMillions(avgClosed), dashed:true},
    {x:left+scale(awards), title:"Awards", amount:inMillions(awards), dashed:false}
  ];
  for (const {x, title, amount, dashed} of rules) {
    const anchor = dashed ? "end" : "start";
    const pos = dashed ? Math.min(mid-7,x+20) : Math.max(mid+7,x-20);
    txt(g, title, {x:pos, y:14, "text-anchor":anchor});
    txt(g, amount, {x:pos, y:31, "text-anchor":anchor, class:"amount"});
    // Run both reference lines through the space between rows, clear of every amount.
    for (let i=0; i<=closed.length; i++) {
      const y = top + i*gap;
      el("line", {x1:x, x2:x, y1:y-16, y2:y-3, stroke:dashed ? "#3a4448" : "#c85f0c",
        "stroke-width":dashed ? 2 : 3, "stroke-dasharray":dashed ? "5 3" : "none"}, g);
    }
  }
  closed.forEach((fy, i) => {
    const y = top + gap*i;
    txt(g, fy, {x:0, y:y+12});
    bar(g, left, y, scale(real[fy]), real[fy], "Fiscal " + fy + " in 2025 dollars");
  });
  return top + gap*closed.length;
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
  "325510":"Paint and coatings", "326122":"Pipe code (includes air conditioners)", "325998":"Other chemical preparations"};
ranked("na", codes.slice(0, 5).map(c => ({name:industries[c.code] || c.name, value:c.real})));
const companies = {"RFD BEAUFORT INC.":"RFD Beaufort", "GOODYEAR TIRE & RUBBER COMPANY, THE":"Goodyear",
  "HDT EXPEDITIONARY SYSTEMS INC":"HDT Expeditionary Systems",
  "THE SHERWIN-WILLIAMS COMPANY":"Sherwin-Williams",
  "STRATEGIC TECHNOLOGY ENTERPRISES, INC.":"Strategic Technology Enterprises"};
ranked("rc", R.recipients.slice(0, 5).map(r => ({name:companies[r.name] || Cap(r.name), value:r.total})));
ranked("leads", A.leads.map(r => ({name:r.name, value:r.amount, detail:short(r.amount) + " for " + r.funds})));

function table(id, label, caption, head, rows, note) {
  const html = tableView(id, caption, head, rows, {label});
  const host = document.getElementById(id + "table");
  host.innerHTML = note
    ? html.replace("</details>", `<p class="tnote">${note}</p></details>`) : html;
  // When wide tables stack on phones, each value keeps its own column label.
  if (head.length > 3) {
    for (const cell of host.querySelectorAll("tbody td")) cell.dataset.label = head[cell.cellIndex];
  }
}
function tableTools(host, placeholder, name, source) {
  const {filter} = PV.tableTools(host, {placeholder});
  const link = document.createElement("a");
  link.download = name + ".json";
  link.href = URL.createObjectURL(new Blob([JSON.stringify(source)], {type:"application/json"}));
  link.textContent = `Download ${name} data`;
  filter.parentElement.append(link);
}
table("fy", "Fiscal years, average and awards",
  `Net prime contract commitments by fiscal year. The lines compare the ${inMillions(avgClosed)} annual average with ${inMillions(awards)} in one-time Tech Hub awards, both in 2025 dollars. The average excludes partial 2026.`,
  ["Fiscal year", "2025 dollars", "Original dollars"],
  fys.map(fy => [fy === PARTIAL ? fy+" (partial)" : fy, usd(real[fy]), usd(nom[fy])]),
  `The seven grants totaled ${usd(A.award)} as awarded.
  Including partial fiscal ${PARTIAL}, commitments total ${short(totalReal)} in 2025 dollars and ${short(totalNom)} at original prices.
  Totals include reductions, even when a whole industry ends a year below zero.`);

table("na", "All manufacturing categories in both groups",
  "Net commitments for chemical, plastics and rubber manufacturing, fiscal 2019 through partial 2026. The last column counts years with a reported amount.",
  ["Industry", "2025 dollars", "Original dollars", "NAICS", "Years"],
  codes.map(r => [esc(r.name), usd(r.real), usd(r.amount), r.code, r.years.size]),
  `USAspending reports ${D.naics.length} of the ${codes.length * fys.length} possible industry and year combinations.
  A missing entry does not establish zero activity.`);
tableTools("#natable", "Industry or code", "industry", D);

table("rc", "All contract recipients",
  "Prime contracts with activity in fiscal 2019 through partial 2026. Amounts cover whole contract lives, in original dollars.",
  ["Recipient", "Commitments", "Contracts", "Chief buyer", "Industry code", "Largest contract"],
  R.recipients.map(r => [esc(Cap(r.name)), usd(r.total), r.awards, esc(r.agency.replace(/^Department of /, "")), r.naics, usd(r.largest.amount)]),
  `Cabinet departments appear under their short names. We combined ${R.meta.name_variants_merged} spelling variants. The count includes ${R.meta.zero_awards} contracts with zero net commitments.`);
tableTools("#rctable", "Company, agency or code", "contract", R);

table("rg", "Contracts of $500,000 or more",
  "Whole contract commitments in original dollars. Years give the period of performance. The issuing office supplied the descriptions, some incomplete.",
  ["Recipient", "Commitments", "Buying office", "Industry code", "Years", "Description", "Record"],
  R.register.map(r => [esc(Cap(r.recipient)), usd(r.amount), esc(r.sub_agency), r.naics,
    `${r.start.slice(0,4)}–${r.end.slice(0,4)}`, esc(r.what),
    `<a href="https://www.usaspending.gov/award/${encodeURIComponent(r.usaspending_id)}">USAspending</a>`]));
tableTools("#rgtable", "Recipient, office or purchase", "contract", R);

table("leads", "Project leads and grants", "Sustainable Polymers Tech Hub grants as awarded",
  ["Lead", "Grant", "Project"], A.leads.map(l => [esc(l.name), short(l.amount), esc(l.funds)]));


D.meta.basis = R.meta.basis;
D.meta.sources = R.meta.source;
D.meta.caution += " " + A.meta.caution;
await PV.methodology({page:"federal-money", meta:D.meta, definitions:
  `We use the former PIC-12 counties of Northeast Ohio. They are ${FP.counties.join(", ")}.
  ${FP.differs.replace("the vault’s", "the older")}`});
})();
