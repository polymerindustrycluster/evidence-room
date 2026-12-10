/* Federal obligations, rebuilt around the comparison the page exists to make.
 *
 * ONE DOLLAR BASIS PER CHART, and on this page it is the same basis everywhere: 2025
 * dollars, the `real` column, computed upstream from BLS CPI-U annual averages. The
 * previous version charted nominal bars under a real hero, so the hero said $98.2M and
 * the bar under it said $87.6M with nothing reconciling them. Nominal survives in the
 * tables and the source lines, which is where a reader goes to tie back to USAspending.
 *
 * TWO SCOPES live in federal.json — polymer-NAICS rows and all-industry county rows —
 * and they are an order of magnitude apart. They are never summed and never share a
 * chart; the county figure appears once, as stated context.
 *
 * THE AWARD comes from techhub.json, cross-referenced by derive_techhub.py out of the
 * funding map's own shipped file. It is a competitive implementation grant and the bars
 * are procurement obligations: different instruments, one unit of account.
 *
 * Annotations are drawn AFTER the bars, always. The old average-line label was drawn
 * first and the FY2019 bar painted over it, leaving "ge $31.1M" on the page.
 */
(async () => {
"use strict";
const {el, txt, ticks, frame, hoverable, tableView, SEQ, INK, N} = PV;
const D = await PV.data("federal.json");
const A = await PV.data("techhub.json");
/* The award-level view of the same ledger. ONE WARNING GOVERNS EVERYTHING BUILT FROM IT:
   R amounts are award-lifetime obligations (an award the window touches carries every
   dollar of its life, outside years included), so they are never summed with D's
   per-fiscal-year rows and never share a chart with them. The fed-award-basis-never-
   summed claim fails if either surface stops saying so. */
const R = await PV.data("awards.json");
/* READER WORDS, NOT REGISTER WORDS. The footprint note used to say the counties this page
   drops are ones "the vault's NEO-14 includes" — a sentence about an internal registry,
   addressed to nobody who reads the page. Rewritten in data/federal.json so the generated
   methodology box and the banner both get the reader's version; which internal list holds
   the wider footprint is a README fact. */
const FP = PV.footprint(D.meta);
const MOBILE = matchMedia("(max-width: 760px)");

/* The counter-accent, darkened. The award rule is the comparison this page exists to make,
   and at CAT[1] weight it converted to a gray a shade off the gridlines: in print or for a
   reader who cannot see the hue, the page's central comparator became chrome. Three pixels
   of a darker tint puts it a full luminance step below the grid (93 vs 224 on the standard
   conversion) so the rule survives without its colour. */
const AWARD = "#C85F0C";

const usd = v => "$" + Math.round(v).toLocaleString("en-US");
/* ROUND AT THE UNIT, NOT AFTER DIVIDING. `(2650000 / 1e6).toFixed(1)` printed "$2.6M":
   2.65 has no exact binary form and lands a hair below the midpoint, so toFixed rounds
   down and the smallest of the seven Tech Hub awards was published a hundred thousand
   dollars light. Rounding the integer to the tenth-of-a-million first is exact, and it is
   the same defect class as an axis whose tick labels round-lie. */
const short = v => v < 0 ? "−" + short(-v) : v >= 1e9 ? "$" + (Math.round(v / 1e8) / 10).toFixed(1) + "B"
                 : v >= 1e6 ? (v % 1e6 ? "$" + (Math.round(v / 1e5) / 10).toFixed(1) + "M"
                                       : "$" + (v / 1e6).toFixed(0) + "M")
                 : v >= 1e3 ? "$" + Math.round(v / 1e3) + "k" : usd(v);
/* A paper plate behind a label that has to cross a reference line (cost-scissors
   pattern). Marked data-pv-plated so collide.mjs reads the covering as deliberate. */
const plate = (parent, s, x, y, fs = 7.4) => el("rect", {x: x - s.length * fs / 2 - 4,
  y: y - 13, width: s.length * fs + 8, height: 17, fill: "var(--paper)", opacity: .95,
  rx: 2}, parent);
/* The measured variant, for left-anchored labels whose width is not guessable from a
   character count. getComputedTextLength() returns 0 on a detached node, so this runs
   after the text is in the document and moves the plate BEHIND it. */
const plateBehind = (svg, node, pad = 5) => {
  const b = node.getBBox();
  const r = el("rect", {x: b.x - pad, y: b.y - 2, width: b.width + pad * 2,
    height: b.height + 4, fill: "var(--paper)", opacity: .95, rx: 2});
  svg.insertBefore(r, node);
  node.setAttribute("data-pv-plated", "");
  return r;
};

/* ------------------------------------------------------------------ derived facts */
const fys = [...new Set(D.naics.map(r => r.fy))].sort((a, b) => a - b);
/* The open federal year at the time of the pull. Stated here rather than inferred from
   a low bar, because a low bar is also what a quiet year looks like. Guarded by the
   fed-partial-year claim, which fails if the file ever stops ending in this year. */
const PARTIAL = 2026;
/* The day the file was retrieved, in words. The open year is described as it stood then,
   never in the present tense: fiscal 2026 ended on 30 September 2026, and a page that said
   it "is still running" went false that day while every number on it stayed right. */
const RETRIEVED = (iso => `${+iso.slice(8, 10)} ${["January", "February", "March", "April",
  "May", "June", "July", "August", "September", "October", "November", "December"][+iso.slice(5, 7) - 1]} ` +
  iso.slice(0, 4))(D.meta.fetched);
const sumBy = (key, pred) => D.naics.filter(pred).reduce((s, r) => s + r[key], 0);
const real = {}, nom = {};
fys.forEach(fy => { real[fy] = sumBy("real", r => r.fy === fy);
                    nom[fy] = sumBy("amount", r => r.fy === fy); });
const totalReal = fys.reduce((s, fy) => s + real[fy], 0);
const totalNom = fys.reduce((s, fy) => s + nom[fy], 0);
const avgReal = totalReal / fys.length;
const closed = fys.filter(fy => fy !== PARTIAL);
const avgClosed = closed.reduce((s, fy) => s + real[fy], 0) / closed.length;
const avgNomClosed = closed.reduce((s, fy) => s + nom[fy], 0) / closed.length;

const award = A.award;
const years = award / avgReal;                 // the secondary basis, partial year in
const yearsClosed = award / avgClosed;         // the basis the page is built on
const clears = fys.filter(fy => real[fy] >= award);
const gap = Math.min(...fys.filter(fy => real[fy] < award).map(fy => award - real[fy]));
const nearFy = fys.find(fy => real[fy] < award && award - real[fy] === gap);
/* THE SUBTRACTION A READER ACTUALLY DOES. The chart labels its bars to the tenth of a
   million, so the eye reads $51.0M against $50.8M and gets $200k while the true distance
   is $245k. Both distances are exact here and printed on the bar they belong to; the
   rounding step that separates them is stated once, in the figure's how-to-read line. */
const over = real[clears[0]] - award;           // how far the one clearing year clears by

const byCode = {};
D.naics.forEach(r => {
  const c = byCode[r.code] = byCode[r.code] ||
    {code: r.code, name: r.name, amount: 0, real: 0, years: new Set()};
  c.amount += r.amount; c.real += r.real; c.years.add(r.fy);
});
const codes = Object.values(byCode).sort((a, b) => b.real - a.real);
const top = codes[0], second = codes[1];
const topTwoShare = (top.real + second.real) / totalReal;
/* THE BAR LABELS NEED NOT ADD UP TO THE CARD ABOVE THEM. Code figures rounded to the
   tenth of a million can sum to a tenth or more either side of the eight-year total, and
   two codes can print the same figure while drawing different lengths. Both are the same
   rounding. Neither is typed here: codeDimes and tie are computed from the data on every
   load (on the 2026-09-08 pull the codes sum to the $313.6M total exactly, and several
   pairs tie), and the note under the code table states whatever they find. */
const dimes = v => Math.round(v / 1e5);          // integer tenths-of-a-million, no FP drift
const codeDimes = codes.reduce((s, c) => s + dimes(c.real), 0);
const tie = codes.find((c, i) => i && dimes(c.real) === dimes(codes[i - 1].real));
/* Hand-shortened bar labels. Census names run to seventy characters and a .slice() would
   truncate mid-word; the table below the chart carries the full names. */
const SHORT = {
  "326299": "Rubber products, all other", "326211": "Tire manufacturing",
  "325510": "Paint and coatings", "326122": "Plastics pipe and fittings",
  "325998": "Chemical products, all other", "325120": "Industrial gases",
  "326220": "Hoses and belting", "325413": "In-vitro diagnostics",
  "325110": "Petrochemicals",
  "325130": "Synthetic dyes and pigments",
  "325180": "Other inorganic chemicals",
  "325194": "Cyclic and wood chemicals",
  "325199": "Other organic chemicals",
  "325211": "Plastics materials and resins",
  "325212": "Synthetic rubber",
  "325220": "Synthetic fibers",
  "325320": "Agricultural chemicals",
  "325411": "Medicinal and botanical goods",
  "325412": "Pharmaceutical preparations",
  "325414": "Biological products",
  "325520": "Adhesives",
  "325611": "Soap and detergents",
  "325612": "Polish and sanitation goods",
  "325910": "Printing ink",
  "325920": "Explosives",
  "325991": "Resin compounding",
  "325992": "Photographic goods and toner",
  "326111": "Plastic bags and pouches",
  "326112": "Plastics packaging film",
  "326113": "Other plastics film and sheet",
  "326121": "Plastics profile shapes",
  "326130": "Laminated plastics shapes",
  "326140": "Polystyrene foam products",
  "326160": "Plastics bottles",
  "326191": "Plastics plumbing fixtures",
  "326199": "Other plastics products",
  "326291": "Mechanical rubber goods"
};
const label = c => SHORT[c.code] || c.name;
/* The lowest year remains visible; exhaustive pages show tire obligations in it. */
const trough = closed.reduce((a, b) => real[b] < real[a] ? b : a);
const troughTires = sumBy("real", r => r.fy === trough && r.code === "326211");

/* ---- the award register's own derived facts, all on the award-lifetime basis ---- */
const awTotal = R.meta.total;
const recips = R.recipients;                    // every company, sorted by total
const topR = recips.slice(0, 10);
const dod = R.agencies.find(a => a.agency === "Department of Defense");
const dodShare = dod.total / awTotal;
const twoShare = (recips[0].total + recips[1].total) / awTotal;
const code299 = R.codes.find(c => c.naics === "326299");
const code211 = R.codes.find(c => c.naics === "326211");
/* Hand-shortened chart labels, the SHORT-map pattern: the ledger's own spellings are
   seventy-character all-caps legal names and belong in the table, not on a bar. */
const RSHORT = {
  "RFD BEAUFORT INC.": "RFD Beaufort",
  "GOODYEAR TIRE & RUBBER COMPANY, THE": "Goodyear Tire & Rubber",
  "HDT EXPEDITIONARY SYSTEMS INC": "HDT Expeditionary Systems",
  "THE SHERWIN-WILLIAMS COMPANY": "Sherwin-Williams",
  "STRATEGIC TECHNOLOGY ENTERPRISES, INC.": "Strategic Tech Enterprises",
  "AIRGAS USA, LLC": "Airgas",
  "MQM SOLUTIONS INC": "MQM Solutions",
  "US LABEL & RIBBON GROUP, INC": "US Label & Ribbon",
  "CONTITECH USA, INC": "ContiTech",
  "DURAMAX MARINE, LLC": "Duramax Marine",
};
const rlabel = r => RSHORT[r.name] || Cap(r.name);
/* Title-case for ledger names in table cells (atlas's Cap), with two fixes that page
   earned the hard way: capitalise only after a real word gap, never after an apostrophe
   (atlas's \b version printed "Duke'S Aerospace"), and emit the typographic apostrophe,
   because a ledger name lands in a prose cell and the style gate reads it as prose.
   Initialisms the fold-down would mangle are restored by hand. */
const Cap = s => (s || "").toLowerCase()
  .replace(/(^|[\s\-./(&])([a-z])/g, (m0, p, c) => p + c.toUpperCase())
  .replace(/'/g, "’")
  .replace(/\b(Llc|Rfd|Hdt|Mqm|Usa|Iii|Idiq|Jwod)\b/g, m => m.toUpperCase());
const esc = s => (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;");

/* The all-industry county total is stated in Band 2's prose rather than injected here.
   It is a caveat that changes how the polymer bars should be read, so it has to survive
   with scripts off; the fed-county-scope claim holds the printed figure to ±$50M. */

/* ------------------------------------------------------------------- hero stat row */
/* THE PAIR HAS TO TRANSLATE ITSELF INSIDE THE ROW. The detail lines used to read "2025
   dollars" and "as awarded", a real-versus-nominal pair the page never translated, so a
   reader met two numbers for the eight-year total, one in 2025 dollars and one as
   awarded, with nothing saying which was the bigger or why. "In the dollars of the day" sits one card away from
   "in 2025 dollars" and does the work of the contrast on the first screen; Band 1's
   definition line carries the full reading. The detail line wraps past about thirty
   characters, so the translation goes on the longer-lived card, not the first one.
   "Closed years" was register-speak for years that have finished. */
/* A MAGNITUDE WITHOUT A ROLE IS A NUMBER A READER CANNOT PLACE. The first card used to
   read "a year, on average", which says what the arithmetic is and not what the figure is
   for: it is the yardstick, the money already arriving that the award gets measured
   against, and a reader who does not know that cannot tell whether a bigger one would be
   good news.
   THE ROW USED TO PRINT THE BASIS THE PAGE REJECTS. Until 2026-08-31 the display type
   read $34.9M and 1.5, the eight-year mean and its ratio, while the H1, the standfirst,
   the figure title and the closer all printed $36.6M and 1.4 and the closer said in as
   many words that an annual rate should not carry a year that has not finished. The
   first screen argued against the rest of the page in the largest numerals on it. The
   cards now lead with the closed-year basis and carry the eight-year one underneath, so
   both bases are still on the first screen and the one the page uses is the one it
   shows. Detail lines wrap past about thirty characters; both of these sit under. */
PV.figures([
  ["key", short(avgClosed), "a year the region already gets",
   `${closed.length} finished years, 2025 dollars`, {scope: "fed-closed-average"}]
]);
/* The three cut tiles: the award and its years are in the standfirst; the eight-year total moves to the fold under the chart. */
document.getElementById("totalmore").textContent =
  `Eight-year total: ${short(totalReal)}, or ${short(totalNom)} in the dollars of the day. With fiscal ${PARTIAL} in, the award is ${years.toFixed(1)} years of the flow.`;

/* ==================================================== 1. the year bars vs the award */
function drawYears() { MOBILE.matches ? yearsMobile() : yearsDesktop(); }

/* One hatch for the partial year, defined once per render. */
function hatch(svg, id) {
  const defs = el("defs", {}, svg);
  const p = el("pattern", {id, width: 7, height: 7, patternUnits: "userSpaceOnUse",
    patternTransform: "rotate(45)"}, defs);
  el("rect", {width: 7, height: 7, fill: "#E4E0D8"}, p);
  el("line", {x1: 0, y1: 0, x2: 0, y2: 7, stroke: "#188295", "stroke-width": 3.4}, p);
}

function yearsDesktop() {
  const m = {t: 86, r: 26, b: 66, l: 64}, W = 1100, H = 440;
  const {svg, w, h} = PV.chart("fy", {W, H, m});
  hatch(svg, "fmhatch");
  const maxV = Math.max(award, ...fys.map(fy => real[fy])) * 1.19;
  const bw = w / fys.length;
  const xs = i => m.l + i * bw;
  const ys = v => m.t + h - (v / maxV) * h;
  frame(svg, {x: m.l, y: m.t, w, h, xs: i => xs(i) + bw / 2, ys,
    xt: fys.map((_, i) => i), xfmt: i => "FY" + fys[i], yt: ticks(0, maxV, 5),
    /* The axis said "polymer NAICS", a classification acronym the page never expands.
       The scale is money adjusted for inflation, and that is what it now says. */
    yfmt: short, ylab: "Federal money committed, in 2025 dollars"});

  fys.forEach((fy, i) => {
    const v = real[fy], x = xs(i) + 7, bwi = bw - 14, part = fy === PARTIAL;
    el("rect", {x, y: ys(v), width: bwi, height: m.t + h - ys(v),
      fill: part ? "url(#fmhatch)" : "#188295", rx: 4}, svg);
    el("rect", {x, y: m.t + h - 5, width: bwi, height: 5,
      fill: part ? "#BDB7AC" : "#188295"}, svg);
  });

  /* ---- reference lines, then labels, then annotations: everything that carries text
     is drawn after every filled mark, which is the fix for the occluded average label
     this page shipped with ---- */
  el("line", {x1: m.l, y1: ys(award), x2: m.l + w, y2: ys(award), stroke: AWARD,
    "stroke-width": 3}, svg);
  /* THE DRAWN REFERENCE IS THE BASIS THE PAGE ARGUES FROM. This rule used to sit at the
     eight-year mean, unfinished FY2026 included, while the H1, the hero card and the
     closer all used the finished-year mean: the one line a reader measures bars against
     was the basis the closer rejects. The eight-year figure survives as the named
     secondary basis in the figure note and the table, not as ink. */
  el("line", {x1: m.l, y1: ys(avgClosed), x2: m.l + w, y2: ys(avgClosed), stroke: INK,
    "stroke-width": 1.5, "stroke-dasharray": "5 4"}, svg);

  const REFS = [ys(avgClosed), ys(award)];
  fys.forEach((fy, i) => {
    /* LIFT, DON'T PLATE. A plate the width of "$31.8M" left the dashes butting against
       both sides of the digits at the text's own mid-height, so the label read as struck
       through even though nothing overlapped it. A label whose baseline lands within a
       line-width of a reference rule is raised clear above the rule instead, never
       lowered: the FY2019 label already sits above the award line and must stay there. */
    /* THE CROSSING IS DECIDED BY A DIFFERENCE THE CHART CANNOT DRAW. FY2019 clears the
       award rule by $647k, about two pixels on a $60M scale, and FY2021 misses by half
       that. A reader who cannot see it has to take the claim on the caption's word, so
       the two bars nearest the rule carry their exact distance from it in their own
       label — the number goes where the eye already is. */
    const cx = xs(i) + bw / 2;
    const s = short(real[fy]) + (fy === clears[0] ? ` · ${short(over)} over`
      : fy === nearFy ? ` · ${short(gap)} under` : "");
    let ly = ys(real[fy]) - 9;
    const near = REFS.find(r => Math.abs(ly - r) < 16);
    if (near !== undefined) ly = Math.min(ly, near - 13);
    txt(svg, s, {x: cx, y: ly, "text-anchor": "middle", class: "pv-lab"});
  });

  /* A DERIVED NUMBER HAS TO FOLLOW FROM THE NUMBERS PRINTED BESIDE IT. This line read
     "came within $245k of it" above two labels, $51.0M and $50.8M, whose difference is
     $200k — so a reader who checked the page against itself found a contradiction and had
     no way to tell which figure to keep. Both gaps are now exact and sit on the two bars
     as well; the rounding step that hides them is stated once, in the figure's how-to-read
     line, rather than twice here and again on the phone layout. */
  txt(svg, `FY${clears[0]} beat the whole award on its own, by ${short(over)}.`,
    {x: m.l + 4, y: 24, class: "pv-lab"});
  txt(svg, `FY${clears[1]} also exceeded it. FY${nearFy} fell ${short(gap)} short.`,
    {x: m.l + 4, y: 42, class: "pv-labq"});
  /* A REFERENCE LINE IS LABELLED BY WHAT CROSSING IT MEANS. This label used to read
     "award $51.0M = about 1.5 routine years", which is the arithmetic: it left the reader
     to work out that a bar reaching the rule is one ordinary year worth more than the
     entire award, and most will not. The ratio still leads the page, in the hero card and
     the figure title above the chart; the line itself now carries the reading. */
  txt(svg, `EDA Tech Hub award ${short(award)}. A bar above it is a bigger single year.`,
    {x: m.l + w, y: ys(award) - 9, "text-anchor": "end", class: "pv-lab", fill: AWARD});
  /* Anchored over the two shortest bars, clear of every bar top. Anchoring it at the
     right edge put it inside the FY2025 bar, which is the occlusion this rebuild fixes. */
  txt(svg, `finished-year average ${short(avgClosed)} a year`,
    {x: xs(fys.indexOf(trough)) + 10, y: ys(avgClosed) - 9, class: "pv-labq", fill: INK});

  /* "partial year" is the register word for a bar that is a running total. The reader
     needs to know the year was not over when the file was pulled, which is what the
     hatching means. "still running" was the label until fiscal 2026 ended. */
  txt(svg, "partial year", {x: xs(fys.indexOf(PARTIAL)) + bw / 2,
    y: ys(real[PARTIAL]) - 26, "text-anchor": "middle", class: "pv-labq"});

  /* Hover targets last: transparent, so they cover the annotations without hiding them. */
  fys.forEach((fy, i) => {
    const inFy = D.naics.filter(r => r.fy === fy).sort((a, b) => b.real - a.real);
    hoverable(el("rect", {x: xs(i) + 7, y: m.t, width: bw - 14, height: h,
      fill: "transparent"}, svg),
      `<b>FY${fy}</b>${fy === PARTIAL ? " (partial year)" : ""}<br>
       <span class="v">${usd(real[fy])}</span> in 2025 dollars<br>
       ${usd(nom[fy])} as awarded<br>` +
      inFy.slice(0, 3).map(r => `${label({code: r.code, name: r.name})}:
        <span class="v">${short(r.real)}</span>`).join("<br>"),
      `FY${fy}: ${usd(real[fy])} in 2025 dollars`);
  });
}

function yearsMobile() {
  /* Top margin carries one more line than it used to: the two gaps to the award rule are
     the page's most-checked subtraction and a phone reader does it too. */
  const m = {t: 92, r: 10, b: 30, l: 10}, W = 375, rowH = 38;
  const H = m.t + fys.length * rowH + m.b;
  const {svg, w} = PV.chart("fy", {W, H, m});
  hatch(svg, "fmhatch");
  const maxV = Math.max(award, ...fys.map(fy => real[fy])) * 1.06;
  const xs = v => m.l + (v / maxV) * w;

  fys.forEach((fy, i) => {
    const y = m.t + i * rowH, v = real[fy], part = fy === PARTIAL;
    el("rect", {x: m.l, y: y + 18, width: Math.max(3, xs(v) - m.l), height: 14,
      fill: part ? "url(#fmhatch)" : "#188295", rx: 3}, svg);
  });

  /* Reference lines after the bars, so the bars cannot paint over them. */
  el("line", {x1: xs(award), y1: m.t - 4, x2: xs(award), y2: H - m.b, stroke: AWARD,
    "stroke-width": 3}, svg);
  el("line", {x1: xs(avgClosed), y1: m.t - 4, x2: xs(avgClosed), y2: H - m.b,
    stroke: INK, "stroke-width": 1.5, "stroke-dasharray": "5 4"}, svg);

  /* ROW LABELS LAST, and knocked out of the rules they cross. Drawn before the reference
     lines, the dashed average struck straight through the word "obligations" in the
     FY2023 row and through the FY2026 tag: a label the reader has to reconstruct. Only
     the two tagged rows are long enough to reach a rule, so only they are plated, and the
     rules stay continuous everywhere else. */
  fys.forEach((fy, i) => {
    const y = m.t + i * rowH, v = real[fy];
    const tag = fy === PARTIAL ? " · partial year"
      : fy === trough ? " · lowest full year" : "";
    const t = txt(svg, `FY${fy} · ${short(v)}${tag}`, {x: m.l, y: y + 12,
      class: "pv-labq"});
    const right = m.l + t.getComputedTextLength();
    if (right > xs(avgClosed) - 3) plateBehind(svg, t);
    hoverable(el("rect", {x: 0, y, width: W, height: rowH, fill: "transparent"}, svg),
      `<b>FY${fy}</b><br><span class="v">${usd(v)}</span> in 2025 dollars<br>
       ${usd(nom[fy])} as awarded`,
      `FY${fy}: ${usd(v)} in 2025 dollars`);
  });

  /* Same reading as the desktop chart: the orange rule is labelled by what passing it
     means, not by its value alone. */
  txt(svg, `FY${clears.join(" and FY")} beat the award.`,
    {x: m.l, y: 18, class: "pv-labq"});
  txt(svg, `FY${clears[0]}: ${short(over)} over. FY${nearFy}: ${short(gap)} under.`,
    {x: m.l, y: 36, class: "pv-labq"});
  txt(svg, `award ${short(award)}`, {x: xs(award), y: 58, "text-anchor": "end",
    class: "pv-labq", fill: AWARD});
  txt(svg, `finished-year average ${short(avgClosed)}`, {x: xs(avgClosed), y: 78,
    "text-anchor": "end", class: "pv-labq", fill: INK});
}

/* ============================================================ 2. by industry code */
function drawCodes() { MOBILE.matches ? codesMobile() : codesDesktop(); }

function codesDesktop() {
  const m = {t: 44, r: 250, b: 60, l: 236}, rowH = 34;
  const {svg, W, w, h} = PV.chart("na", {W: 1100, rows: codes.length, rowH, m});
  /* AN AXIS THAT STOPS BEFORE THE DATA DOES. Scaled to the top bar exactly, the ticks
     landed on $0/$25M/$50M/$75M and the $98.2M bar ran past the last labelled one, so the
     longest bar on the page had nothing to measure it against. Rounding the domain up to
     the next $25M puts a tick at the end of the longest bar. */
  const maxV = Math.ceil(top.real / 25e6) * 25e6;
  const xs = v => m.l + (v / maxV) * w;
  frame(svg, {x: m.l, y: m.t, w, h, xs, ys: () => 0, xt: ticks(0, maxV, 4), yt: [],
    xfmt: short,
    xlab: `Federal money committed, FY${fys[0]}–FY${fys.at(-1)} added up, 2025 dollars`});
  codes.forEach((r, i) => {
    const y = m.t + i * rowH + 7, bh = 20;
    /* One hue, two tints: the darker pair is the group the annotation names. Bar length
       already carries the amount, so a full value ramp would double-encode it. */
    el("rect", {x: m.l, y, width: Math.max(0, xs(r.real) - m.l), height: bh,
      fill: i < 2 ? INK : "#BDB7AC", rx: 4}, svg);
    txt(svg, label(r), {x: m.l - 12, y: y + bh - 5, "text-anchor": "end",
      class: "pv-labq"});
    /* The two long bars carry their value inside, in paper, so the right rail stays
       clear for the annotation. */
    const inside = xs(r.real) - m.l > w * 0.72;
    txt(svg, short(r.real), inside
      ? {x: xs(r.real) - 10, y: y + bh - 5, "text-anchor": "end", class: "pv-lab",
         fill: "var(--paper)"}
      : {x: xs(r.real) + 10, y: y + bh - 5, class: "pv-lab"});
    hoverable(el("rect", {x: 0, y: y - 7, width: W, height: rowH, fill: "transparent"},
      svg), `<b>${r.code} &middot; ${r.name}</b><br><span class="v">${usd(r.real)}</span>
      in 2025 dollars<br>${usd(r.amount)} as awarded<br>across
      <span class="v">${r.years.size}</span> of ${fys.length} fiscal years`,
      `${r.name}: ${usd(r.real)} in 2025 dollars`);
  });
  /* Right rail: the group the two top bars make, named. Drawn after the bars. */
  const rail = m.l + w + 16;
  el("path", {d: `M${rail - 6},${m.t + 5} h6 V${m.t + 2 * rowH - 5} h-6`, fill: "none",
    stroke: INK, "stroke-width": 1.8}, svg);
  /* A SHARE GETS ITS PLAIN EQUIVALENT ONCE. "65%" is legible on its own; "about two
     dollars in every three" is the sentence a reader repeats. "Residual bucket" was the
     census word for a class defined by what does not fit anywhere else. */
  [`Two rubber-product codes`, `hold ${Math.round(topTwoShare * 100)}% of eight years`,
   `of money. The larger`, `is a leftovers class.`]
    .forEach((s, i) => txt(svg, s, {x: rail + 8, y: m.t + 18 + i * 17,
      class: i ? "pv-labq" : "pv-lab", fill: i ? null : INK}));
}

function codesMobile() {
  const m = {t: 46, r: 10, b: 30, l: 10}, W = 375, rowH = 44;
  const H = m.t + codes.length * rowH + m.b;
  const {svg, w} = PV.chart("na", {W, H, m});
  const maxV = top.real;
  const xs = v => m.l + (v / maxV) * w;
  txt(svg, `Two rubber codes hold ${Math.round(topTwoShare * 100)}% of the total`,
    {x: m.l, y: 20, class: "pv-lab", fill: INK});
  txt(svg, `FY${fys[0]}–FY${fys.at(-1)} added up, 2025 dollars`,
    {x: m.l, y: 38, class: "pv-labq"});
  codes.forEach((r, i) => {
    const y = m.t + i * rowH;
    txt(svg, `${label(r)} · ${short(r.real)}`, {x: m.l, y: y + 13, class: "pv-labq"});
    el("rect", {x: m.l, y: y + 19, width: Math.max(0, xs(r.real) - m.l), height: 14,
      fill: i < 2 ? INK : "#BDB7AC", rx: 3}, svg);
    hoverable(el("rect", {x: 0, y, width: W, height: rowH, fill: "transparent"}, svg),
      `<b>${r.code} &middot; ${r.name}</b><br><span class="v">${usd(r.real)}</span>
       in 2025 dollars<br>${usd(r.amount)} as awarded`,
      `${r.name}: ${usd(r.real)} in 2025 dollars`);
  });
}

/* ========================================== 2b. the award register, by company */
function drawRecips() { MOBILE.matches ? recipsMobile() : recipsDesktop(); }

function recipsDesktop() {
  const m = {t: 44, r: 260, b: 60, l: 240}, rowH = 34;
  const {svg, W, w, h} = PV.chart("rc", {W: 1100, rows: topR.length, rowH, m});
  /* Same axis law as the industry chart: round the domain up to the next $25M so the
     longest bar has a tick to measure against. */
  const maxV = Math.ceil(topR[0].total / 25e6) * 25e6;
  const xs = v => m.l + (v / maxV) * w;
  frame(svg, {x: m.l, y: m.t, w, h, xs, ys: () => 0, xt: ticks(0, maxV, 5), yt: [],
    xfmt: short,
    xlab: "Each company’s contract total, whole award lives, dollars of the day"});
  topR.forEach((r, i) => {
    const y = m.t + i * rowH + 7, bh = 20;
    /* The two dark bars are the holders of the two rubber codes the industry chart
       darkens: same encoding, one page. Bar length already carries the amount. */
    el("rect", {x: m.l, y, width: Math.max(3, xs(r.total) - m.l), height: bh,
      fill: i < 2 ? INK : "#BDB7AC", rx: 4}, svg);
    txt(svg, rlabel(r), {x: m.l - 12, y: y + bh - 5, "text-anchor": "end",
      class: "pv-labq"});
    const inside = xs(r.total) - m.l > w * 0.72;
    txt(svg, short(r.total), inside
      ? {x: xs(r.total) - 10, y: y + bh - 5, "text-anchor": "end", class: "pv-lab",
         fill: "var(--paper)"}
      : {x: xs(r.total) + 10, y: y + bh - 5, class: "pv-lab"});
    hoverable(el("rect", {x: 0, y: y - 7, width: W, height: rowH, fill: "transparent"},
      svg), `<b>${esc(Cap(r.name))}</b><br><span class="v">${usd(r.total)}</span>
      across ${r.awards} award${r.awards === 1 ? "" : "s"}<br>
      chief buyer ${esc(r.agency)}<br>files mostly under ${r.naics},
      ${esc(r.naics_name.toLowerCase())}`,
      `${Cap(r.name)}: ${usd(r.total)} across ${r.awards} awards`);
  });
  /* Right rail: the two dark bars, decoded where the eye meets them. Drawn last. */
  const rail = m.l + w + 16;
  el("path", {d: `M${rail - 6},${m.t + 5} h6 V${m.t + 2 * rowH - 5} h-6`, fill: "none",
    stroke: INK, "stroke-width": 1.8}, svg);
  [`The two dark bars hold the`, `two rubber codes above:`,
   `${Math.round(code299.top.share * 100)}% of the leftovers-class`,
   `dollars are RFD Beaufort’s`, `life rafts and escape suits,`,
   `${Math.round(code211.top.share * 100)}% of the tire dollars`, `are Goodyear’s.`]
    .forEach((s, i) => txt(svg, s, {x: rail + 8, y: m.t + 18 + i * 17,
      class: i ? "pv-labq" : "pv-lab", fill: i ? null : INK}));
}

function recipsMobile() {
  const m = {t: 64, r: 10, b: 30, l: 10}, W = 375, rowH = 44;
  const H = m.t + topR.length * rowH + m.b;
  const {svg, w} = PV.chart("rc", {W, H, m});
  const maxV = topR[0].total;
  const xs = v => m.l + (v / maxV) * w;
  /* The figure title sits in HTML just above, so the header here carries what the
     desktop right rail carries instead: the key to the two dark bars. */
  txt(svg, `The dark bars are the two rubber codes above:`,
    {x: m.l, y: 18, class: "pv-lab", fill: INK});
  txt(svg, `${Math.round(code299.top.share * 100)}% of the leftovers code is RFD Beaufort,`,
    {x: m.l, y: 36, class: "pv-labq"});
  txt(svg, `${Math.round(code211.top.share * 100)}% of the tire code is Goodyear.`,
    {x: m.l, y: 54, class: "pv-labq"});
  topR.forEach((r, i) => {
    const y = m.t + i * rowH;
    txt(svg, `${rlabel(r)} · ${short(r.total)}`, {x: m.l, y: y + 13, class: "pv-labq"});
    el("rect", {x: m.l, y: y + 19, width: Math.max(3, xs(r.total) - m.l), height: 14,
      fill: i < 2 ? INK : "#BDB7AC", rx: 3}, svg);
    hoverable(el("rect", {x: 0, y, width: W, height: rowH, fill: "transparent"}, svg),
      `<b>${esc(Cap(r.name))}</b><br><span class="v">${usd(r.total)}</span>
       across ${r.awards} award${r.awards === 1 ? "" : "s"}`,
      `${Cap(r.name)}: ${usd(r.total)}`);
  });
}

/* ================================================= 3. the award, lead by lead */
{
  const wide = A.leads[0].amount;
  /* A LENGTH THAT DISAGREES WITH ITS OWN CAPTION. The rules were drawn at
     `amount / wide * 88 + 12`, a proportional length on top of a twelve-pixel floor, so
     the smallest award ($2.7M, a quarter of the largest) got a third of the longest rule.
     The figure now tells the reader a bar half as long is an award about half the size,
     which is only true of a rule with no floor under it. Same maximum width, no floor:
     the shortest is 24px, legible without lying. */
  /* Under 600px the name sits above its bar, whole; beside it a phone can only fit the first word. */
  const drawLeads = () => {
    const W = Math.max(300, Math.round(document.getElementById("leadsc").parentElement.clientWidth)),
      stack = W < 600, BH = stack ? 18 : 22, GAP = stack ? 10 : 12, LH = stack ? 19 : 0, lw = stack ? 0 : 300, pad = 72,
      RH = BH + LH + GAP, H = A.leads.length * RH + 8;
    const {svg} = PV.chart("leadsc", {W, H, m: {t: 4, r: 4, b: 4, l: 4}});
    A.leads.forEach((l, i) => {
      const y = 4 + i * RH + LH, bw = (W - lw - pad) * l.amount / wide;
      txt(svg, l.name, stack ? {x: 0, y: y - 5, class: "pv-lab"} : {x: lw - 8, y: y + BH - 6, "text-anchor": "end", class: "pv-lab"});
      el("rect", {x: lw, y, width: Math.max(bw, 2), height: BH, fill: SEQ[5]}, svg);
      txt(svg, short(l.amount), {x: lw + bw + 8, y: y + BH - 6, class: "pv-lab"});
    });
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  };
  drawLeads();
  addEventListener("resize", drawLeads);
  document.getElementById("leadstable").innerHTML = tableView("leads", "The seven named awards",
    ["Award", "What it funds", "Amount"], A.leads.map(l => [l.name, l.funds, short(l.amount)]));
  /* The source line a reader can act on. What stood here named a script, a file path and
     the repository they live in: reproduction detail addressed to a maintainer, printed
     under a chart for an audience that has no repository. It now sits in the README and
     the generated methodology box, where reproduction detail belongs. */
  /* "The seven amounts sum to $51.0M" sat directly under seven figures that add to
     $51.1M. Both are true — the unrounded amounts total the award line to the dollar,
     and each printed figure is rounded to the nearest $0.1M — but only one was said, so
     a reader who added the column found the page contradicting itself. The partner match
     moved into the Band 3 lede, where a fact a reader wants belongs, and out of here. */
  const leadDimes = A.leads.reduce((s, l) => s + Math.round(l.amount / 1e5), 0);
  document.getElementById("leadsrc").innerHTML =
    `<p class="src">PIC funding map, verified against the signed federal Notices of Award.</p>
`;
  document.getElementById("leadsmore").innerHTML = `<p>The seven
     amounts sum to exactly ${usd(A.leads.reduce((s, l) => s + l.amount, 0))}, which is the
     award line on the first chart. Each figure above is rounded to the nearest $0.1M, so
     the seven as printed add to $${(leadDimes / 10).toFixed(1)}M.</p>`;
}

/* ------------------------------------------------------ tables and source lines */
/* ONE DISCLOSURE PER FIGURE. Each chart used to carry its whole method visibly beneath
   it — 190 words under the first one, a twenty-six-line wall on a phone — so a third of
   the second act was disclaimer and the reader waded. The visible caption is now a source
   line plus one limitation sentence, the budget page-design sets; everything else moves
   into the table twin this figure already opens, which is depth rather than disclosure
   because nothing that changes how a number should be read was moved into it. */
/* What a table row sums, counted rather than typed: the note said one row was one code,
   and FY2019 alone sums 30 (PR #43 review, 2026-10-04). */
const codesPerYear = (c => [Math.min(...c), Math.max(...c)])(
  fys.map(fy => new Set(D.naics.filter(r => r.fy === fy).map(r => r.code)).size));
const withNotes = (html, notes) =>
  html.replace("</details>", `<p class="tnote">${notes}</p></details>`);

document.getElementById("fytable").innerHTML = withNotes(tableView("y",
  "Federal chemical, plastics and rubber manufacturing obligations by fiscal year",
  ["Fiscal year", "2025 dollars", "As awarded"],
  fys.map(fy => [fy === PARTIAL ? `FY${fy} (partial)` : "FY" + fy,
    usd(real[fy]), usd(nom[fy])])),
  `One row is one fiscal year: obligations summed across every six-digit code under NAICS
   325 and 326 that recorded any that year, ${codesPerYear[0]} to ${codesPerYear[1]} codes
   a year.
   The dashed line and the ratio the page prints use the ${closed.length} finished years:
   they average ${short(avgClosed)} a year, and the award is about
   ${yearsClosed.toFixed(1)} years of it. The secondary basis counts the unfinished
   FY${PARTIAL} too: ${short(avgReal)} a year, and ${years.toFixed(1)} years. Without the
   inflation adjustment, the same eight years come to <b>${short(totalNom)}</b> and the
   finished years average ${short(avgNomClosed)}; both columns are in the table. Award line:
   ${A.meta.source} ${A.meta.note} ${D.meta.scope}`);
document.getElementById("fysrc").innerHTML =
  `<p class="src">${D.meta.source}, in the twelve PIC-12 counties. FY${PARTIAL} was partial when
   retrieved on ${RETRIEVED}: drawn hatched, not comparable to the seven finished years.</p>
   <details class="pv-more"><summary>More</summary><p>Marked up to 2025 dollars with the
   federal consumer price index (BLS CPI-U; 2025 averages eleven months). Tire manufacturing in FY${trough} accounts for ${short(troughTires)} in 2025 dollars.</p></details>`;

document.getElementById("natable").innerHTML = withNotes(tableView("n",
  "Federal chemical, plastics and rubber manufacturing obligations by industry code",
  ["NAICS", "Industry", "2025 dollars", "As awarded", "Years with a row"],
  codes.map(r => [r.code, r.name, usd(r.real), usd(r.amount), r.years.size])),
  `${top.name} (${top.code}) leads the eight-year total while
   ${second.name.split("(")[0].trim()} (${second.code}) leads several single years, so a
   one-year ranking would not reproduce this order. Bar labels on the chart are shortened
   by hand; the census names above are the full ones. Rounded to $0.1M, the industry totals
   add to $${(codeDimes / 10).toFixed(1)}M against the ${short(totalReal)} eight-year total${tie
     ? `, and two codes both print ${short(tie.real)} while differing below the rounding`
     : ""}; the table has the exact figures.`);
document.getElementById("nasrc").innerHTML =
  `<p class="src">USAspending.gov prime-contract obligations by reported place of performance,
   FY${fys[0]}–FY${fys.at(-1)}, in 2025 dollars.</p>
   <details class="pv-more"><summary>More</summary><p>Of ${codes.length * fys.length}
   industry-year combinations, ${D.naics.length} have reported net amounts; missing
   combinations are not confirmed zeros. FY${PARTIAL} is partial. Rounded chart labels
   can differ from exact table values.</p></details>`;

/* The chart's twin holds every company, so the top-ten cut above drops no dollars a
   reader cannot recover: all 193 are here, sortable and filterable. */
document.getElementById("rctable").innerHTML = withNotes(tableView("rc",
  "Every company in the award-level view",
  ["Company", "Contract total", "Awards", "Chief buyer", "Industry code",
   "Largest award"],
  recips.map(r => [esc(Cap(r.name)), usd(r.total), r.awards, esc(r.agency), r.naics,
    usd(r.largest.amount)])),
  `Company names are the federal ledger&rsquo;s own spellings, title-cased, with
   punctuation variants merged (${R.meta.name_variants_merged} merges; Goodyear and
   Airgas each file under two). ${R.meta.zero_awards} of the ${N(R.meta.award_count)}
   awards carry zero dollars: an agreement in place with nothing committed against it yet.
   The leftovers-class total on this basis, ${short(code299.total)}, is not the
   ${short(top.real)} the industry chart draws for the same code: the chart counts only
   dollars recorded inside the eight years, restated in 2025 dollars, while an
   award&rsquo;s total carries its whole life in the dollars of the day. Two windows on
   one ledger, and this page never adds them.`);
PV.tableTools("#rctable", {placeholder: "company, agency, industry code…"});
document.getElementById("rcsrc").innerHTML =
  `<p class="src">USAspending.gov spending_by_award, prime contracts at place of performance.</p>
   <details class="pv-more"><summary>More</summary><p>In the
   twelve PIC-12 counties, chemical, plastics and rubber manufacturing codes, awards with
   obligation activity FY2019&ndash;FY${fys.at(-1)}, retrieved ${R.meta.fetched}.
   Grants are not in this view: the National Science Foundation (NSF) and EDA money the page names elsewhere moves
   through award types these filters exclude.</p></details>`;

document.getElementById("rgtable").innerHTML = withNotes(tableView("rg",
  "The award register: every contract of $500,000 or more",
  ["Recipient", "Award total", "Buying office", "Industry code", "Years",
   "What the record says it bought", "Federal record"],
  R.register.map(r => [esc(Cap(r.recipient)), usd(r.amount), esc(r.sub_agency), r.naics,
    `${(r.start || "").slice(0, 4)}–${(r.end || "").slice(0, 4)}`,
    /* Verbatim, capitals and all: the record's own entries are thick with initialisms
       (FMS, GSA, ECU, JSEW) that a case-fold would turn to noise. */
    esc(r.what),
    `<a href="https://www.usaspending.gov/award/${r.usaspending_id}" target="_blank"
        rel="noopener">open</a>`])),
  `Descriptions are the contracting record&rsquo;s own entries, verbatim, and some
   arrive truncated from the source system: RFD Beaufort&rsquo;s biggest orders read
   &ldquo;SUBMARINE ESCAPE IM&rdquo;, cut by the ledger itself. Years are the
   award&rsquo;s period of performance, which is how a contract signed in 2014 sits in
   an FY2019&ndash;FY2026 file: the window matches activity, and the total then counts
   the whole award. The link opens the award&rsquo;s own page on USAspending, every
   modification included.`);
PV.tableTools("#rgtable", {placeholder: "recipient, office, what it bought…"});
document.getElementById("rgsrc").innerHTML =
  `<p class="src">Same pull as the chart above.</p>
   <details class="pv-more"><summary>More</summary><p>The ${R.register.length} contracts of
   ${usd(R.meta.register_floor)} or more carry ${short(R.meta.register.total)} of the
   ${short(awTotal)} total; the ${N(R.meta.below_floor.count)} smaller awards (median
   ${usd(R.meta.below_floor.median)}) are each too small to list and all counted in the
   company table above.</p></details>`;

/* One named fold per section: the source lines' folded notes join it. */
["fysrc", "nasrc", "rcsrc", "rgsrc"].forEach(id => {
  const src = document.getElementById(id), d = src.querySelector("details");
  const fold = [...src.closest("section").querySelectorAll("details.pv-more")].find(x => !src.contains(x));
  fold.append(...[...d.children].filter(c => c.localName !== "summary"));
  d.remove();
});

/* ------------------------------------------------------------------------ assemble */
function drawAll() { drawYears(); drawCodes(); drawRecips(); }
drawAll();
/* MEASURE THE FACE THAT WILL PAINT (the peers/app.js helper, same reasons). Lato ships with
   font-display:swap, so the first draw measures in the fallback. The page draws at once,
   never waits on a font file, and draws again as each face that was loading arrives. */
const onFonts = redraw => {
  /* A redraw replaces the chart's nodes. Geometry follows every face as it lands (faces
     landing in one frame share a redraw), never waiting on one still loading. A reader
     tabbing through the marks gets focus back ONCE, when no face is loading, since a
     screen reader announces every focus(); and not at all if they have moved on. */
  const count = () => [...document.fonts].filter(f => f.status === "loaded").length;
  let lost = null, queued = false, seen = count();
  const settle = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (count() !== seen) {           // a face landed; the last face and loadingdone share one
        seen = count();
        const a = document.activeElement, k = a && a.getAttribute && a.getAttribute("aria-label");
        redraw();
        if (k && !a.isConnected) lost = k;
      }
      if (!lost || [...document.fonts].some(f => f.status === "loading")) return;
      const now = document.activeElement;
      if (!now || now === document.body) {
        const n = [...document.querySelectorAll("[aria-label]")].find(e => e.getAttribute("aria-label") === lost);
        if (n) n.focus({preventScroll: true});
      }
      lost = null;
    });
  };
  document.fonts.forEach(f => { if (f.status === "loading") f.loaded.then(settle, () => {}); });
  document.fonts.addEventListener("loadingdone", settle);
};
onFonts(drawAll);
MOBILE.addEventListener ? MOBILE.addEventListener("change", drawAll)
                        : MOBILE.addListener(drawAll);

/* Footprint banner — stated on the page, not left to the reader to infer, but BELOW the
   hero. The shared helper drops it under the mast, which made a county-reconciliation
   notice the first ink on the page: apparatus ahead of the question, and a sixth of the
   first screen on a phone. It belongs where the twelve counties are first argued about. */
{ // one block child, so the centres gate sees a block rather than loose inline runs
  const fp = PV.footprintBanner(FP), w = fp.querySelector(".wrap"), p = document.createElement("p");
  p.style.margin = "0"; p.append(...w.childNodes); w.append(p);
  document.querySelector(".hero").after(fp);
}

/* Standard methodology + AI disclosure. Generated, not written — see picviz.js. The
   award register's basis warning joins the published Limitations as a classified meta
   key ("basis" is in picviz.js's LIMITS set): handing the box only federal.json's own
   meta would leave the page's third dollar basis stated nowhere in the generated
   apparatus. */
D.meta.basis = R.meta.basis;
D.meta.sources = R.meta.source;   // the award pull joins the visible Data sources list
await PV.methodology({page: "federal-money", meta: D.meta});
})();
