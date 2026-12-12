/* How far the region’s polymer research reaches, and which way the work flows.
 *
 * WHAT ONE ROW IS
 *   One partner institution: the number of 2015-2024 works classified in OpenAlex subfield
 *   2507, Polymers and Plastics, that carry both it and the University of Akron or Case
 *   Western Reserve. Works, not projects and
 *   not dollars — one long collaboration produces many rows and a single co-signed paper
 *   produces one.
 *
 * THE BENCHMARK
 *   For impact, the world: field-weighted citation impact is normalised by OpenAlex so 1.0
 *   is the average paper of that field and year. There is no benchmark for the map, and
 *   the page says so rather than implying the network is unusually large.
 *
 * WHAT IS UNCERTAIN, AND HOW IT SHOWS
 *   Affiliation strings are resolved to institutions by a parser that guesses. One guess
 *   was implausible enough to quarantine (see the source note), and the page reports what
 *   the quarantine moved. 226 works name no corresponding author at all and are counted
 *   in the total but assigned to neither direction.
 */
/* THE COLUMN, 1:1. LAYOUT-SPEC rule 2 — a 1100-unit viewBox scaled into a 728px column
   renders 12px type at 9px. Recipe: _data/LAYOUT-CONVERSION-RECIPE.md */
const colW = id => Math.max(320, Math.round(document.getElementById(id).parentElement.getBoundingClientRect().width));
const redraws = [];
let pending = false;
addEventListener("resize", () => {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; redraws.forEach(f => f()); });
}, {passive: true});

