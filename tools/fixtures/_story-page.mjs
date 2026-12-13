/* A minimal story page that meets the standard (tools/standard.mjs), for the standard and
   pitch fixtures. Each option is one rule's lever; the defaults pass. */
/* bars that fill the chart's height but not its width, so they are data marks and not a backdrop */
const marks = (kind, h) => ({
  grid: `<path d="M20 0V${h}H360" fill="none" stroke="#333" stroke-width="1"/>` +
    [40, 80, 120].map(y => `<line x1="20" x2="360" y1="${y}" y2="${y}" stroke="#ccc"/>`).join(""),
  transparent: `<rect x="20" width="100" height="${h}" fill="transparent"/><rect x="140" width="100" height="${h}" fill="none" pointer-events="all"/>`,
  nostroke: `<path d="M20 ${h - 10}L340 10" fill="none"/>`,
})[kind] ?? (kind ? `<rect x="20" width="100" height="${h}" fill="#0c6473"/><rect x="140" y="${h / 3}" width="100" height="${h * 2 / 3}" fill="#0c6473"/>` : "");

export function storyPage({
  head = "<h1>The zone ships more plastics</h1>",
  stand = "In 2022 the zone shipped $16.4 billion of plastics and rubber.",
  stands = 1,            // how many standfirst paragraphs
  above = 0,             // px of extra space between the standfirst and the first chart
  chartHeight = 240,
  chartStyle = "",       // extra CSS on the chart's svg
  chartMarks = true,     // false: draws nothing; "grid": only axes and gridlines; "transparent": only
                         // unpainted hit targets; "nostroke": only a line with no stroke
  wrapStyle = "",        // CSS on a div around the chart
  decoy = false,         // an empty svg, big enough to count, before the chart
  htmlChart = null,      // "tagged": the chart is HTML bars marked data-chart; "untagged": the same bars unmarked
  key = {value: "4 in 5", shown: true},   // null: no key figure tile
  tile = null,           // a second number tile (not the key figure), shown
  closer = "The dollars leave; the tons do not.",   // null: no closer
  closerStyle = "",      // CSS on the closer's lead
  standStyle = "",       // CSS on the standfirst
  tileStyle = "",        // CSS on the key figure tile's number
  plant = true,
  plantStyle = "",
  plantHeadStyle = "",   // CSS on the plant box's heading
  plantItemStyle = "",   // CSS on the plant box's item
  plantFirst = false,    // the plant box before the closer
} = {}) {
  const box = plant ? `<section class="pv-plant-band"><aside class="pv-plant" style="${plantStyle}"><h2 style="${plantHeadStyle}">If you run a plant here</h2><ul><li style="${plantItemStyle}">Price your freight by value.</li></ul></aside></section>` : "";
  const end = closer === null ? "" : `<section class="closer"><p style="${closerStyle}">${closer}</p></section>`;
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{margin:0;font:16px/1.4 sans-serif}svg{display:block}.hero{position:relative}</style></head><body><main>
<section class="hero">${head}${`<p class="stand" style="${standStyle}">${stand}</p>`.repeat(stands)}<div style="height:${above}px"></div>
${decoy ? '<svg width="360" height="120"></svg>' : ""}<div style="${wrapStyle}">${htmlChart ? `<div${htmlChart === "tagged" ? " data-chart" : ""} role="group" aria-label="A chart" style="width:360px;height:${chartHeight}px">` +
  [60, 35, 90].map(w => `<div style="width:${w}%;height:30px;margin:0 0 20px;background:#0c6473"></div>`).join("") + "</div>"
  : `<svg width="360" height="${chartHeight}" style="${chartStyle}" role="img"><title>A chart</title>${marks(chartMarks, chartHeight)}</svg>`}</div></section>
<section><div id="figs">${key ? `<div class="figv key"${key.shown ? "" : ' style="display:none"'}><div class="n" style="${tileStyle}">${key.value}</div><div class="k">a label</div></div>` : ""}${tile ? `<div class="figv"><div class="n">${tile}</div><div class="k">another</div></div>` : ""}</div></section>
${plantFirst ? box + end : end + box}
</main></body></html>`;
}
