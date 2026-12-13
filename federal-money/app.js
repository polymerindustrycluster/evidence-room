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
    {x:left+scale(awards), title:"Grants", amount:inMillions(awards), dashed:false}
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

table("rc", "Five largest contract recipients",
  "Prime contracts with activity in fiscal 2019 through partial 2026. Amounts cover whole contract lives, in original dollars.",
  ["Recipient", "Commitments", "Contracts", "Chief buyer", "Industry code", "Largest contract"],
  R.recipients.slice(0, 5).map(r => [esc(Cap(r.name)), usd(r.total), r.awards, esc(r.agency.replace(/^Department of /, "")), r.naics, usd(r.largest.amount)]),
  `All ${R.meta.recipient_count} recipients are in the download below.`);

table("leads", "Project leads and grants", "Sustainable Polymers Tech Hub grants as awarded",
  ["Lead", "Grant", "Project"], A.leads.map(l => [esc(l.name), short(l.amount), esc(l.funds)]));

/* EVERY NUMBER ONE TAP AWAY (owner, 13 December 2026). What the short page no longer prints, as
   CSV files built from the same data, each opening with "#" lines that state its basis. Dollar
   values are unrounded; shares are rounded once, here, to two decimals. */
{
  const q = s => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const offer = (id, file, notes, head, rows) => {
    const text = [...notes.map(n => q("# " + n)), head.map(q).join(","),
      ...rows.map(r => r.map(v => typeof v === "number" ? v : q(v)).join(","))].join("\n") + "\n";
    const a = document.getElementById(id);
    a.href = URL.createObjectURL(new Blob([text], {type: "text/csv"}));
    a.download = file;
  };
  const p1 = v => Number((v * 100).toFixed(2));
  const REG = `USAspending prime contracts (award types A–D), NAICS 325 and 326, reported place of performance in the twelve PIC-12 counties of Northeast Ohio, with activity in fiscal 2019 through partial 2026 (register retrieved 31 August 2026).`;
  const WHOLE = "Amounts are commitments over each contract’s whole life, in original dollars, including years outside fiscal 2019–2026. Never add them to the annual series.";
  offer("csv-recipients", "federal-money-recipients.csv",
    [REG, WHOLE,
     `${R.meta.recipient_count} recipients and ${R.meta.award_count} contracts; ${R.meta.name_variants_merged} spelling variants combined; ${R.meta.zero_awards} contracts with zero net commitments.`],
    ["recipient", "commitments (dollars)", "contracts", "chief buyer", "chief buyer’s share (%)",
     "industry code", "share in that industry code (%)", "largest contract (dollars)", "largest contract description"],
    R.recipients.map(r => [Cap(r.name), r.total, r.awards, r.agency, p1(r.agency_share), r.naics, p1(r.naics_share),
      r.largest.amount, r.largest.what]));
  offer("csv-contracts", "federal-money-contracts-500000-or-more.csv",
    [REG, WHOLE,
     `${R.meta.register.count} contracts reached $500,000; the ${R.meta.below_floor.count} smaller ones total ${usd(R.meta.below_floor.total)} and their median is ${usd(R.meta.below_floor.median)}. Years give the period of performance. The issuing office supplied the descriptions, some incomplete.`],
    ["recipient", "commitments (dollars)", "agency", "buying office", "industry code",
     "start year", "end year", "description", "USAspending record"],
    R.register.map(r => [Cap(r.recipient), r.amount, r.agency, r.sub_agency, r.naics,
      Number(r.start.slice(0, 4)), Number(r.end.slice(0, 4)), r.what,
      "https://www.usaspending.gov/award/" + encodeURIComponent(r.usaspending_id)]));
  const N = D.research_awards || [];
  const nsf = {"2532460": "NEO-SMART Engine", "2330145": "TARDISS, natural rubber from domestic crops (Ohio State University)"};
  offer("csv-grants", "federal-money-grants.csv",
    [`Sustainable Polymers Tech Hub: seven EDA implementation grants, federal dollars as awarded (${usd(A.award)} in all, ${usd(A.award_2025_dollars)} in 2025 dollars after adjusting the ${usd(A.fy2024_share)} under 2024 award IDs). Partner contributions of ${usd(A.match)} are excluded.`,
     "Two National Science Foundation awards are not among the seven and fall outside the contract totals; their rows give the foundation’s estimate and the amount obligated."],
    ["grant", "agency", "EDA dollars as awarded", "NSF estimated total (dollars)", "NSF dollars obligated", "project", "award ID", "end date"],
    [...A.leads.map(l => [l.name, "EDA", l.amount, "", "", l.funds, l.awardId, ""]),
     ...N.map(r => [nsf[r.id] || r.id, "NSF", "", r.estimated_total, r.obligated, nsf[r.id] || "", r.id, r.end_date])]);
  const yr = fy => real[fy], codeYear = (fy, code) => D.naics.filter(r => r.fy === fy && r.code === code).reduce((a, r) => a + r.real, 0);
  const without = codes => closed.reduce((a, fy) => a + D.naics.filter(r => r.fy === fy && !codes.includes(r.code)).reduce((b, r) => b + r.real, 0), 0) / closed.length;
  const tire = "326211", other = "326299";
  const C = D.contracts || {};
  const allPrime = (C.counties || []).reduce((a, r) => a + r.real, 0);
  const ANN = "annual series, 2025 dollars";
  const avg8 = totalReal / fys.length;
  const dod = R.agencies.find(a => a.agency === "Department of Defense");
  const top2 = codes.filter(c => [tire, other].includes(c.code)).reduce((a, c) => a + c.real, 0);
  offer("csv-figures", "federal-money-more-figures.csv",
    ["Figures from the longer version of this page. Annual series: USAspending prime contracts (A–D), NAICS 325 and 326, reported place of performance in PIC-12, net signed obligations by fiscal year, retrieved 8 September 2026, in 2025 dollars by CPI-U (2025 index from eleven months; October 2025 unpublished).",
     "Each row names its basis. Dollar values are unrounded; shares are percent to two decimals."],
    ["measure", "value", "basis"],
    [["seven Tech Hub grants, 2025 dollars", A.award_2025_dollars, "2024 awards adjusted by CPI-U"],
     ["seven Tech Hub grants, dollars as awarded", A.award, "face value"],
     ["average per finished fiscal year, 2025 dollars", avgClosed, "fiscal 2019–2025, " + ANN],
     ["grants in years of the average", Number((A.award_2025_dollars / avgClosed).toFixed(2)), "fiscal 2019–2025, 2025 dollars"],
     ["grants in years of the average at original prices", Number((A.award / (closed.reduce((a, fy) => a + nom[fy], 0) / closed.length)).toFixed(2)), "fiscal 2019–2025, original dollars"],
     ["average counting partial fiscal 2026 as a year, 2025 dollars", avg8, "fiscal 2019–2026, " + ANN],
     ["grants in years of the average counting partial fiscal 2026", Number((A.award_2025_dollars / avg8).toFixed(2)), "fiscal 2019–2026, 2025 dollars"],
     ["fiscal 2019 above the grants, 2025 dollars", yr(2019) - A.award_2025_dollars, ANN],
     ["fiscal 2019 under the pipe code 326122, 2025 dollars", codeYear(2019, "326122"), ANN],
     ["all fiscal years with partial 2026, 2025 dollars", totalReal, ANN],
     ["all fiscal years with partial 2026, original dollars", totalNom, "annual series, original dollars"],
     ["tires and all other rubber products, share of all fiscal years with partial 2026 (%)", p1(top2 / totalReal), ANN],
     ["average without all other rubber products, 2025 dollars", without([other]), "fiscal 2019–2025, " + ANN],
     ["grants in years of the average without all other rubber products", Number((A.award_2025_dollars / without([other])).toFixed(2)), "fiscal 2019–2025, 2025 dollars"],
     ["average without both rubber industries, 2025 dollars", without([other, tire]), "fiscal 2019–2025, " + ANN],
     ["grants in years of the average without both rubber industries", Number((A.award_2025_dollars / without([other, tire])).toFixed(2)), "fiscal 2019–2025, 2025 dollars"],
     ["tires, fiscal 2022, 2025 dollars", codeYear(2022, tire), ANN],
     ["tires, fiscal 2023, 2025 dollars", codeYear(2023, tire), ANN],
     ["tires, fall from fiscal 2022 to 2023, 2025 dollars", codeYear(2022, tire) - codeYear(2023, tire), ANN],
     ["all industries, fall from fiscal 2022 to 2023, 2025 dollars", yr(2022) - yr(2023), ANN],
     ["tires’ share of that fall (%)", p1((codeYear(2022, tire) - codeYear(2023, tire)) / (yr(2022) - yr(2023))), ANN],
     ["all industries, rise from fiscal 2024 to 2025, 2025 dollars", yr(2025) - yr(2024), ANN],
     ["tires, rise from fiscal 2024 to 2025, 2025 dollars", codeYear(2025, tire) - codeYear(2024, tire), ANN],
     ["all industries except tires, fiscal 2024, 2025 dollars", yr(2024) - codeYear(2024, tire), ANN],
     ["all industries except tires, fiscal 2025, 2025 dollars", yr(2025) - codeYear(2025, tire), ANN],
     ["all prime contracts in the twelve counties, all industries, 2025 dollars", allPrime, "fiscal 2019 through partial 2026, same award types and place filter"],
     ["all prime contracts for each one in these industries (ratio)", Math.round(allPrime / totalReal), "fiscal 2019 through partial 2026, 2025 dollars"],
     ["whole-contract register: total, dollars", R.meta.total, "original dollars, " + WHOLE],
     ["whole-contract register: contracts", R.meta.award_count, "count"],
     ["whole-contract register: recipients", R.meta.recipient_count, "count, after combining spelling variants"],
     ["whole-contract register: spelling variants combined", R.meta.name_variants_merged, "count"],
     ["whole-contract register: contracts with zero net commitments", R.meta.zero_awards, "count"],
     ["whole-contract register: floor for listing a contract, dollars", R.meta.register_floor, "original dollars"],
     ["whole-contract register: contracts at or above the floor", R.meta.register.count, "count"],
     ["whole-contract register: contracts below the floor", R.meta.below_floor.count, "count"],
     ["whole-contract register: Department of Defense share (%)", p1(dod.total / R.meta.total), "original dollars"],
     ["whole-contract register: RFD Beaufort and Goodyear share (%)", p1((R.recipients[0].total + R.recipients[1].total) / R.meta.total), "original dollars"],
     ...R.codes.slice(0, 2).map(c => [`whole-contract register: ${c.name.toLowerCase()}, dollars`, c.total, "original dollars"]),
     ...R.codes.slice(0, 2).map(c => [`whole-contract register: largest recipient’s share of ${c.name.toLowerCase()} (%)`, p1(c.top.share), "original dollars"]),
     ["whole-contract register: contracts below the floor, median dollars", R.meta.below_floor.median, "original dollars"],
     ["CPI-U 2025 index", D.cpi["2025"], "BLS CUUR0000SA0, mean of eleven published months"]]);
}


D.meta.basis = R.meta.basis;
D.meta.sources = R.meta.source;
D.meta.caution += " " + A.meta.caution;
await PV.methodology({page:"federal-money", meta:D.meta, definitions:
  `We use the former PIC-12 counties of Northeast Ohio. They are ${FP.counties.join(", ")}.
  ${FP.differs.replace("the vault’s", "the older")}`});
})();
