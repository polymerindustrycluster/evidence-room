/* Overlapping and out-of-frame marks, measured rather than eyeballed.
 *
 *   node tools/collide.mjs [names...]
 *
 * Three defects this catches, all of which have shipped at least once:
 *   1. TEXT OVER TEXT — two labels printing on each other. Timeline lanes, scatter labels
 *      near an axis caption, series ends colliding with tick labels.
 *   2. MARKS PAST THE PLOT — a bar row running into the axis because the chart's height
 *      formula forgot its own margins. `H = pad + rows * rowHeight` is the usual culprit:
 *      it has to be `m.t + rows * rowHeight + m.b`.
 *   3. INK OUTSIDE THE VIEWBOX — anything drawn where the SVG will clip or the page will
 *      have to absorb it.
 *
 * Overlaps under MIN_OVERLAP px are ignored, and text sitting on a filled <rect> painted
 * immediately before it is treated as deliberate — that is the backing-plate idiom.
 */
import {readdirSync} from "fs";
import {render, isMain} from "./_sweep.mjs";

/* ONE WIDTH IS NOT A TEST, AND THE INTERIOR IS NOT INTERPOLATION. This gate checked
   1440 only, so every collision found by hand during the 2026-08-28 rebuild was invisible
   to it: one chart collided at 390 and was clean at 1440, one was clean at both and
   collided at 560, and one had TWO separate collision zones (390-600 and 761-860) because
   the shared sheet collapses --measure below 760px, which makes a column get WIDER as the
   viewport narrows. Whether two labels overlap is a question about rendered string lengths
   against a column width that does not vary monotonically with the viewport, so the range
   has to be sampled. --sweep does that; the bare call keeps the fast 1440 check. */
export const SWEEP = [360, 390, 430, 480, 560, 640, 700, 768, 820, 900, 1024, 1180, 1280, 1440];

/* What the gate measures, run inside the rendered page. tools/_sweep.mjs renders each
   page x width once and hands the same page to this and to textsize's probe, so the
   14-width sweep is paid for once rather than twice (tools/sweeps.mjs). */
