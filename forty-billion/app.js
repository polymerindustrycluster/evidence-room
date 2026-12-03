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
  const svg = document.querySelector("#amounts");
  const marks = PV.el("g", {}, svg);
  const labels = bars.map(([row, name, suffix]) =>
    (row.year || "Undated") + " · " + name + " · $" + row.value + suffix + "B");
  document.querySelector("#amounts-desc").textContent = labels.join(". ");
  function draw() {
    const width = svg.clientWidth;
    svg.setAttribute("viewBox", "0 0 " + width + " 223");
    marks.replaceChildren();
    bars.forEach(([row], i) => {
      const y = 17 + 41 * i + (row === f.revenue ? 14 : 0);
      PV.txt(marks, labels[i], {x: 1, y});
      PV.el("rect", {x: 1, y: y + 6, width: (width - 2) * row.value / 45,
        height: 9, fill: row === f.revenue ? "#ffffff" : "#70d5dd"}, marks);
    });
  }
  draw();
  new ResizeObserver(draw).observe(svg);
  PV.figures([["key", "$" + f.products.value + "B", "Ohio GDP from plastics and rubber products",
    "Current dollars in the cited state report", {scope: "state-gdp"}]]);
  await PV.methodology({page: "forty-billion", meta: {...data.meta,
    source: "Ohio Development Services Agency, June 2019. The March and April 2022 cluster documents cite it on PDF page 12. The April 2023 reissue repeats the citation on PDF page 13.",
    definition: "Industry code 326 covers products. The employment count adds 32521 and 325991. For 2016 manufacturing value added the report pairs 326 with 3252, which includes synthetic fibers and omits custom compounding.",
    method: "We checked the report’s Ohio columns and their units. Printed pages 24 and 75 (PDF 31 and 82) give the workplace and job counts. Printed pages 81, 20 and 83 (PDF 88, 27 and 90) give GDP and the two manufacturing value-added figures. We use the amounts as printed. The federal state GDP series (SAGDP2) in the release of 9 April 2026 gives $5.65 billion for Ohio products GDP in 2017.",
    limitations: "We did not verify the commercial market studies or the Ohio share, assess the authors’ intent, or estimate present-day polymer GDP."
  }});
})();
