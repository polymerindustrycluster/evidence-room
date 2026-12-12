/* DOES THE SHARED TOOLTIP STAY ON SCREEN?
 *
 *   node tools/tooltip.mjs
 *
 * PV.showTip flipped a tip left of a tap near the right edge and never clamped it, so on a
 * phone a wide tip ran off the left edge and cut its digits (Laborshed 68.5% read 8.5%;
 * Astra UI/UX review, 11 December 2026). This loads the shared script into a blank page at
 * phone and desktop widths, shows a wide tip at each edge and corner, and fails on any tip
 * whose box leaves the viewport. The box alone passed a tip whose digits were moved off screen,
 * a hidden tip and one clipped to a strip (Astra refute of PR #101), so each tip must also be
 * shown and painted, and every value in it (.v) must show its digits wholly on screen and
 * inside any box that clips it. A clip-path fails: how much it hides cannot be measured.
 */
import {readFileSync} from "node:fs";
import {launch} from "./_browser.mjs";
import {installVisible} from "./_visible.mjs";

const SIZES = [[390, 844], [1440, 900]];
const TEXT = "<b>Laborshed, Summit County</b><br>Share commuting in <span class=v>68.5%</span> of 12,345 workers";
const b = await launch();
let bad = 0;
try {
  for (const [w, h] of SIZES) {
    const p = await b.newPage({viewport: {width: w, height: h}});
    await p.setContent(`<!doctype html><style>${readFileSync("_shared/pic-viz.css", "utf8")}</style><body><main></main></body>`);
    await p.addScriptTag({content: readFileSync("_shared/picviz.js", "utf8")});
    await p.evaluate(installVisible);
    for (const [x, y] of [[2, 2], [w / 2, h / 2], [w - 2, 2], [w - 2, h - 2], [2, h - 2], [w - 40, h / 2]]) {
      await p.evaluate(([x, y, t]) => PV.showTip(t, {clientX: x, clientY: y}), [x, y, TEXT]);
      await p.waitForTimeout(250);   // past any fade-in
      const r = await p.evaluate(() => {
        const V = globalThis.__vis, tip = document.querySelector(".pv-tip");
        if (tip && V.unknownClip(tip)) return {fault: "a clip-path on the tip hides an unknown part"};
        if (!tip || !V.shown(tip)) return {fault: "the tip is not shown"};
        const b = tip.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = innerHeight;
        if (b.left < 0 || b.top < 0 || b.right > vw || b.bottom > vh)
          return {fault: `tip box (${b.left.toFixed(1)}, ${b.top.toFixed(1)})-(${b.right.toFixed(1)}, ${b.bottom.toFixed(1)}) leaves the screen`};
        const vals = [...tip.querySelectorAll(".v")];
        if (!vals.length) return {fault: "no value (.v) in the tip"};
        for (const v of vals) {
          if (!V.text(v)) return {fault: `value "${v.textContent}" shows no digits`};
          const box = V.clipBox(v, true), rg = document.createRange(); rg.selectNodeContents(v);
          for (const q of rg.getClientRects())
            if (q.left < box.left - .5 || q.right > box.right + .5 || q.top < box.top - .5 || q.bottom > box.bottom + .5)
              return {fault: `value "${v.textContent}" runs (${q.left.toFixed(1)}, ${q.top.toFixed(1)})-(${q.right.toFixed(1)}, ${q.bottom.toFixed(1)}), outside the screen or its clipping box`};
        }
        return {};
      });
      if (r.fault) {
        bad++;
        console.log(`tooltip FAIL at ${w}x${h}, pointer ${Math.round(x)},${Math.round(y)}: ${r.fault}`);
      }
    }
    await p.close();
  }
} finally {
  await b.close();
}
console.log(bad ? `${bad} tooltip fault(s)` : "tooltip PASS: every tip and its digits on screen at 390 and 1440");
process.exitCode = bad ? 1 : 0;
