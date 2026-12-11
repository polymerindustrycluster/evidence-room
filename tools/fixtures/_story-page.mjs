/* A minimal story page that meets the standard (tools/standard.mjs), for the standard and
   pitch fixtures. Each option is one rule's lever; the defaults pass. */
export function storyPage({
  head = "<h1>The zone ships more plastics</h1>",
  stand = "In 2022 the zone shipped $16.4 billion of plastics and rubber.",
  above = 0,             // px of extra space between the standfirst and the first chart
  chartHeight = 240,
  key = {value: "4 in 5", shown: true},
  closer = true,
  plant = true,
} = {}) {
  const keyAttrs = !key || key.shown ? "" : ' style="display:none" aria-hidden="true"';
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{margin:0;font:16px/1.4 sans-serif}svg{display:block}</style></head><body><main>
<section class="hero">${head}<p class="stand">${stand}</p><div style="height:${above}px"></div>
<svg width="360" height="${chartHeight}" role="img"><title>A chart</title><rect width="360" height="${chartHeight}" fill="#0c6473"/></svg></section>
<section><div id="figs">${key ? `<div class="figv key"${keyAttrs}><div class="n">${key.value}</div><div class="k">a label</div></div>` : ""}</div></section>
${closer ? '<section class="closer"><p>The dollars leave; the tons do not.</p></section>' : ""}
${plant ? '<section class="pv-plant-band"><aside class="pv-plant"><h2>If you run a plant here</h2><ul><li>Price your freight by value.</li></ul></aside></section>' : ""}
</main></body></html>`;
}
