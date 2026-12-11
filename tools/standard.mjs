/* THE STANDARD: what every story with a completed pitch must show (owner, 11 December 2026).
 *
 *   node tools/standard.mjs [names...]
 *
 * A story leaves _data/pitch-pending.json only by passing this; tools/pitch.mjs runs it on
 * every roster story (tools/_roster.mjs) that is off the list. With no names it checks those
 * stories; a named pending page is reported and not held to it (pending pages keep their own
 * budget.json rows). Each bundle is loaded fresh in Chromium at 390x844, read once ready,
 * never scrolled. A page fails:
 *   closer      no visible section.closer whose lead is text other than the h1
 *   plant       no visible "If you run a plant here" box (.pv-plant: that heading, one to three
 *               items) directly after the closer
 *   standfirst  not exactly one visible main .hero .stand, or over 35 words (tools/_words.mjs,
 *               the count tools/budget.mjs uses)
 *   first chart the first SVG over 200 by 80 outside the masthead (tools/coldopen.mjs's test)
 *               is not in the opening, or the first screen shows less than 200 px of its
 *               content box, or less than all of it when it is shorter, clipped by the screen
 *               and by any ancestor that clips, or no drawn mark inside that part. The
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
import {roster} from "./_roster.mjs";

export const STANDFIRST_MAX = 35, CHART_MIN = 200, VIEW = {width: 390, height: 844};

function inspect() {
  const shown = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
  const text = e => (e?.textContent || "").replace(/\s+/g, " ").trim();
  const h1 = text(document.querySelector("main h1")).toLowerCase();

  const closers = [...document.querySelectorAll("main section.closer")].filter(shown);
  const closer = closers[0] || null;
  const lead = closer ? text(closer.querySelector("p") || closer).toLowerCase() : "";
  let next = closer?.nextElementSibling;
  while (next && next.matches("script, noscript, style")) next = next.nextElementSibling;
  const box = next ? (next.matches(".pv-plant") ? next : next.querySelector(":scope > .wrap > .pv-plant, :scope > .pv-plant")) : null;
  const items = box ? [...box.querySelectorAll("li")].filter(li => text(li)).length : 0;
  const plant = {
    any: [...document.querySelectorAll(".pv-plant")].some(shown),
    next: !!box && shown(box) && /^If you run a plant here$/i.test(text(box.querySelector("h2"))),
    items,
  };

  const stand = [...document.querySelectorAll("main .hero .stand")].filter(s => shown(s) && text(s));
  const standText = stand.length === 1 ? (stand[0].textContent || "") : null;

  /* the first chart of tools/coldopen.mjs, measured as the reader sees it */
  const c = [...document.querySelectorAll("svg")].find(s => {
    const b = s.getBoundingClientRect();
    return b.width > 200 && b.height > 80 && !s.closest(".mast");
  });
  let chart = null;
  if (c) {
    const b = c.getBoundingClientRect(), cs = getComputedStyle(c), px = v => parseFloat(v) || 0;
    const content = {top: b.top + px(cs.borderTopWidth) + px(cs.paddingTop),
      bottom: b.bottom - px(cs.borderBottomWidth) - px(cs.paddingBottom),
      left: b.left + px(cs.borderLeftWidth) + px(cs.paddingLeft),
      right: b.right - px(cs.borderRightWidth) - px(cs.paddingRight)};
    const clip = {top: 0, bottom: innerHeight, left: 0, right: innerWidth};
    for (let e = c.parentElement; e && e !== document.documentElement; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.overflowX === "visible" && s.overflowY === "visible" && s.clipPath === "none") continue;
      const r = e.getBoundingClientRect();
      clip.top = Math.max(clip.top, r.top); clip.bottom = Math.min(clip.bottom, r.bottom);
      clip.left = Math.max(clip.left, r.left); clip.right = Math.min(clip.right, r.right);
    }
    const seen = {top: Math.max(content.top, clip.top), bottom: Math.min(content.bottom, clip.bottom),
      left: Math.max(content.left, clip.left), right: Math.min(content.right, clip.right)};
    const seenH = seen.right > seen.left ? Math.max(0, seen.bottom - seen.top) : 0;
    /* a drawn mark: a shape with paint and size, not hidden, inside the part on screen */
    const marks = [...c.querySelectorAll("rect, circle, ellipse, path, line, polyline, polygon")].filter(m => {
      if (m.closest("defs, clipPath, mask, marker, pattern, symbol")) return false;
      const s = getComputedStyle(m);
      if (s.visibility === "hidden" || s.display === "none" || +s.opacity === 0) return false;
      if ((s.fill === "none" || s.fillOpacity === "0") && (s.stroke === "none" || s.strokeOpacity === "0")) return false;
      const r = m.getBoundingClientRect();
      if (r.width <= 0 && r.height <= 0) return false;
      return r.bottom >= seen.top && r.top <= seen.bottom && r.right >= seen.left && r.left <= seen.right;
    }).length;
    chart = {inOpening: !!c.closest("main .hero"), top: content.top, height: content.bottom - content.top, seen: seenH, marks};
  }
  return {h1, closers: closers.length, lead, plant, stands: stand.length, standText, chart};
}

/* Faults for one bundled page; every one is listed, not only the first. */
export async function standardFaults(browser, file, page) {
  const p = await browser.newPage({viewport: VIEW});
  try {
    await gotoReady(p, pathToFileURL(resolve(file)).href);
    const r = await p.evaluate(inspect), tiles = await p.evaluate(readTiles);
    const out = [];
    if (!r.closers) out.push("closer: no visible section.closer");
    else if (!r.lead) out.push("closer: its lead is empty");
    else if (r.lead === r.h1) out.push("closer: its lead repeats the h1");
    if (!r.plant.next) out.push(r.plant.any ? "plant: the \"If you run a plant here\" box does not come directly after the closer"
      : "plant: no visible \"If you run a plant here\" box");
    else if (r.plant.items < 1 || r.plant.items > 3) out.push(`plant: ${r.plant.items} items, not one to three`);
    if (r.standText === null) out.push(`standfirst: ${r.stands} visible standfirsts (main .hero .stand), not 1`);
    else if (countWords(r.standText) > STANDFIRST_MAX) out.push(`standfirst: ${countWords(r.standText)} words, over ${STANDFIRST_MAX}`);
    if (!r.chart) out.push("first chart: none, so the first screen cannot be measured");
    else {
      const need = Math.min(CHART_MIN, r.chart.height);
      if (!r.chart.inOpening) out.push("first chart: it is not in the opening (main .hero)");
      if (r.chart.seen < need)
        out.push(`first chart: ${r.chart.seen.toFixed(1)} px of it on the first ${VIEW.width}x${VIEW.height} screen ` +
          `(content top @${r.chart.top.toFixed(1)}px, ${r.chart.height.toFixed(1)} px tall), under ${need.toFixed(1)} px`);
      if (!r.chart.marks) out.push("first chart: no drawn mark on the first screen");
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
      const faults = existsSync(`dist/${n}.html`) ? await standardFaults(b, `dist/${n}.html`, n) : [`cannot inspect: dist/${n}.html missing`];
      if (faults.length) { failing++; faults.forEach(f => console.log(`${n.padEnd(18)} FAIL  ${f}`)); }
      else { passing++; console.log(`${n.padEnd(18)} PASS`); }
    }
  } finally { await b.close(); }
  const pend = (names.length ? list : stories).filter(n => pending.includes(n)).length;
  console.log(`\n${passing} passing, ${failing} failing, ${pend} pending`);
  process.exit(failing || (!names.length && !passing && !failing) ? 1 : 0);
}
