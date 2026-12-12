/* DOES THE SHARED TOOLTIP STAY ON SCREEN?
 *
 *   node tools/tooltip.mjs
 *
 * PV.showTip flipped a tip left of a tap near the right edge and never clamped it, so on a
 * phone a wide tip ran off the left edge and cut its digits (Laborshed 68.5% read 8.5%;
 * Astra UI/UX review, 11 December 2026). This loads the shared script into a blank page at
 * phone and desktop widths, shows a wide tip at each edge and corner, and fails on any tip
 * whose box leaves the viewport.
 */
import {readFileSync} from "node:fs";
import {launch} from "./_browser.mjs";

const SIZES = [[390, 844], [1440, 900]];
const TEXT = "<b>Laborshed, Summit County</b><br>Share commuting in <span class=v>68.5%</span> of 12,345 workers";
const b = await launch();
let bad = 0;
try {
  for (const [w, h] of SIZES) {
    const p = await b.newPage({viewport: {width: w, height: h}});
    await p.setContent(`<!doctype html><style>${readFileSync("_shared/pic-viz.css", "utf8")}</style><body><main></main></body>`);
    await p.addScriptTag({content: readFileSync("_shared/picviz.js", "utf8")});
    for (const [x, y] of [[2, 2], [w / 2, h / 2], [w - 2, 2], [w - 2, h - 2], [2, h - 2], [w - 40, h / 2]]) {
      const r = await p.evaluate(([x, y, t]) => {
        PV.showTip(t, {clientX: x, clientY: y});
        const r = document.querySelector(".pv-tip").getBoundingClientRect();
        return {l: r.left, t: r.top, r: r.right, b: r.bottom, vw: document.documentElement.clientWidth, vh: innerHeight};
      }, [x, y, TEXT]);
      if (r.l < 0 || r.t < 0 || r.r > r.vw || r.b > r.vh) {
        bad++;
        console.log(`tooltip FAIL at ${w}x${h}, pointer ${Math.round(x)},${Math.round(y)}: tip clipped ` +
          `(${r.l.toFixed(1)}, ${r.t.toFixed(1)})–(${r.r.toFixed(1)}, ${r.b.toFixed(1)})`);
      }
    }
    await p.close();
  }
} finally {
  await b.close();
}
console.log(bad ? `${bad} clipped tooltip(s)` : "tooltip PASS: every tip inside the viewport at 390 and 1440");
process.exitCode = bad ? 1 : 0;
