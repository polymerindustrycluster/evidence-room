(async () => {
"use strict";
const d = await PV.data("defense-awards.json");
const pct = n => n.toFixed(1) + "%";
const count = n => n.toLocaleString("en-US");
function chart(id, draw) {
  const svg = document.getElementById(id);
  const g = PV.el("g", {}, svg);
  const resize = () => {
    const w = svg.clientWidth;
    svg.setAttribute("viewBox", "0 0 " + w + " " + svg.clientHeight);
    g.replaceChildren();
    draw(g, w);
  };
  resize();
  new ResizeObserver(resize).observe(svg);
}
chart("lead", (g, w) => {
  [["Award counts", "share"], ["Award dollars", "dollar_share"]].forEach(([label, key], i) => {
    const top = 14 + i*78;
    PV.txt(g, label, {x: 0, y: top, "font-weight":"bold"});
    for (const [j, [name, row]] of [["Ohio", d.ohio], ["US", d.us]].entries()) {
      const y = top + 23 + j*22;
      PV.txt(g, name, {x: 0, y});
      const len = (w-97)*row[key]/100;
      PV.el("rect", {x:40, y:y-9, height:9, width:len, fill:j ? "#5f6663" : "#0c6473"}, g);
      PV.txt(g, pct(row[key]), {x:47+len, y});
    }
  });
});
PV.figures([["key", pct(d.ohio.share), "of Ohio awards came from Defense", "US share: " + pct(d.us.share), {scope:"defense-share"}]]);
function dots(id, rows, max) {
  const title = document.getElementById(id + "-t");
  title.textContent += ". " + rows.map(r => r.label + " " + r.unit).join(". ");
  chart(id, (g, w) => {
    rows.forEach(({label, value, unit}, i) => {
      const y = 16+i*(id === "annual" ? 29 : 24);
      const left = id === "annual" ? 45 : 110;
      const right = w-64;
      const ohio = label === "Ohio" || label === "Polymer-matched";
      PV.txt(g, label, {x:0, y, "font-weight":ohio ? "bold" : "normal"});
      PV.el("line", {x1:left, x2:right, y1:y-4, y2:y-4, stroke:"#ddd9d2"}, g);
      PV.el("circle", {cx:left+(right-left)*value/max, cy:y-4, r:ohio ? 6 : 4, fill:ohio ? "#0c6473" : "#5f6663"}, g);
      PV.txt(g, unit, {x:w-1, y, "text-anchor":"end", "font-weight":ohio ? "bold" : "normal"});
    });
  });
}
dots("annual", Object.entries(d.years).map(([label,r]) => ({label, value:r.gap, unit:r.gap.toFixed(1)+" pts"})), 25);
dots("polychart", [
  {label:"Polymer-matched", value:100*d.polymer.defense/d.polymer.rows, unit:Math.round(100*d.polymer.defense/d.polymer.rows)+"%"},
  {label:"All Ohio awards", value:d.ohio.share, unit:Math.round(d.ohio.share)+"%"}], 100);
dots("states", d.states.map(r => ({label:r.name, value:r.share, unit:pct(r.share)})), 100);
await PV.methodology({page:"defense-awards",meta:{...d.meta,
  definition:"We counted one row per award in the Small Business Innovation Research (SBIR) and Small Business Technology Transfer (STTR) programs, all phases. The state is the firm’s recorded address. Work may take place elsewhere. Each row names one awarding department.",
  method:"We pooled the award years shown. The national share includes Ohio, DC and territories. The state ranking excludes DC and territories. We grouped Ohio firms by hashed names after converting letters to lowercase and replacing punctuation and spaces with single spaces.",
  bases:"The award file contained " + count(d.file_rows) + " rows. We excluded " + d.excluded_year + " because the file held only " + d.excluded_2024 + " rows for that year. Compared with the SBA directory, the file counts differed by " +
    Object.entries(d.years).map(([year,r]) => (r.difference>0?"+":"−")+Math.abs(r.difference)+" in "+year).join(", ")+".",
  source:d.meta.source + " Dollar shares use the award amount as recorded.",
  limitations:"The file gives no application counts, win rates or reason for the Ohio gap. The polymer screen matches whole words for polymer, polymerization, copolymer, thermoplastic, thermoset, elastomer, polyethylene, polypropylene, polyurethane, polystyrene and epoxy, including listed plurals, polymeric and elastomeric. The exact " + d.polymer.confidence + "% binomial interval for the matched Ohio share is " +
    d.polymer.interval.map(Math.round).join("–") + "%."}});
})();
