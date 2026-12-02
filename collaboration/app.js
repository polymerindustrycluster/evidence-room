/* Do the region’s two research universities work together?
 *
 * WHAT ONE ROW IS
 *   Joint paper: one WORK in a public index whose author affiliations include both
 *   universities, which one author holding both affiliations satisfies alone. Not one collaboration and not one person — a single long-running lab
 *   partnership can produce many rows, and a co-signed paper is not evidence of a
 *   sustained relationship.
 *   Awards: one federal award, or one Collaborative Research project split across two.
 *
 * THE BENCHMARK
 *   Each university’s OWN output, same source, same years. A joint count falling while both
 *   partners' own output holds is a different fact from a joint count falling because one
 *   partner shrank, and only the control separates them.
 *
 * WHAT IS UNCERTAIN, AND HOW IT SHOWS
 *   These instruments can demonstrate collaboration; they cannot demonstrate its absence.
 *   Affiliation data is incomplete, the NSF co-PI field lists signatories rather than a
 *   coalition, and neither source sees industry work, consortium membership or a meeting.
 *   The page says this in the standfirst, not only in the methodology box, because the
 *   temptation to read a low bar as a zero is the whole reason this page exists.
 */
/* THE COLUMN, 1:1. LAYOUT-SPEC rule 2 — a 1100-unit viewBox scaled into a 728px column
   renders 12px type at 9px. Recipe: _data/LAYOUT-CONVERSION-RECIPE.md */
const COL = 728;

