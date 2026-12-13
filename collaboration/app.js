/* Do the region's two research universities still work together?
 *
 * One row is one year of OpenAlex works whose author affiliations include both the University
 * of Akron and Case Western Reserve; one author holding both affiliations is enough. A paper
 * naming both is not proof of a collaboration, and a low count is not proof of its absence:
 * neither source sees industry contracts, teaching or conversations. Each university's own
 * output is the benchmark, so a fall in papers naming both can be told apart from Akron
 * simply publishing less. Every sentence with a number is static HTML guarded by claims.json;
 * this file draws the charts and their tables from data/collaboration.json.
 */
(async () => {
"use strict";
const D = await PV.data("collaboration.json");
const S = D.series, T = D.totals, A = D.joint_awards, N = PV.N;
const INK = "#0C6473", ORANGE = "#C85F0C", PLUM = "#A32A78", GREY = "#656661", GRID = "#E4E0D8", AXIS = "#BDB7AC";
/* a white outline keeps a label readable where a gridline runs behind it */
const HALO = {stroke: "#ffffff", "stroke-width": 4, "paint-order": "stroke", "stroke-linejoin": "round"};
const usd = n => "$" + N(n);

/* Redraw an svg from its own width on load and on resize. */
function sized(id, draw) {
  const svg = document.getElementById(id), g = PV.el("g", {}, svg);
  const run = () => { g.replaceChildren(); const h = draw(g, svg.clientWidth); svg.setAttribute("viewBox", `0 0 ${svg.clientWidth} ${h}`); svg.style.height = h + "px"; };
  run(); new ResizeObserver(run).observe(svg);
}

/* One bar a year on a zero-based axis, with values printed at the years the text names. */
function yearBars(id, key, {max, step, fmt, label, tip}) {
  sized(id, (g, w) => {
    const l = 30, top = 16, ph = w < 500 ? 150 : 170, base = top + ph, bw = (w - l) / S.length;
    const y = v => base - ph * v / max;
    for (let v = 0; v <= max + 1e-9; v += step) {
      PV.el("line", {x1: l, x2: w, y1: y(v), y2: y(v), stroke: v ? GRID : AXIS, "stroke-width": 1}, g);
      PV.txt(g, String(v), {x: l - 6, y: y(v) + 4, "text-anchor": "end", class: "pv-tick", fill: GREY});
    }
    S.forEach((r, i) => {
      const x = l + i * bw, v = r[key];
      PV.el("rect", {x: x + bw * 0.15, y: y(v), width: bw * 0.7, height: base - y(v), fill: INK}, g);
      if (label.includes(r.year))
        PV.txt(g, fmt(v), {x: x + bw / 2, y: y(v) - 6, "text-anchor": "middle", class: "pv-lab", fill: "var(--text)", ...HALO});
      if (w < 500 ? (i % 3 === 0 && i < S.length - 2) || i === S.length - 1 : i % 2 === 0 || i === S.length - 1)
        PV.txt(g, String(r.year), {x: x + bw / 2, y: base + 18, "text-anchor": "middle", class: "pv-tick", fill: GREY});
      PV.hoverable(PV.el("rect", {x, y: top, width: bw, height: ph, fill: "transparent"}, g), tip(r), tip(r).replace("<br>", ": ").replace(/<[^>]+>/g, ""));
    });
    return base + 24;
  });
}

yearBars("joint", "joint", {max: 30, step: 10, fmt: String, label: [T.peak_year, 2020, 2024, T.last_year],
  tip: r => `<b>${r.year}</b><br><span class="v">${r.joint}</span> papers naming both`});
document.getElementById("jointtable").innerHTML = PV.tableView("j", "Papers naming both universities, per year, 2012–2025",
  ["Year", "Naming both", "Polymers and plastics", "Biomaterials"], S.map(r => [r.year, r.joint, r.polymer, r.bio]));

yearBars("control", "per_1k_akron", {max: 30, step: 10, fmt: v => v.toFixed(1), label: [T.peak_year, 2024, T.last_year],
  tip: r => `<b>${r.year}</b><br><span class="v">${r.per_1k_akron}</span> per 1,000 of Akron’s ${N(r.akron)} papers`});
document.getElementById("controltable").innerHTML = PV.tableView("c", "Each university’s own papers and papers naming both, 2012–2025",
  ["Year", "Akron papers", "Case Western papers", "Naming both", "Per 1,000 of Akron’s"],
  S.map(r => [r.year, N(r.akron), N(r.cwru), r.joint, r.per_1k_akron]));

/* Part of a whole: each subject's count against all papers naming both, on one zero-based
   scale, the label above each bar and the count at its end. */
sized("subjects", (g, w) => {
  const rows = [["All papers naming both", T.coauthored, INK], ["Classified in polymers and plastics", T.polymer_total, ORANGE],
    ["Classified in biomaterials", T.bio_total, PLUM]], numW = 40;
  rows.forEach(([name, v, fill], i) => {
    const y = 18 + i * 50, len = Math.max(2, (w - numW) * v / T.coauthored);
    PV.txt(g, name, {x: 0, y, class: "pv-lab", fill: "var(--text)"});
    PV.el("rect", {x: 0, y: y + 8, width: len, height: 16, fill}, g);
    PV.txt(g, String(v), {x: len + 6, y: y + 21, class: "pv-lab", fill: "var(--text)"});
  });
  return 18 + rows.length * 50 - 18;
});

/* The three projects: value bars on one scale, the start year and a hand-shortened name above
   each bar, the value at its end. */
const SHORT = {"1432891 + 1432950": "Graduate education alliance",
  "1711625 + 1711395": "Antenna arrays",
  "1731722 + 1730946": "Millimeter-wave communications"};
const short = r => { if (!SHORT[r.id]) throw new Error("collaboration: no short name for award " + r.id); return SHORT[r.id]; };
sized("awards", (g, w) => {
  const max = Math.max(...A.map(r => r.amount)), numW = 90;
  A.forEach((r, i) => {
    const y = 18 + i * 50, len = Math.max(2, (w - numW) * r.amount / max);
    PV.txt(g, r.start.slice(-4) + " · " + short(r), {x: 0, y, class: "pv-lab", fill: "var(--text)"});
    PV.el("rect", {x: 0, y: y + 8, width: len, height: 16, fill: INK}, g);
    PV.txt(g, usd(r.amount), {x: len + 6, y: y + 21, class: "pv-lab", fill: "var(--text)"});
  });
  return 18 + A.length * 50 - 18;
});
document.getElementById("awardstable").innerHTML = PV.tableView("a", "Joint NSF projects, 2012–2025",
  ["Start", "Award IDs", "Title", "Amount"], A.map(r => [r.start, r.id, r.title.replace(/\s+/g, " "), usd(r.amount)]));

/* Restored from the page before the 12 December rebuild: the word-search comparison, the
   union behind the 2025 total, and the NSF search's scale and exclusions. */
{
  const last = S.at(-1);
  document.getElementById("subjmore").innerHTML =
    `<details class="pv-more"><summary>How polymer papers are classified</summary><p>Matching the word
     “polymer” in the text finds 24 of the papers naming both, against ${T.polymer_total} classified in polymers.
     In ${last.year}, ${N(last.akron + last.cwru - last.joint)} distinct works named either university.</p></details>`;
  document.getElementById("awardssrc").innerHTML =
    `<details class="pv-more"><summary>What counts as a joint NSF project</summary><p>The search reads every NSF award
     to either university since ${S[0].year}, with no end date: ${N(T.nsf_akron)} to Akron and ${N(T.nsf_cwru)} to Case Western.
     It leaves out other agencies, state awards, subawards and industry contracts. Matching titles alone booked the
     Graduate Research Fellowship Program, a block grant each university gets separately, as a $1.1 million joint
     project across five award IDs, so only pairs NSF labels “Collaborative Research” count, and not a pair with
     the same lead researcher.</p></details>`;
}

await PV.methodology({page: "collaboration", meta: D.meta});
})();
