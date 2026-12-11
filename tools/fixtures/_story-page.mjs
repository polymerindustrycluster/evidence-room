/* A minimal story page that meets the standard (tools/standard.mjs), for the standard and
   pitch fixtures. Each option is one rule's lever; the defaults pass. */
export function storyPage({
  head = "<h1>The zone ships more plastics</h1>",
  stand = "In 2022 the zone shipped $16.4 billion of plastics and rubber.",
  stands = 1,            // how many standfirst paragraphs
  above = 0,             // px of extra space between the standfirst and the first chart
  chartHeight = 240,
  chartStyle = "",       // extra CSS on the chart's svg
  chartMarks = true,     // false: the chart draws nothing
  wrapStyle = "",        // CSS on a div around the chart
  decoy = false,         // an empty svg, big enough to count, before the chart
  key = {value: "4 in 5", shown: true},   // null: no key figure tile
  tile = null,           // a second number tile (not the key figure), shown
  closer = "The dollars leave; the tons do not.",   // null: no closer
  plant = true,
  plantStyle = "",
  plantFirst = false,    // the plant box before the closer
} = {}) {
  const box = plant ? `<section class="pv-plant-band"><aside class="pv-plant" style="${plantStyle}"><h2>If you run a plant here</h2><ul><li>Price your freight by value.</li></ul></aside></section>` : "";
  const end = closer === null ? "" : `<section class="closer"><p>${closer}</p></section>`;
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{margin:0;font:16px/1.4 sans-serif}svg{display:block}.hero{position:relative}</style></head><body><main>
<section class="hero">${head}${`<p class="stand">${stand}</p>`.repeat(stands)}<div style="height:${above}px"></div>
${decoy ? '<svg width="360" height="120"></svg>' : ""}<div style="${wrapStyle}"><svg width="360" height="${chartHeight}" style="${chartStyle}" role="img"><title>A chart</title>${chartMarks ? `<rect width="360" height="${chartHeight}" fill="#0c6473"/>` : ""}</svg></div></section>
<section><div id="figs">${key ? `<div class="figv key"${key.shown ? "" : ' style="display:none"'}><div class="n">${key.value}</div><div class="k">a label</div></div>` : ""}${tile ? `<div class="figv"><div class="n">${tile}</div><div class="k">another</div></div>` : ""}</div></section>
${plantFirst ? box + end : end + box}
</main></body></html>`;
}
