(async () => {
  "use strict";
  const data = await PV.data("forty-billion.json");
  const f = data.figures;
  const bars = [
    [f.claim, "Claimed GDP", "+"],
    [f.products, "GDP, products", ""],
    [f.three, "Manufacturing value added", ""],
    [f.proxy, "Manufacturing value added", ""],
    [f.revenue, "Separate revenue estimate", ""]
  ];
  const scope = new Map([
    [f.three, f.three.scope],
    [f.proxy, "Products, broader resins and synthetics"]
  ]);
  const svg = document.querySelector("#amounts");
  const marks = PV.el("g", {}, svg);
  const labels = bars.map(([row, name, suffix]) =>
    (row.year || "Undated") + " · " + name + " · $" + row.value + suffix + "B");
  document.querySelector("#amounts-desc").textContent = bars.map(([row], i) =>
    [labels[i], scope.get(row)].filter(Boolean).join(". ")).join(". ");
  function draw() {
    const width = svg.clientWidth;
    let height = 255;
    marks.replaceChildren();
    let y = 17;
    bars.forEach(([row], i) => {
      if (row === f.revenue) y += 14;
      PV.txt(marks, labels[i], {x: 1, y});
      if (scope.has(row)) {
        y += 16;
        const label = scope.get(row);
        const line = PV.txt(marks, label, {x: 1, y});
        if (line.getComputedTextLength() > width - 2) {
          const at = label.lastIndexOf(" and ");
          line.textContent = label.slice(0, at);
          y += 16;
          height += 16;
          PV.txt(marks, label.slice(at + 1), {x: 1, y});
        }
      }
      PV.el("rect", {x: 1, y: y + 6, width: (width - 2) * row.value / 45,
        height: 9, fill: row === f.revenue || row === f.claim ? "#5f6663" : "#0c6473"}, marks);
      y += 41;
    });
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.style.height = height + "px";
  }
  draw();
  new ResizeObserver(draw).observe(svg);
  PV.figures([["key", "$" + f.products.value + "B", "Ohio GDP from plastics and rubber products",
    "Current dollars in the cited state report", {scope: "state-gdp"}]]);
  const [march, april, reissue] = data.editions;
  const month = value => new Date(value + "-01T00:00:00Z").toLocaleDateString("en-GB",
    {month: "long", year: "numeric", timeZone: "UTC"});
  const release = new Date(data.bea.release + "T00:00:00Z").toLocaleDateString("en-GB",
    {day: "numeric", month: "long", year: "numeric", timeZone: "UTC"});
  const revised = data.bea.years[f.products.year][f.products.industries[0]] / 1000;
  const statePages = [f.products, f.three, f.proxy];
  await PV.methodology({page: "forty-billion", meta: {...data.meta,
    source: `Ohio Development Services Agency, ${month(data.report_edition)}. The ${month(march.edition)} and ${month(april.edition)} cluster documents cite it on PDF page ${march.claim_page}. The ${month(reissue.edition)} reissue repeats the citation on PDF page ${reissue.claim_page}.`,
    definition: `Industry code ${f.products.industries[0]} covers products. The employment count adds ${f.jobs.industries.slice(1).join(" and ")}. For ${f.proxy.year} manufacturing value added the report pairs ${f.proxy.industries.join(" with ")}, which includes synthetic fibers and omits custom compounding.`,
    method: `We checked the report’s Ohio columns and units. Printed pages ${data.jobs_prose.printed_page} and ${f.jobs.printed_page} (PDF ${data.jobs_prose.pdf_page} and ${f.jobs.pdf_page}) give the workplace and job counts. Printed pages ${statePages.map(r => r.printed_page).join(", ")} (PDF ${statePages.map(r => r.pdf_page).join(", ")}) give GDP and the two manufacturing value-added figures in chart order. The federal state GDP series in the release of ${release} gives $${revised.toFixed(2)} billion for Ohio products GDP in ${f.products.year}.`,
    limitations: "We did not verify the commercial market studies or the Ohio share, assess the authors’ intent, or estimate present-day polymer GDP."
  }});
})();