export function probe() {
    const MIN = 3;                                  // px of overlap worth reporting
    const out = {textOverText: [], pastAxis: [], outside: [], unseen: []};
    /* A CONVERTED PAGE WITH NOTHING TO PROBE FAILS (spec 161, 11.5). "pv-v2" is CONVERTED in
       tools/_mode.mjs, written out because the sweep evaluates this function without arguments. */
    if (document.body.classList.contains("pv-v2") && !document.querySelector(".chart svg"))
      out.unseen.push("converted page has no .chart svg, so no chart was probed");
    document.querySelectorAll(".chart svg").forEach((svg, si) => {
      // data-pv-plated marks a label drawn on its own backing rect — it covers what is
      // under it deliberately, which is the documented fix for a caption that must sit
      // over a point cloud. Excluded so it cannot mask a real collision.
      const texts = [...svg.querySelectorAll("text:not([data-pv-plated])")]
        .filter(t => t.textContent.trim());
      const boxes = texts.map(t => ({t, r: t.getBoundingClientRect(),
                                     s: t.textContent.trim().slice(0, 22)}));
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const A = boxes[i].r, B = boxes[j].r;
          const ox = Math.min(A.right, B.right) - Math.max(A.left, B.left);
          const oy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
          if (ox > MIN && oy > MIN)
            out.textOverText.push(`svg${si}: "${boxes[i].s}" x "${boxes[j].s}"`);
        }
      /* THE AXIS IDENTIFIES ITSELF. This used to take "the widest short horizontal
         line", keeping the first at that width — and frame() draws gridlines before the
         axis, at the same plot width, so it had always measured against the topmost
         GRIDLINE. Everything below the first gridline read as past the axis, which is how
         a label plate came to be reported as a bar crossing it. frame() now tags the real
         one; the old heuristic stays as a fallback for charts that draw their own axis,
         but takes the BOTTOM-most candidate rather than the first. */
      let axis = null;
      const tagged = svg.querySelector("line[data-pv-axis]");
      if (tagged) axis = tagged.getBoundingClientRect();
      else {
        /* THE AXIS IS IDENTIFIED BY ITS INK, not its position. Picking the widest line
           found the topmost gridline; picking the bottom-most found the LOWEST gridline,
           which on a diverging chart sits well under the zero line. Both were guesses
           about geometry. The axis is drawn in --pv-axis and the grid in --pv-grid, so
           the ink says which is which; position is only the tiebreak. */
        const AXIS_INK = "rgb(189, 183, 172)";
        let aw = 0;
        const cands = [...svg.querySelectorAll("line")]
          .map(l => ({bb: l.getBoundingClientRect(), ink: getComputedStyle(l).stroke}))
          .filter(c => c.bb.height < 3 && c.bb.width > 40);
        const inked = cands.filter(c => c.ink === AXIS_INK);
        (inked.length ? inked : cands).forEach(c => {
          if (c.bb.width > aw) { aw = c.bb.width; axis = c.bb; }
        });
      }
      /* A DIVERGING CHART'S AXIS IS ITS ZERO LINE, AND BARS ARE MEANT TO CROSS IT.
         The straddle test below assumes the axis is the floor of the plot. On a chart
         that diverges around zero it is the middle, and every negative bar is a
         "violation". The signature is unambiguous: a gridline drawn BELOW the axis means
         the plot continues past it, so the axis is not the floor. Skipping the test there
         costs nothing, because a bar overshooting the bottom of a diverging plot is
         caught by the out-of-frame check instead. Found when tagging the axis line made
         this check accurate for the first time and churn lit up at all fourteen widths. */
      const below = [...svg.querySelectorAll("line")].some(l => {
        const bb = l.getBoundingClientRect();
        return axis && bb.height < 3 && bb.width > 100 && bb.top > axis.bottom + 4;
      });
      if (axis && !below) {
        svg.querySelectorAll("rect").forEach(el => {
          const bb = el.getBoundingClientRect();
          if (!bb.height || bb.width < 2) return;
          if (getComputedStyle(el).fill === "rgba(0, 0, 0, 0)") return;  // hover targets
          if (bb.bottom > axis.bottom + 2 && bb.top < axis.top - 2)
            out.pastAxis.push(`svg${si}: bar crosses the axis by ` +
              Math.round(bb.bottom - axis.bottom) + "px");
        });
      }
      // A FILLED MARK PAINTED OVER A TICK LABEL. This is the common form of the
      // height-arithmetic bug: the rows do not cross the axis LINE, they just run down
      // into the space where the tick labels live, so testing against the line misses it.
      const ticks = [...svg.querySelectorAll("text.pv-tick")]
        .map(t => ({r: t.getBoundingClientRect(), s: t.textContent.trim()}));
      svg.querySelectorAll("rect").forEach(el => {
        const bb = el.getBoundingClientRect();
        if (!bb.height || bb.width < 6) return;
        if (getComputedStyle(el).fill === "rgba(0, 0, 0, 0)") return;
        ticks.forEach(tk => {
          const ox = Math.min(bb.right, tk.r.right) - Math.max(bb.left, tk.r.left);
          const oy = Math.min(bb.bottom, tk.r.bottom) - Math.max(bb.top, tk.r.top);
          if (ox > MIN && oy > MIN)
            out.pastAxis.push(`svg${si}: a filled mark covers tick "${tk.s}"`);
        });
      });

      const vb = svg.getBoundingClientRect();
      [...svg.querySelectorAll("text,rect,circle,path")].forEach(el => {
        const bb = el.getBoundingClientRect();
        if (!bb.width && !bb.height) return;
        if (bb.bottom > vb.bottom + 4 || bb.top < vb.top - 4)
          out.outside.push(`svg${si}: ${el.tagName} outside the box vertically`);
      });
      /* HORIZONTALLY, THE TEST IS THE PAGE COLUMN, NOT THE SVG BOX. The header above has
         always claimed to catch ink outside the viewBox; it only ever looked up and down,
         and two agents found the same escape independently on 2026-08-28 (a right-anchored
         award name starting at x=-19.5, an annotation ending 30 units past a 1100-unit
         box). Measuring against the SVG flags 30 combinations, but 24 of them are the
         ordinary idiom of a last tick label centred on the end of its axis, which
         overhangs by half its width into a 32px gutter and harms nothing. Ink outside the
         WRAP is the real defect: that is past the page column, into the margin, and it is
         what the header meant. */
      /* ...EXCEPT where the chart deliberately pans. Between 761 and 1099 the shared
         sheet gives charts a 980px minimum inside an overflow-x:auto container, so ink
         beyond the column is the pan idiom working as designed, not a spill. Testing
         against the wrap without this exemption flagged six pages in that band on its
         first run. A scrollable container is the signal. */
      const box = svg.closest(".chart");
      const pans = box && box.scrollWidth > box.clientWidth + 1;
      /* CLIPPED INK, which no check here covered and which eyes found first. A row label
         right-anchored at m.l - 10 can sit a few units left of the svg's own box. That is
         invisible while nothing clips it, because overflow:visible paints it into the
         gutter. Put the same chart in an overflow-x:auto container and those units are
         GONE, and unlike ink past the right edge they cannot be scrolled to: scrolling
         right moves content further left. Three pixels is the left stem of a capital, so
         "North Carolina" rendered as "Vorth Carolina" on a 900px screen and every gate
         passed. Only the left edge is unreachable, so only the left edge is tested. */
      if (pans) {
        const cb = box.getBoundingClientRect();
        svg.querySelectorAll("text,rect,circle").forEach(el => {
          const bb = el.getBoundingClientRect();
          if (!bb.width && !bb.height) return;
          if (bb.left < cb.left - 0.5) out.outside.push(
            `svg${si}: <${el.tagName}> "${(el.textContent || "").trim().slice(0, 22)}" ` +
            `clipped ${Math.round(cb.left - bb.left)}px off its left edge, unreachable`);
        });
      }
      const wrap = pans ? null : svg.closest(".wrap");
      if (wrap) {
        const wb = wrap.getBoundingClientRect();
        [...svg.querySelectorAll("text,rect,circle")].forEach(el => {
          const bb = el.getBoundingClientRect();
          if (!bb.width && !bb.height) return;
          const over = Math.max(bb.right - wb.right, wb.left - bb.left);
          if (over > 1) out.outside.push(
            `svg${si}: <${el.tagName}> "${(el.textContent || "").trim().slice(0, 24)}" ` +
            `${Math.round(over)}px past the page column`);
        });
      }
    });
    const uniq = a => [...new Set(a)];
    return {textOverText: uniq(out.textOverText), pastAxis: uniq(out.pastAxis),
            outside: uniq(out.outside), unseen: out.unseen};
}

