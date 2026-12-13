/* THE STANDARD: what every story with a completed pitch must show (owner, 11 December 2026).
 *
 *   node tools/standard.mjs [names...]
 *
 * A story leaves _data/pitch-pending.json only by passing this; tools/pitch.mjs runs it on
 * every roster story (tools/_roster.mjs) that is off the list. With no names it checks those
 * stories; a page in OUTSIDE_STANDARD (tools/_roster.mjs) is reported and skipped; a named pending page is reported and not held to it (pending pages keep their own
 * budget.json rows). Each bundle is loaded fresh in Chromium at 390x844, read once ready,
 * never scrolled. Words and marks count only where the reader sees them (tools/_visible.mjs).
 * A page fails:
 *   closer      no visible section.closer whose lead shows words other than the h1
 *   plant       no visible "If you run a plant here" box (.pv-plant: that heading, one to three
 *               items, each showing words) directly after the closer
 *   standfirst  not exactly one main .hero .stand showing words, or over 35 visible words
 *               (tools/_words.mjs on tools/_visible.mjs's text, the count tools/budget.mjs uses)
 *   first chart the first SVG over 200 by 80 outside the masthead (tools/coldopen.mjs's test),
 *               or the first element marked data-chart of that size (an explicit opt-in for a
 *               chart drawn in HTML, such as chain's phone bars; a bare role=group does not count,
 *               or a filter group would pass as a chart; its marks are descendants with a painted
 *               background), is not in the opening, or the first screen shows less than 200 px of its
 *               content box, or less than all of it when it is shorter, clipped by the screen
 *               and by any ancestor that clips, or no painted data mark inside that part
 *               (axes, gridlines, hit targets and backdrops do not count; a clip-path fails). The
 *               controller's reading of the owner's rule: a chart is not stretched to pass
 *   key figure  shown as a tile although the standfirst states it, kept in the data although
 *               the standfirst does not, or both or neither (tools/_keyfigure.mjs)
 * It fails closed: a page it cannot load or measure fails. It does not judge whether the
 * standfirst keeps the claim's limits, the closer answers the question, or the plant point is
 * useful: the review does.
 */
