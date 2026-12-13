(async () => {
  "use strict";
  const data = await PV.data("forty-billion.json");
  const f = data.figures;
  const TEAL = "#0c6473", GREY = "#5f6663", GRID = "#e4e0d8", AXIS = "#bdb7ac";
  /* Grey for the cluster's own figures, teal for the cited report's. */
  const bars = [
    {row: f.claim, name: "Claimed contribution to GDP, no year", value: "$" + f.claim.value + "+ billion", fill: GREY, floor: true},
    {row: f.products, name: f.products.year + " GDP, plastics and rubber products", fill: TEAL},
    {row: f.three, name: f.three.year + " manufacturing value added, " + f.three.scope.toLowerCase(), fill: TEAL},
    {row: f.proxy, name: f.proxy.year + " manufacturing value added, products and the broader resins and synthetics group", fill: TEAL},
    {row: f.revenue, name: f.revenue.year + " revenue estimate, Ohio share of two US markets", fill: GREY}
  ];
  bars.forEach(b => { b.value = b.value || "$" + b.row.value + " billion"; });
  const groups = [["In the cluster’s documents", [bars[0]]], ["In the cited June 2019 state report", bars.slice(1, 4)],
    ["A separate cluster estimate", [bars[4]]]];
  const svg = document.querySelector("#amounts");
  document.querySelector("#amounts-desc").textContent = bars.map(b => b.name + ": " + b.value).join(". ") + ".";
  const g = PV.el("g", {}, svg);
  /* Wrap a label onto as many lines as the width needs; returns the y of the last line. */
  function wrap(text, x, y, w, attrs) {
    let line = PV.txt(g, "", {x, y, ...attrs}), cur = "";
    for (const word of text.split(" ")) {
      line.textContent = cur ? cur + " " + word : word;
      if (cur && line.getComputedTextLength() > w) {
        line.textContent = cur; y += 16; line = PV.txt(g, word, {x, y, ...attrs}); cur = word;
      } else cur = line.textContent;
    }
    return y;
  }
  function draw() {
    const w = svg.clientWidth, numW = 100, max = 45, x = v => (w - numW) * v / max;
    g.replaceChildren();
    let y = 0;
    const marks = [];
    for (const [head, rows] of groups) {
      y += 18;
      PV.txt(g, head, {x: 0, y, class: "pv-lab", "font-weight": 700});
      for (const b of rows) {
        y = wrap(b.name, 0, y + 20, w - 4, {class: "pv-tick"});
        marks.push([b, y + 7]);
        y += 30;
      }
      y += 6;
    }
    const base = y;
    /* Gridlines run only beside the bars, so none crosses a label. */
    for (let v = 0; v <= 40; v += 10) {
      for (const [, by] of marks)
        PV.el("line", {x1: x(v), x2: x(v), y1: by - 5, y2: by + 19, stroke: v ? GRID : AXIS, "stroke-width": 1}, g);
      PV.txt(g, "$" + v, {x: x(v), y: base + 16, class: "pv-tick", "text-anchor": v ? "middle" : "start"});
    }
    PV.txt(g, "billion", {x: x(40) + 18, y: base + 16, class: "pv-tick"});
    /* Bars and values last, so no gridline crosses them; the claim is a floor, so its bar ends in an arrow. */
    for (const [b, by] of marks) {
      const len = x(b.row.value);
      PV.el("rect", {x: 0, y: by, width: len, height: 14, fill: b.fill}, g);
      if (b.floor) PV.el("path", {d: `M${len} ${by - 3}l8 10l-8 10z`, fill: b.fill}, g);
      PV.txt(g, b.value, {x: len + (b.floor ? 12 : 6), y: by + 12, class: "pv-lab", "font-weight": 700});
    }
    const h = base + 24;
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.style.height = h + "px";
  }
  draw();
  new ResizeObserver(draw).observe(svg);
  const [march, april, reissue] = data.editions;
  const month = value => new Date(value + "-01T00:00:00Z").toLocaleDateString("en-GB",
    {month: "long", year: "numeric", timeZone: "UTC"});
  const release = new Date(data.bea.release + "T00:00:00Z").toLocaleDateString("en-GB",
    {day: "numeric", month: "long", year: "numeric", timeZone: "UTC"});
  const revised = data.bea.years[f.products.year][f.products.industries[0]] / 1000;
  const statePages = [f.products, f.three, f.proxy];
  await PV.methodology({page: "forty-billion", meta: {...data.meta,
    source: `Ohio Development Services Agency, ${month(data.report_edition)}. The ${month(march.edition)} and ${month(april.edition)} cluster documents cite it on PDF page ${march.claim_page}, the ${month(reissue.edition)} reissue on PDF page ${reissue.claim_page}.`,
    definition: `Industry code ${f.products.industries[0]} covers products. The employment count adds ${f.jobs.industries.slice(1).join(" and ")}. For ${f.proxy.year} manufacturing value added the report pairs ${f.proxy.industries.join(" with ")}, which includes synthetic fibers and omits custom compounding.`,
    method: `Printed pages ${data.jobs_prose.printed_page} and ${f.jobs.printed_page} (PDF ${data.jobs_prose.pdf_page} and ${f.jobs.pdf_page}) give the workplace and job counts. Printed pages ${statePages.map(r => r.printed_page).join(", ")} (PDF ${statePages.map(r => r.pdf_page).join(", ")}) give GDP and the two manufacturing value-added figures in chart order. The federal state GDP series in the release of ${release} gives $${revised.toFixed(2)} billion for Ohio products GDP in ${f.products.year}.`,
    limitations: "We did not verify the commercial market studies or the Ohio share, or assess the authors’ intent."
  }});
})();