/* One page's verdict from its per-width results, in the lines this gate has always
   printed. Returns them rather than printing so the combined sweep can file them under
   this gate's name. */
export function report(n, results, sweep) {
 const lines = [], found = [];
 const WIDTHS = results.map(x => x.W);
 for (const {W, r} of results) {
  const issues = [];
  if (r.pastAxis.length) issues.push(`${r.pastAxis.length} past-axis`);
  if (r.textOverText.length) issues.push(`${r.textOverText.length} text-collisions`);
  if (r.outside.length) issues.push(`${r.outside.length} outside-box`);
  if (r.unseen?.length) issues.push("nothing probed");
  if (issues.length) {
    const all = [...(r.unseen || []), ...r.pastAxis, ...r.textOverText, ...r.outside];
    found.push({W, issues, detail: all.slice(0, 12), elided: Math.max(0, all.length - 12)});
  }
  if (!sweep) {
    lines.push(`${n.padEnd(18)} ${issues.length ? "FAIL  " + issues.join(", ") : "OK"}`);
    [...(r.unseen || []), ...r.pastAxis, ...r.textOverText, ...r.outside].forEach(m => lines.push("      " + m));
  }
 }
 if (sweep) {
   lines.push(`${n.padEnd(18)} ${found.length
     ? `FAIL  ${found.length}/${WIDTHS.length} widths: ` +
       found.map(f => f.W).join(", ")
     : `OK    clean at all ${WIDTHS.length} widths`}`);
   /* Every finding at the narrowest failing width, in full. Printing three per width
      handed one agent 4 of this page's 12 collisions, because the first chart's filled
      the quota before the second was reached, and a list that silently truncates is a
      list that gets half-fixed. Remaining widths are summarised by count. */
   const worst = found[0];
   if (worst) {
     worst.detail.forEach(m => lines.push(`      @${worst.W} ${m}`));
     if (worst.elided) lines.push(`      @${worst.W} ...and ${worst.elided} more`);
     found.slice(1).forEach(f => lines.push(`      @${f.W} ${f.issues.join(", ")}`));
   }
 }
 return {bad: found.length > 0, lines};
}

export const verdict = bad => bad ? `\n${bad} artifact(s) with overlapping or out-of-frame marks`
                                  : "\nno collisions";

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const sweep = args.includes("--sweep");
  const names = args.filter(a => !a.startsWith("--"));
  const list = names.length ? names
    : readdirSync("dist").filter(f => f.endsWith(".html")).map(f => f.slice(0, -5));
  let bad = 0;
  await render(list, sweep ? SWEEP : [1440], {collide: probe}, (n, per) => {
    const v = report(n, per.collide, sweep);
    if (v.bad) bad++;
    v.lines.forEach(l => console.log(l));
  });
  console.log(verdict(bad));
  process.exit(bad ? 1 : 0);
}