import {readFileSync, existsSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {launch} from "./_browser.mjs";
import {gotoReady} from "./_ready.mjs";
import {readTiles, dataKey, keyFaults} from "./_keyfigure.mjs";
import {countWords} from "./_words.mjs";
import {roster, OUTSIDE_STANDARD} from "./_roster.mjs";
import {installVisible} from "./_visible.mjs";

export const STANDFIRST_MAX = 35, CHART_MIN = 200, VIEW = {width: 390, height: 844};

function inspect() {
  const V = globalThis.__vis, text = e => V.text(e), shown = V.shown;
  const h1 = text(document.querySelector("main h1")).toLowerCase();

  const closers = [...document.querySelectorAll("main section.closer")].filter(shown);
  const closer = closers[0] || null;
  const lead = closer ? text(closer.querySelector("p") || closer).toLowerCase() : "";
  let next = closer?.nextElementSibling;
  while (next && next.matches("script, noscript, style")) next = next.nextElementSibling;
  const box = next ? (next.matches(".pv-plant") ? next : next.querySelector(":scope > .wrap > .pv-plant, :scope > .pv-plant")) : null;
  const lis = box ? [...box.querySelectorAll("li")] : [];
  const plant = {
    any: [...document.querySelectorAll(".pv-plant")].some(shown),
    next: !!box && shown(box),
    head: !!box && /^If you run a plant here$/i.test(text(box.querySelector("h2"))),
    items: lis.length,
    blank: lis.map((li, i) => text(li) ? 0 : i + 1).filter(Boolean),
  };

  const stand = [...document.querySelectorAll("main .hero .stand")].filter(s => text(s));
  const standText = stand.length === 1 ? text(stand[0]) : null;

  /* the first chart of tools/coldopen.mjs, or an HTML chart that opts in with data-chart,
     measured as the reader sees it */
  const c = [...document.querySelectorAll("svg, [data-chart]")].find(s => {
    const b = s.getBoundingClientRect();
    return b.width > 200 && b.height > 80 && !s.closest(".mast");
  });
  let chart = null;
  if (c) {
    const b = c.getBoundingClientRect(), cs = getComputedStyle(c), px = V.px;
    const content = {top: b.top + px(cs.borderTopWidth) + px(cs.paddingTop),
      bottom: b.bottom - px(cs.borderBottomWidth) - px(cs.paddingBottom),
      left: b.left + px(cs.borderLeftWidth) + px(cs.paddingLeft),
      right: b.right - px(cs.borderRightWidth) - px(cs.paddingRight)};
    const clip = V.clipBox(c, true);
    const seen = {top: Math.max(content.top, clip.top), bottom: Math.min(content.bottom, clip.bottom),
      left: Math.max(content.left, clip.left), right: Math.min(content.right, clip.right)};
    const seenH = seen.right > seen.left ? Math.max(0, seen.bottom - seen.top) : 0;
    /* A DATA MARK, PAINTED, IN THE PART ON SCREEN. Not an axis or gridline (a thin straight
       unfilled stroke), not a hit target (no paint), not a backdrop (a fill over 90% of the
       chart), not faded to nothing by its own or an ancestor's opacity. A mark under a
       clip-path is unknown: if only unknown marks remain, the chart cannot be read and fails. */
    const area = b.width * b.height;
    let marks = 0, unknown = 0;
    const SHAPES = "rect, circle, ellipse, path, line, polyline, polygon";
    for (const m of c.localName === "svg" ? c.querySelectorAll(SHAPES) : c.querySelectorAll("*")) {
      /* in an HTML chart a mark is an element with a painted background; borders, outlines
         and text are furniture, and an svg inside it is read shape by shape as above */
      const html = !(m instanceof SVGElement);
      if (!html && !m.matches(SHAPES)) continue;
      if (m.closest("defs, clipPath, mask, marker, pattern, symbol")) continue;
      const s = getComputedStyle(m);
      if (s.visibility !== "visible" || s.display === "none") continue;
      const o = V.opacity(m), sw = html ? 0 : px(s.strokeWidth);
      /* a line never paints its fill, though its computed fill is black */
      const fill = html ? V.alpha(s.backgroundColor) * o : m.localName === "line" ? 0 : V.alpha(s.fill) * +s.fillOpacity * o,
        stroke = sw > 0 ? V.alpha(s.stroke) * +s.strokeOpacity * o : 0;
      if (fill <= .05 && stroke <= .05) continue;
      const r = m.getBoundingClientRect();
      const thin = Math.min(r.width, r.height) <= 1.5;
      const square = m.localName === "path" && /^[MmHhVvZz\d\s.,+-]*$/.test(m.getAttribute("d") || "");
      if (fill <= .05 && sw <= 1.5 && (thin || square)) continue;      // an axis or gridline (a domain path is drawn in H and V steps)
      if (fill > .05 && thin && stroke <= .05) continue;                // a hairline rule drawn as a rect
      if (fill > .05 && r.width * r.height >= .9 * area) continue;      // a backdrop
      const g = {top: r.top - sw / 2, bottom: r.bottom + sw / 2, left: r.left - sw / 2, right: r.right + sw / 2};
      if (!V.meets(g, seen)) continue;
      if (V.unknownClip(m)) { unknown++; continue; }
      marks++;
    }
    chart = {inOpening: !!c.closest("main .hero"), top: content.top, height: content.bottom - content.top,
      seen: seenH, marks, unknown, clipped: V.unknownClip(c)};
  }
  return {h1, closers: closers.length, lead, plant, stands: stand.length, standText, chart};
}

/* Faults for one bundled page; every one is listed, not only the first. */
export async function standardFaults(browser, file, page) {
  const p = await browser.newPage({viewport: VIEW});
  try {
    await gotoReady(p, pathToFileURL(resolve(file)).href);
    await p.evaluate(installVisible);
    const r = await p.evaluate(inspect), tiles = await p.evaluate(readTiles);
    const out = [];
    if (!r.closers) out.push("closer: no visible section.closer");
    else if (!r.lead) out.push("closer: its lead is empty");
    else if (r.lead === r.h1) out.push("closer: its lead repeats the h1");
    if (!r.plant.next) out.push(r.plant.any ? "plant: the \"If you run a plant here\" box does not come directly after the closer"
      : "plant: no visible \"If you run a plant here\" box");
    else if (!r.plant.head) out.push("plant: the box after the closer does not show the heading \"If you run a plant here\"");
    else if (r.plant.items < 1 || r.plant.items > 3) out.push(`plant: ${r.plant.items} items, not one to three`);
    else if (r.plant.blank.length) out.push(`plant: item ${r.plant.blank.join(", ")} shows no words`);
    if (r.standText === null) out.push(`standfirst: ${r.stands} visible standfirsts (main .hero .stand), not 1`);
    else if (countWords(r.standText) > STANDFIRST_MAX) out.push(`standfirst: ${countWords(r.standText)} words, over ${STANDFIRST_MAX}`);
    if (!r.chart) out.push("first chart: none, so the first screen cannot be measured");
    else {
      const need = Math.min(CHART_MIN, r.chart.height);
      if (!r.chart.inOpening) out.push("first chart: it is not in the opening (main .hero)");
      if (r.chart.seen < need)
        out.push(`first chart: ${r.chart.seen.toFixed(1)} px of it on the first ${VIEW.width}x${VIEW.height} screen ` +
          `(content top @${r.chart.top.toFixed(1)}px, ${r.chart.height.toFixed(1)} px tall), under ${need.toFixed(1)} px`);
      if (r.chart.clipped) out.push("first chart: a clip-path on it or an ancestor hides how much shows, so it cannot be measured");
      else if (!r.chart.marks) out.push(r.chart.unknown ? "first chart: its only data marks sit under a clip-path, so what shows cannot be measured"
        : "first chart: no painted data mark on the first screen (axes, gridlines and hit targets do not count)");
    }
    let data = null;
    try { data = dataKey(page); } catch (e) { out.push(`key figure: ${e.message}`); }
    out.push(...keyFaults(tiles, data, {strict: true}).map(f => "key figure: " + f));
    return out;
  } catch (e) {
    return [`cannot inspect: ${e.message.split("\n")[0]}`];
  } finally { await p.close(); }
}

const isMain = !!process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const fail = msg => { console.log(`site               FAIL  cannot inspect: ${msg}`); process.exit(1); };
  let pending, stories;
  try { pending = JSON.parse(readFileSync("_data/pitch-pending.json", "utf8")).pending; } catch { pending = null; }
  if (!Array.isArray(pending)) fail("_data/pitch-pending.json has no pending list");
  try { ({stories} = roster()); } catch (e) { fail(e.message); }
  const names = process.argv.slice(2).filter(a => !a.startsWith("--"));
  const list = names.length ? names : stories.filter(n => !pending.includes(n));
  let passing = 0, failing = 0;
  const b = await launch();
  try {
    for (const n of list) {
      if (pending.includes(n)) { console.log(`${n.padEnd(18)} PEND  on _data/pitch-pending.json, not held to the standard yet`); continue; }
      if (OUTSIDE_STANDARD.includes(n)) { console.log(`${n.padEnd(18)} OUT   outside the standard (tools/_roster.mjs): pitch record only`); continue; }
      const faults = existsSync(`dist/${n}.html`) ? await standardFaults(b, `dist/${n}.html`, n) : [`cannot inspect: dist/${n}.html missing`];
      if (faults.length) { failing++; faults.forEach(f => console.log(`${n.padEnd(18)} FAIL  ${f}`)); }
      else { passing++; console.log(`${n.padEnd(18)} PASS`); }
    }
  } finally { await b.close(); }
  const pend = (names.length ? list : stories).filter(n => pending.includes(n)).length;
  console.log(`\n${passing} passing, ${failing} failing, ${pend} pending`);
  process.exit(failing || (!names.length && !passing && !failing) ? 1 : 0);
}