(async () => {
"use strict";
const {el, txt, ticks, frame, hoverable, tableView, chart, CAT, SEQ, GRAY, INK, N} = PV;
const D = await PV.data("collaboration.json");

/* THE SHAPE, DERIVED FROM THE SERIES INSTEAD OF COUNTED ONCE BY HAND. The standfirst, the
   cold open, the closer and a claim all describe one movement, and until 2026-08-31 three
   of them said "the last three years fall" with the three hard-set. The pull that day
   added 2025, which rose off the floor, and one sentence went false in three places at
   once. What the page says about the run is now computed: the lowest year, the number of
   consecutive falls into it, and whatever the series has done since. */
const TROUGH_I = D.series.reduce((a, r, i) => (r.joint < D.series[a].joint ? i : a), 0);
let FALL_FROM = TROUGH_I;
while (FALL_FROM > 0 && D.series[FALL_FROM - 1].joint > D.series[FALL_FROM].joint) FALL_FROM--;
const FALLS = TROUGH_I - FALL_FROM;            // consecutive falling years into the trough
const TROUGH = D.series[TROUGH_I];
const AFTER = D.series.slice(TROUGH_I + 1);    // years the series has run since the trough
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight",
  "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen", "twenty"];
const word = n => WORDS[n] || String(n);

/* THE COLD OPEN (guarded by tools/coldopen.mjs). One column per year of joint output, no
   numbers but the endpoints. Poorer than the record chart below on purpose. The amber
   columns are the run of consecutive falls into the lowest year, taken from the data
   rather than fixed at three. */
{
  const svg = document.getElementById("open");
  if (svg) {
    const W = Math.round(svg.getBoundingClientRect().width) || 720, H = 128;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const S = D.series, max = Math.max(...S.map(r => r.joint));
    const lo = 10, hi = W - 10, base = H - 26, top = 24;
    const bw = (hi - lo) / S.length;
    S.forEach((r, i) => {
      const h = (base - top) * r.joint / max;
      PV.el("rect", {x: (lo + i * bw + 2).toFixed(1), y: (base - h).toFixed(1),
        width: (bw - 4).toFixed(1), height: h.toFixed(1),
        fill: i > FALL_FROM && i <= TROUGH_I ? "#FFD09A" : "rgba(255,255,255,.42)"}, svg);
    });
    PV.txt(svg, String(S[0].year), {x: lo + bw / 2, y: H - 8, "text-anchor": "middle",
      "font-size": 12.5, fill: "#C6E2E6"});
    PV.txt(svg, String(S[S.length - 1].year), {x: lo + (S.length - .5) * bw, y: H - 8,
      "text-anchor": "middle", "font-size": 12.5, fill: "#C6E2E6"});
    PV.txt(svg, AFTER.length
      ? `works naming both per year · ${word(FALLS)} falls, then ${AFTER.at(-1).joint}`
      : `works naming both per year · the last ${word(FALLS)} fall`, {x: lo, y: 16,
      "font-size": 12.5, fill: "#C6E2E6"});
  }
}
const S = D.series, T = D.totals;
const usd = n => "$" + Math.round(n).toLocaleString("en-US");
const pk = S.find(r => r.year === T.peak_year), last = S.at(-1);
/* The years that carry a joint paper in either subject, and the run of empty years before
   the most recent one. The page used to print "the last joint paper in either subject was
   2020", which was a four-year silence stated as a date; the 2025 pull put one polymer
   paper on the board and turned that sentence into its own opposite. The silence is what
   the sentence was about, so the silence is what it now measures. */
const SUBJ_YEARS = S.filter(r => r.polymer + r.bio).map(r => r.year);
const SUBJ_GAP = SUBJ_YEARS.length > 1 ? SUBJ_YEARS.at(-1) - SUBJ_YEARS.at(-2) - 1 : 0;

PV.figures([
  ["", N(T.coauthored), "papers naming both", `since ${S[0].year}; one author may hold both`, {scope: "col-standfirst-awards"}],
  /* The bound here is OpenAlex subfield 2507, a classification — see meta.polymer_bound. An
     earlier version of this card said "a keyword in the text, not a subject code", which was
     the exact inverse of the method, and sat directly under a standfirst saying so. */
  ["key", `${N(T.coauthored_polymer)} of ${N(T.coauthored)}`, "papers classified in polymers", "among papers naming both universities", {scope: "col-rarely-about-polymers"}],
  ["", String(T.joint_awards), "joint NSF projects", usd(T.joint_award_dollars) + " combined", {scope: "col-they-do-collaborate"}],
  /* Bounded to the window on purpose: the award data ends with the window and cannot speak
     to what started after it. CWRU leads the NEO-SMART NSF Engine, awarded 2026-07-13, and Akron
       is among its core partners — outside this
     series, and BOTH facts are named in the prose. The page used to raise the award twice and
       answer only who led it, which left the one question a reader actually has — are these
       two in it together? — hanging over a page about whether these two work together.
       Disclosing a gap is not the same as closing it. */
  ["", String(T.newest_joint_award_year), "newest joint award", `none since, through ${S.at(-1).year}`, {scope: "col-no-new-joint-award"}]
]);

/* ------------------------------------------------------------- 1. the record */
{
  /* BARS, not a line. These are counts of discrete things in a year, small enough that the
     eye should read each year as a quantity rather than as a point on a trajectory — and a
     line through counts this small implies an interpolation between years that does not
     exist. The polymer subset sits INSIDE the bar because it is a part of it, never beside. */
  const {svg, m, w, h} = chart("joint", {W: COL, H: 262, m: {t: 40, r: 8, b: 60, l: 34}});
  const max = Math.max(...S.map(r => r.joint)) * 1.14;
  const xs = i => m.l + (i + 0.5) * (w / S.length);
  const ys = v => m.t + h - (v / max) * h;
  frame(svg, {x: m.l, y: m.t, w, h, xs: i => xs(i), ys, yt: ticks(0, max, 5),
    xt: S.map((_, i) => i).filter(i => i % 2 === 0),
    xfmt: i => S[i].year, xlab: "Year", ylab: "Works listing both universities"});
  const bw = Math.min(46, (w / S.length) * 0.68);
  S.forEach((r, i) => {
    const x = xs(i) - bw / 2;
    el("rect", {x, y: ys(r.joint), width: bw, height: m.t + h - ys(r.joint),
      fill: CAT[0]}, svg);
    /* TICKS, not a nested bar. There are eight polymer-classified papers in fourteen years,
       so a proportional sub-bar renders as a one-pixel sliver and reads as zero. One tick per
       paper makes eight papers look like eight papers, which is the honest size. */
    for (let k = 0; k < r.polymer; k++)
      el("rect", {x: x + 2, y: m.t + h - 5 - k * 7, width: bw - 4, height: 4,
        fill: CAT[1]}, svg);
    for (let k = 0; k < r.bio; k++)
      el("rect", {x: x + 2, y: m.t + h - 5 - (r.polymer + k) * 7, width: bw - 4, height: 4,
        fill: SEQ[2]}, svg);
    if (r.year === T.peak_year || r.year === last.year)
      txt(svg, r.joint, {x: xs(i), y: ys(r.joint) - 8, "text-anchor": "middle",
        class: "pv-lab", fill: CAT[0]});
    hoverable(el("rect", {x: xs(i) - w / S.length / 2, y: m.t, width: w / S.length,
      height: h, fill: "transparent"}, svg),
      `<b>${r.year}</b><br><span class="v">${r.joint}</span> works naming both<br>
       <span class="v">${r.polymer}</span> classified in polymers and plastics,
       <span class="v">${r.bio}</span> in biomaterials<br>
       Akron published <span class="v">${N(r.akron)}</span> that year, Case Western
       <span class="v">${N(r.cwru)}</span>`,
      `${r.year}: ${r.joint} naming both, ${r.polymer} polymer, ${r.bio} biomaterials`);
  });
  document.getElementById("jointtable").innerHTML = tableView("j",
    "Works naming both universities, per year",
    ["Year", "Both universities", "Polymers & plastics", "Biomaterials", "Akron total",
     "Case Western total"],
    S.map(r => [r.year, r.joint, r.polymer, r.bio, N(r.akron), N(r.cwru)]));
  document.getElementById("jointsrc").innerHTML =
    `<p class="src">${D.meta.sources}</p>
     <p class="body">The ${word(SUBJ_GAP)} years from ${SUBJ_YEARS.at(-2) + 1} to ${T.last_subject_year - 1} carry no paper naming both in either subject, and ${T.last_subject_year} carries one.
     Across the series, ${T.coauthored} works over ${S.length} years is roughly ${(T.coauthored / S.length).toFixed(0)} a year between universities that published ${N(last.akron + last.cwru)} works between them in ${last.year}.</p>
     <details class="pv-more"><summary>More</summary><p>${D.meta.row} ${D.meta.polymer_bound}
     Matching the word “polymer” in the text returned 24 of these papers; the subject classification returns
     ${T.polymer_total}, and ${T.bio_total} in biomaterials, at most ${T.subject_total} between them.
     A paper naming both universities proves neither a two-person collaboration nor an institutional relationship.</p></details>`;
}

/* ------------------------------------------------------------ 2. the control */
{
  /* TWO STACKED PANELS sharing one year axis. The first draft drew the rate band below the
     plot frame using the chart’s bottom margin, which put its label on top of the x-axis
     ticks and its numbers outside the box entirely. Two quantities on two scales get two
     panels — the same rule that governs the talent page, applied here rather than
     rediscovered. */
  const P1 = 132, GAP = 68, P2 = 58;
  const {svg, m, w} = chart("control", {W: COL, H: 46 + P1 + GAP + P2 + 58,
    m: {t: 46, r: 92, b: 58, l: 54}});
  /* l was 46 and the y-axis's own "6,000" (end-anchored at l-10) ran 4px past the left
     edge at every width below 760 — shipped in the promotion because CI runs the fast
     suite, which skips the width sweeps. Found by the full sweep, 2026-09-01. */
  const top2 = m.t + P1 + GAP;
  const maxOwn = Math.max(...S.map(r => Math.max(r.akron, r.cwru))) * 1.1;
  /* 1.18 put the top tick's label in the same box as the panel label one line above it
     at phone text sizes; 1.5 drops the top tick a third of the panel down. 2026-09-01. */
  const maxRate = Math.max(...S.map(r => r.per_1k_akron)) * 1.5;
  const xs = y => m.l + ((y - S[0].year) / (last.year - S[0].year)) * w;
  const yo = v => m.t + P1 - (v / maxOwn) * P1;
  const yr = v => top2 + P2 - (v / maxRate) * P2;
  const XT = S.map(r => r.year).filter((_, i) => i % 2 === 0);

  frame(svg, {x: m.l, y: m.t, w, h: P1, xs, ys: yo, yt: ticks(0, maxOwn, 4), yfmt: N,
    xt: XT, ylab: "Each university’s own works per year"});
  const line = (key, dash) =>
    el("path", {d: "M" + S.map(r => `${xs(r.year)},${yo(r[key])}`).join("L"), fill: "none",
      stroke: GRAY, "stroke-width": 1.5, ...(dash ? {"stroke-dasharray": dash} : {})}, svg);
  line("cwru");
  line("akron", "5 4");
  /* End labels anchor INSIDE the frame: drawn 8px right of the last point they ran 5px
     past the column at the widest breakpoint. Right-anchored at the endpoint, lifted off
     the stroke. */
  txt(svg, `Case Western ${N(last.cwru)}`, {x: xs(last.year), y: yo(last.cwru) - 8,
    "text-anchor": "end", class: "pv-labq"});
  txt(svg, `Akron ${N(last.akron)}`, {x: xs(last.year), y: yo(last.akron) + 16,
    "text-anchor": "end", class: "pv-labq"});

  frame(svg, {x: m.l, y: top2, w, h: P2, xs, ys: yr, yt: ticks(0, maxRate, 3),
    xt: XT, xlab: "Year", ylab: "Works naming both per 1,000 of Akron’s own output"});
  S.forEach(r => {
    el("rect", {x: xs(r.year) - 9, y: yr(r.per_1k_akron), width: 18,
      height: Math.max(1, top2 + P2 - yr(r.per_1k_akron)), fill: CAT[0]}, svg);
    hoverable(el("rect", {x: xs(r.year) - 13, y: m.t, width: 26,
      height: top2 + P2 - m.t, fill: "transparent"}, svg),
      `<b>${r.year}</b><br><span class="v">${r.joint}</span> works naming both<br>
       <span class="v">${r.per_1k_akron}</span> per 1,000 of Akron’s ${N(r.akron)}<br>
       Case Western published <span class="v">${N(r.cwru)}</span>`,
      `${r.year}: ${r.per_1k_akron} per 1,000`);
  });
  [pk, last].forEach(r => txt(svg, r.per_1k_akron.toFixed(1),
    {x: xs(r.year), y: yr(r.per_1k_akron) - 8, "text-anchor": "middle", class: "pv-lab",
     fill: CAT[0]}));

  document.getElementById("controltable").innerHTML = tableView("c",
    "Own output and the controlled rate",
    ["Year", "Akron works", "Case Western works", "Naming both", "Naming both per 1,000 of Akron"],
    S.map(r => [r.year, N(r.akron), N(r.cwru), r.joint, r.per_1k_akron]));
  document.getElementById("controllede").textContent =
    `In ${T.peak_year}, ${pk.per_1k_akron} papers per thousand of Akron’s output named both universities. By ${last.year} that share had fallen to ${last.per_1k_akron}, about ${Math.round((1 - last.per_1k_akron / pk.per_1k_akron) * 100)} percent below the peak.`;
  document.getElementById("controlsrc").innerHTML =
    `<p class="src">OpenAlex. The final year is the least certain point on either panel.</p>
     <p class="body">From ${T.peak_year} to ${last.year}, Akron’s indexed output fell from ${N(pk.akron)} to ${N(last.akron)}, about
     ${Math.round((1 - last.akron / pk.akron) * 100)} percent. Case Western’s indexed output is
     ${N(pk.cwru)} in ${T.peak_year} and ${N(last.cwru)} in ${last.year}.
     That comparison cannot exclude different indexing delays for papers naming both.</p>
     <details class="pv-more"><summary>More</summary><p>${D.meta.control}
     The controlled rate fell in ${word(FALLS)} straight years, from
     ${S[FALL_FROM].per_1k_akron} works naming both per thousand of Akron’s output in
     ${S[FALL_FROM].year} to ${TROUGH.per_1k_akron} in ${TROUGH.year}, and came back to
     ${last.per_1k_akron} in ${last.year} on ${last.joint} papers.</p></details>`;
}

/* ------------------------------------------------------------- 3. the awards */
{
  const A = D.joint_awards;
  const {svg, m, w} = chart("awards", {W: COL, rows: A.length, rowH: 48,
    m: {t: 40, r: 24, b: 54, l: 52}});
  /* l was 48: the end-anchored start-year labels at l-12 ran 1.4px past the left edge
     below 760px. Same ship-route as the control chart's clip: CI's fast suite skips
     the width sweeps. 2026-09-01. */
  const max = Math.max(...A.map(r => r.amount)) * 1.06;
  const xs = v => m.l + (v / max) * w;
  frame(svg, {x: m.l, y: m.t, w, h: A.length * 48, xs, ys: () => 0,
    xt: ticks(0, max, 5), xfmt: v => "$" + Math.round(v / 1e6 * 10) / 10 + "M",
    xlab: "Award value", ylab: "Start"});
  A.forEach((r, i) => {
    const y = m.t + i * 48 + 6;
    txt(svg, (r.start || "").slice(-4), {x: m.l - 12, y: y + 20, "text-anchor": "end",
      class: "pv-lab"});
    el("rect", {x: m.l, y, width: Math.max(3, xs(r.amount) - m.l), height: 22,
      fill: SEQ[4]}, svg);
    txt(svg, usd(r.amount), {x: xs(r.amount) + 8, y: y + 16, class: "pv-lab"});
    const t = r.title.replace(/\s+/g, " ").replace(/^Collaborative Research:\s*/i, "");
    txt(svg, t.length > 74 ? t.slice(0, 73) + "…" : t,
      {x: m.l + 2, y: y + 38, class: "pv-labq"});
    hoverable(el("rect", {x: m.l, y: y - 6, width: w, height: 44, fill: "transparent"}, svg),
      `<b>${r.title}</b><br>started ${r.start}<br><span class="v">${usd(r.amount)}</span><br>
       award ${r.id}<br><em>${r.via}</em>`,
      `${(r.start || "").slice(-4)}: ${usd(r.amount)}, ${t}`);
  });
  document.getElementById("awardstable").innerHTML = tableView("a",
    "Joint NSF projects",
    ["Start", "Award ID", "Title", "Amount", "How it was found"],
    A.map(r => [r.start, r.id, r.title, usd(r.amount), r.via]));
  document.getElementById("awardssrc").innerHTML =
    `<p class="src">National Science Foundation awards API, every award to either university since
     ${S[0].year}: ${N(T.nsf_akron)} to Akron and ${N(T.nsf_cwru)} to Case Western.</p>
     <details class="pv-more"><summary>More</summary><p>NSF records co-investigators at different universities or separate awards for one “Collaborative Research” project. One of the three projects is Northern Ohio AGEP-T, an alliance for graduate education in biology, chemistry and engineering.</p><p><b>A shared title is not a shared project</b>: both universities hold awards
     literally titled “Graduate Research Fellowship Program”, an institutional block grant
     every university receives separately, and matching on title alone booked it as a
     $1.1 million joint project across five award IDs. Only awards NSF itself labels
     “Collaborative Research” are counted, and not a pair whose two awards name the same
     principal investigator: that is one researcher moving between the universities. <b>This measure queries the NSF Awards API and
     nothing else:</b> no other federal agency, no industry contract, no state award, no
     subaward, and no unfunded collaboration.</p></details>`;
}

document.getElementById("closersub").innerHTML =
  `At least ${Math.floor((1 - T.subject_total / T.coauthored) * 100)} percent of the papers naming both universities are classified in neither polymers and plastics nor biomaterials. Publication databases and grant records do not systematically capture industry contracts, consortium membership, joint teaching or conversations.`;

/* Standard methodology + AI disclosure. Generated, not written — see picviz.js. */
await PV.methodology({page: "collaboration", meta: D.meta});
})();
