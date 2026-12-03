(async () => {
"use strict";
const d = await PV.data("defense-awards.json");
const pct = n => n.toFixed(1) + "%";
const count = n => n.toLocaleString("en-US");
const set = (id, text) => { document.getElementById(id).textContent = text; };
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
      PV.el("rect", {x:40, y:y-9, height:9, width:len, fill:j ? "#ffffff" : "#70d5dd"}, g);
      PV.txt(g, pct(row[key]), {x:47+len, y});
    }
  });
});
set("totals", "Defense made " + count(d.ohio.defense) + " of " + count(d.ohio.rows) +
  " awards to Ohio firms and " + count(d.us.defense) + " of " + count(d.us.rows) + " nationwide. In Ohio it awarded $" +
  (d.ohio.defense_dollars/1e6).toFixed(1) + " million of $" + (d.ohio.dollars/1e6).toFixed(1) +
  " million. Nationally it awarded $" + (d.us.defense_dollars/1e9).toFixed(2) + " billion of $" + (d.us.dollars/1e9).toFixed(2) + " billion.");
PV.figures([["key", pct(d.ohio.share), "of Ohio awards came from Defense", "US share: " + pct(d.us.share), {scope:"defense-share"}]]);
function dots(id, rows, max) {
  const title = document.getElementById(id + "-t");
  title.textContent += ". " + rows.map(r => r.label + " " + r.unit).join(". ");
  chart(id, (g, w) => {
    rows.forEach(({label, value, unit}, i) => {
      const y = 16+i*(id === "annual" ? 29 : 24);
      const left = id === "annual" ? 45 : 110;
      const right = w-64;
      const ohio = label === "Ohio";
      PV.txt(g, label, {x:0, y, "font-weight":ohio ? "bold" : "normal"});
      PV.el("line", {x1:left, x2:right, y1:y-4, y2:y-4, stroke:"#c9cfcd"}, g);
      PV.el("circle", {cx:left+(right-left)*value/max, cy:y-4, r:ohio ? 6 : 4, fill:ohio ? "#0c6473" : "#5f6663"}, g);
      PV.txt(g, unit, {x:w-1, y, "text-anchor":"end", "font-weight":ohio ? "bold" : "normal"});
    });
  });
}
dots("annual", Object.entries(d.years).map(([label,r]) => ({label, value:r.gap, unit:r.gap.toFixed(1)+" pts"})), 25);
set("trimmed", "Set aside Ohio’s five firms with the most awards, and " + d.trimmed.removed +
  " awards drop out. Defense still made " + pct(d.trimmed.share) + " of the remaining awards, " + d.trimmed.gap.toFixed(1) + " percentage points above the full US share.");
const names = {AL:"Alabama", VA:"Virginia", OH:"Ohio", FL:"Florida", NM:"New Mexico", TX:"Texas", MA:"Massachusetts",
  NH:"New Hampshire", NJ:"New Jersey", CO:"Colorado", IN:"Indiana", CA:"California", MD:"Maryland", MI:"Michigan",
  PA:"Pennsylvania", GA:"Georgia", AZ:"Arizona", UT:"Utah", TN:"Tennessee", CT:"Connecticut", NY:"New York",
  NC:"North Carolina", IL:"Illinois", WA:"Washington", OR:"Oregon", MN:"Minnesota"};
dots("states", d.states.map(r => ({label:names[r.code] || r.code, value:r.share, unit:pct(r.share)})), 100);
set("ranks", "Ohio ranked third among these " + d.states.length + " states. It also ranked third with the cutoff at 100 or 500 awards.");
set("polymer", "Defense made " + d.polymer.defense + " of the " + d.polymer.rows +
  " Ohio awards whose title or abstract matched the polymer word list (" + Math.round(100*d.polymer.defense/d.polymer.rows) +
  "%). Across all fields, it made " + count(d.ohio.defense) + " of " + count(d.ohio.rows) + " Ohio awards (" + Math.round(d.ohio.share) + "%).");
set("redactions", "For " + d.redacted.us + " Defense awards nationwide, including " + d.redacted.ohio +
  " in Ohio, the abstract held only a redaction marker. Only the title could match.");
await PV.methodology({page:"defense-awards",meta:{...d.meta,
  definition:"We counted one row per award in the Small Business Innovation Research (SBIR) and Small Business Technology Transfer (STTR) programs, all phases. The state is the firm’s recorded address. Work may take place elsewhere. Each row names one awarding department.",
  method:"We pooled award years 2020–23. The national share includes Ohio, DC and territories. The state ranking excludes DC and territories. We grouped Ohio firms by hashed names after converting letters to lowercase and replacing punctuation and spaces with single spaces.",
  bases:"The award file contained " + count(d.file_rows) + " rows. We excluded 2024 because the file held only " + d.excluded_2024 + " rows for that year. Compared with the SBA directory, the file counts differed by " +
    Object.entries(d.years).map(([year,r]) => (r.difference>0?"+":"−")+Math.abs(r.difference)+" in "+year).join(", ")+".",
  source:"US Small Business Administration award file and award directory, retrieved 2 December 2026. Dollar shares use the award amount as recorded.",
  limitations:"The file gives no application counts, win rates or reason for the Ohio gap. The polymer screen matches whole words for polymer, polymerization, copolymer, thermoplastic, thermoset, elastomer, polyethylene, polypropylene, polyurethane, polystyrene and epoxy, including listed plurals, polymeric and elastomeric. The exact 95% binomial interval for the matched Ohio share is " +
    d.polymer.interval.map(Math.round).join("–") + "%."}});
})();