(async () => {
"use strict";
const {el, txt, ticks, frame, hoverable, tableView, chart, CAT, SEQ, GRAY, INK, N} = PV;
const D = await PV.data("reach.json");
/* MEASURE THE FACE THAT WILL PAINT. Lato ships with font-display:swap, so until it has
   loaded a label measures in the fallback, and gutter() below would size the direction
   chart's margin from a face that is not the one on screen. Waiting for the fonts held
   every chart and figure behind one stalled font file, so the chart is drawn at once and
   drawn again as each face that was loading arrives, and after any later load. */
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

/* THE COLD OPEN (guarded by tools/coldopen.mjs). Two bars on the claim's own base, the 1,222
   papers naming a corresponding author, and the 226 that name none drawn apart in grey, outside
   that base. Redrawn from the svg's width on load, resize and each font load. */
{
  const T = D.totals, svg = document.getElementById("open"), g = el("g", {}, svg);
  const rows = [["Contact at Akron or Case Western", T.led, "#0c6473", 700],
                ["Contact elsewhere", T.joined, "#656661", 400],
                ["No contact named, left out of the 1,222", T.no_corresponding, "#e4e0d8", 400]];
  const run = () => {
    g.replaceChildren();
    const W = svg.clientWidth || 360, probe = txt(g, N(T.led), {class: "pv-lab"});
    const numW = Math.ceil(probe.getBBox().width) + 10; probe.remove();
    rows.forEach(([label, n, fill, wt], i) => {
      const y = 18 + i * 52 + (i === 2 ? 12 : 0), len = Math.max(2, (W - numW) * n / T.led);
      txt(g, label, {x: 0, y, class: "pv-lab", fill: i === 2 ? "#656661" : "var(--text)", "font-weight": wt});
      el("rect", {x: 0, y: y + 8, width: len, height: 24, fill, stroke: i === 2 ? "#bdb7ac" : "none"}, g);
      txt(g, N(n), {x: len + 6, y: y + 25, class: "pv-lab", fill: "var(--text)"});
    });
    el("line", {x1: 0, x2: W, y1: 18 + 2 * 52 - 13, y2: 18 + 2 * 52 - 13, stroke: "#bdb7ac", "stroke-dasharray": "3 3"}, g);
    const H = 18 + 3 * 52 + 2;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px";
  };
  run(); new ResizeObserver(run).observe(svg);
  document.fonts.addEventListener("loadingdone", run);
}
const T = D.totals;
const pctf = v => (v * 100).toFixed(0) + "%";

PV.figures([
  ["key", pctf(T.led_share), "contact here", `${N(T.led)} of ${N(T.attributable)} papers naming a corresponding author name one at either university`, {scope: "rch-region-leads"}]
]);

/* --------------------------------------------------------------------- 1. the map */
const drawMap = () => {
  const COL = colW("map");
  /* EQUIRECTANGULAR, deliberately. It is the projection that distorts area worst at the
     poles, and it is still the right one here: nothing is being compared BY AREA, the
     marks are points, and a reader locating Sichuan or Oak Ridge is helped by a grid they
     already know. A projection chosen for beauty would cost recognisability for nothing. */
  const W = COL, H = 382;
  const {svg, m, w, h} = chart("map", {W, H, m: {t: 12, r: 0, b: 52, l: 0}});
  // clip the empty Antarctic and high Arctic; no marks live there and they cost 20% of the frame
  const LAT0 = 78, LAT1 = -58;
  const px = lo => m.l + ((lo + 180) / 360) * w;
  const py = la => m.t + ((LAT0 - la) / (LAT0 - LAT1)) * h;

  /* A real clip path, because clipping the LATITUDE RANGE is not clipping the GEOMETRY:
     Antarctica and northern Greenland still draw their full polygons and spill past the
     frame. The land layer is grouped and clipped once. */
  const defs = el("defs", {}, svg);
  const cp = el("clipPath", {id: "map-clip"}, defs);
  el("rect", {x: m.l, y: m.t, width: w, height: h}, cp);
  const land = el("g", {"clip-path": "url(#map-clip)"}, svg);
  /* Clip the DATA, not just the view. A clipPath hides the overflow but the element still
     reports its full geometry, so a shape drawn past the frame is still a shape drawn past
     the frame — and collide.mjs is right to say so. Rings entirely outside the latitude
     window are dropped and the rest are clamped to it, so nothing is drawn that is not
     shown. Clamping flattens Antarctica against the bottom edge, which is exactly what
     clipping it looked like anyway. */
  const clamp = la => Math.max(LAT1, Math.min(LAT0, la));
  D.world.forEach(shape => shape.forEach(ring => {
    if (Math.max(...ring.map(c => c[1])) < LAT1) return;
    if (Math.min(...ring.map(c => c[1])) > LAT0) return;
    el("path", {d: "M" + ring.map(([lo, la]) =>
      `${px(lo).toFixed(1)},${py(clamp(la)).toFixed(1)}`).join("L") + "Z",
      fill: "#e4e0d8", stroke: "#ddd9d2", "stroke-width": 0.5}, land);
  }));

  const max = Math.max(...D.map.map(p => p.t));
  // AREA, not radius, encodes the count — a radius-scaled circle overstates a big value by
  // its square, which is the oldest mistake available on a bubble map.
  const r = t => 2.2 + Math.sqrt(t / max) * 15;
  const pts = D.map.slice().sort((a, b) => b.t - a.t);
  pts.forEach(p => {
    const led = p.l >= p.j;
    el("circle", {cx: px(p.lon), cy: py(p.lat), r: r(p.t),
      fill: led ? CAT[0] : CAT[1], "fill-opacity": 0.42,
      stroke: led ? CAT[0] : CAT[1], "stroke-width": 0.9}, svg);
  });
  /* LABEL BY SEPARATION, not by rank. The seven largest partners are all in Cleveland, so
     labelling the top seven stacked seven names on one dot and produced an unreadable
     smear. Worse, the first version marked them `data-pv-plated`, which is the attribute
     collide.mjs skips — it would have exempted the labels from the very check that exists
     to catch this. Walk the partners largest-first and take one only if it clears every
     label already placed; the hover and the ranked chart below carry the rest. */
  const placed = [];
  pts.forEach(p => {
    if (placed.length >= (COL < 500 ? 0 : 3)) return;   // phones: names crowd the dots; hover and table carry them
    const x = px(p.lon), y = py(p.lat);
    if (placed.some(q => Math.abs(q.x - x) < 340 && Math.abs(q.y - y) < 34)) return;
    placed.push({x, y, p});
  });
  /* Cut at a WORD boundary. Slicing at a fixed character count produced "Chinese Academy
     of Scien" and "South China University o", which read as rendering faults rather than
     as abbreviations. */
  const short = n => {
    n = n.replace(/^University of /, "U. ").replace(/ University$/, " U.")
         .replace(/\bUniversity\b/, "U.").replace(/\bNational Laboratory\b/, "Nat. Lab")
         .replace(/\bInstitute\b/, "Inst.").replace(/\bAcademy of Sciences\b/, "Acad. of Sciences");
    if (n.length <= 28) return n;
    const cut = n.slice(0, 28);
    const sp = cut.lastIndexOf(" ");
    return (sp > 12 ? cut.slice(0, sp) : cut) + "…";
  };
  placed.forEach(({x, y, p}) => {
    const right = p.lon <= 40;
    txt(svg, short(p.n),
      {x: x + (right ? r(p.t) + 6 : -r(p.t) - 6), y: y + 4,
       "text-anchor": right ? "start" : "end", class: "pv-labq",
       stroke: "#fff", "stroke-width": 4, "paint-order": "stroke", "stroke-linejoin": "round"});
  });
  pts.forEach(p => hoverable(el("circle", {cx: px(p.lon), cy: py(p.lat),
    r: Math.max(r(p.t), 7), fill: "transparent"}, svg),
    `<b>${p.n}</b>${p.c ? " · " + p.c : ""}<br><span class="v">${p.t}</span> shared papers<br>
     contact here <span class="v">${p.l}</span> · contact elsewhere <span class="v">${p.j}</span>`,
    `${p.n}: ${p.t} papers`));

  txt(svg, `${N(D.map.length)} institutions with two or more shared papers`,
    {x: m.l, y: m.t + h + 34, class: "pv-axlab"});

  /* ALL of them, and the count is computed. This read `D.quarantined[0]` beside the
     hardcoded words "One institution", so three of the four exclusions never reached a
     reader — including the only one in China, on a page that publishes a country
     breakdown. The policy here is that excluded work is reported, not dropped, and a
     literal "One" is how that policy was passing while being broken. */
  const Q = D.quarantined || [];
  const qWorks = Q.reduce((s, x) => s + (x.total || 0), 0);
  const qCN = Q.filter(x => x.country === "CN");
  document.getElementById("mapsrc").innerHTML =
    `     <details class="pv-more"><summary>How the partners are bounded</summary><p>${D.meta.row[0].toUpperCase() + D.meta.row.slice(1)} <b>${D.meta.polymer_bound}</b>
     An earlier version of this page searched for the word “polymer” in the text and returned 4,037 papers. <b>The map has no benchmark and does not claim the network
     is unusually large</b>: no comparable region was measured the same way, so read
     it as a description of where the work goes, not as a ranking.
     ${Q.length ? `<b>${Q.length === 1 ? "One institution is" : N(Q.length) + " institutions are"} quarantined</b>, holding ${N(qWorks)} works between them:
     ${Q.map(x => `${x.name} (${x.country}, ${x.total})`).join("; ")}. Every one is a
     library, an archive or a school credited with CORRESPONDING authorship on polymer
     chemistry, which is the signature of an affiliation parser matching the wrong string
     rather than of a real partner. Not one is confirmed against the raw affiliation
     strings, and every one is reversible.${qCN.length ? ` ${qCN.length === 1
       ? `One of them, ${qCN[0].name}, is` : `${N(qCN.length)} of them are`} in China.` : ""}
     They are excluded from the map and the table and reported here rather than silently
     dropped.` : ""}
     ${N(T.no_corresponding)} of the ${N(T.works)} papers name no corresponding author at
     all; they are in the total and in neither direction.</p></details>`;
};
drawMap(); redraws.push(drawMap);

/* ------------------------------------------------------------ 2. which direction */
{
  const R = D.top.slice(0, 14);
  /* Name above each bar and the count at its end, so the bars keep the full column on a
     phone instead of sharing it with a gutter of truncated names. */
  const drawDir = () => {
    const COL = colW("dir"), RH = 44;
    const {svg, m, w} = chart("dir", {W: COL, rows: R.length, rowH: RH, m: {t: 4, r: 30, b: 4, l: 0}});
    const max = Math.max(...R.map(p => p.total));
    const xs = v => m.l + (v / max) * w;
    R.forEach((p, i) => {
      const y = m.t + i * RH + 22;
      const t = txt(svg, p.name.replace(/ \(United States\)$/, ""), {x: m.l, y: y - 6, class: "pv-lab"});
      // full name in the table and hover; on a narrow column cut at a word and mark the cut
      for (let words = t.textContent.split(" "); t.getComputedTextLength() > COL && words.length > 2; )
        t.textContent = (words = words.slice(0, -1)).join(" ") + "…";
      el("rect", {x: m.l, y, width: Math.max(1, xs(p.led) - m.l), height: 16, fill: CAT[0]}, svg);
      el("rect", {x: xs(p.led), y, width: Math.max(1, xs(p.total) - xs(p.led)), height: 16, fill: CAT[1]}, svg);
      txt(svg, p.total, {x: xs(p.total) + 6, y: y + 13, class: "pv-lab"});
      hoverable(el("rect", {x: m.l, y: y - 20, width: w, height: 36, fill: "transparent"}, svg),
        `<b>${p.name}</b>${p.country ? " · " + p.country : ""}<br>
         contact here <span class="v">${p.led}</span><br>
         contact elsewhere <span class="v">${p.joined}</span>`,
        `${p.name}: contact here on ${p.led}, elsewhere on ${p.joined}`);
    });
  };
  drawDir();
  redraws.push(drawDir);
  matchMedia("(max-width: 760px)").addEventListener("change", drawDir);
  onFonts(drawDir);
  /* NAMED FROM THE CHART, NOT TYPED. An earlier version of this paragraph said the region
     "joins more than it leads with Michigan and Harvard". Neither institution appears in
     these fourteen bars, in the forty-row table behind them, or anywhere in the data. It
     also listed Brookhaven and Argonne among "the bars" when neither is drawn here. A
     sentence about a chart is now built from the chart, so it cannot describe a chart that
     is not there. */
  const namelist = a => !a.length ? "none of them"
    : a.length === 1 ? a[0]
    : a.slice(0, -1).join(", ") + " and " + a.at(-1);
  const nm = p => p.name.replace(/ \(United States\)$/, "");
  const leads = R.filter(p => p.led > p.joined);
  const joins = R.filter(p => p.joined > p.led);
  const level = R.filter(p => p.joined === p.led);

  document.getElementById("dirsrc").innerHTML =
    `     <p class="body">The contact sat elsewhere more often with ${namelist(joins.map(nm))}, and
     here and elsewhere equally with ${namelist(level.map(nm))}.</p>`;
}

/* ------------------------------------------------------------------- 3. impact */
const drawImpact = () => {
  const COL = colW("impact");
  /* A DISTRIBUTION, not an average. The mean FWCI here is 2.02 and the median is 1.10:
     a long right tail pulls the mean to nearly twice the typical paper, so quoting the
     mean would describe a handful of papers and imply it described all of them. The two
     figures were 2.44 and 1.15 when this note was written and neither is the shipped
     number now; read them off D.totals rather than off this comment. */
  const dec = D.fwci_deciles;
  const LAB = ["10th", "25th", "median", "75th", "90th"];
  const {svg, m, w, h} = chart("impact", {W: COL, H: 252, m: {t: 40, r: 8, b: 58, l: 44}});
  const max = Math.max(...dec) * 1.15;
  const bw = w / dec.length;
  const ys = v => m.t + h - (v / max) * h;
  frame(svg, {x: m.l, y: m.t, w, h, xs: i => m.l + (i + 0.5) * bw, ys,
    yt: ticks(0, max, 5), yfmt: v => v.toFixed(1) + "×",
    xt: dec.map((_, i) => i), xfmt: i => LAB[i],
    xlab: COL < 500 ? "Place among the region’s papers" : "Where a paper sits in the region’s own distribution",
    ylab: COL < 500 ? "Line: world average, 1.0×" : "Citations against the world average, the line, 1.0×"});
  /* The world average is the whole point of a normalised measure, so it is drawn. */
  el("line", {x1: m.l, y1: ys(1), x2: m.l + w, y2: ys(1),
    stroke: "var(--pv-axis)", "stroke-width": 1.5}, svg);
  
  dec.forEach((v, i) => {
    const x = m.l + i * bw + bw * 0.18;
    el("rect", {x, y: ys(v), width: bw * 0.64, height: m.t + h - ys(v),
      fill: v >= 1 ? INK : "#bdb7ac"}, svg);
    txt(svg, v.toFixed(2) + "×", {x: x + bw * 0.32, y: ys(v) - 8,
      "text-anchor": "middle", class: "pv-lab"});
  });
  document.getElementById("impactsrc").innerHTML =
    `     <p class="body">On field-weighted citation impact (FWCI), 1.0 is the world average for a paper of that field and age. The median is <b>${T.fwci_median.toFixed(2)}×</b> the world average.
     A few high scores pull the mean (${T.fwci_mean}×) to ${(T.fwci_mean / T.fwci_median).toFixed(1)} times the typical paper. At least a tenth of scored papers had zero impact on this measure (the ${dec[0].toFixed(1)}× bar).</p>
     <details class="pv-more"><summary>Papers in the top hundredth</summary><p>Of the ${N(T.pct_n)} papers scored for citation percentile,
     ${(T.top1_share * 100).toFixed(1)} percent reach the top hundredth.</p></details>`;
};
drawImpact(); redraws.push(drawImpact);

document.getElementById("mapshare").textContent =
  `Counted by partner country, ${pctf(T.us_share)} of the collaboration is domestic and ` +
  `${pctf((D.countries.find(c => c.code === "CN") || {share: 0}).share)} is with institutions in China.`;

/* Standard methodology + AI disclosure. Generated, not written — see picviz.js. */
await PV.methodology({page: "reach", meta: D.meta});
})();
