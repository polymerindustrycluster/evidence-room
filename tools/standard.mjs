/* THE STANDARD: what every story with a pitch record must show (owner, 11 December 2026).
 *
 *   node tools/standard.mjs [names...]
 *
 * A story leaves _data/pitch-pending.json only by passing this (tools/pitch.mjs runs it on
 * every story that is off the list). With no names it checks every page with a pitch.json
 * that is not pending; a named pending page is reported and not held to it. Each bundle is
 * read in Chromium at 390x844 once ready. A page fails:
 *   closer      no shown section.closer with text
 *   plant       no shown "If you run a plant here" section (.pv-plant: that h2 and one item)
 *   standfirst  over 35 words (main .hero .stand, counted as tools/budget.mjs counts it);
 *               pending pages keep budget.json's 50 until they are rebuilt
 *   first chart the first screen shows less than 200 px of the first chart, or less than
 *               all of it when it is shorter (first chart as tools/coldopen.mjs defines it:
 *               the first SVG over 200 by 80 outside the masthead). The controller's
 *               reading of the owner's rule; a chart is not to be stretched to pass
 *   key figure  shown although its number is in the standfirst, or unrendered although it
 *               is not (tools/_keyfigure.mjs)
 * It fails closed: a page it cannot load, or with no standfirst or no chart, fails.
 */
import {readFileSync, existsSync, readdirSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {launch} from "./_browser.mjs";
import {gotoReady} from "./_ready.mjs";
import {readKey, keyFaults} from "./_keyfigure.mjs";

export const STANDFIRST_MAX = 35, CHART_MIN = 200, VIEW = {width: 390, height: 844};

function inspect() {
  const shown = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
  const text = e => (e?.textContent || "").replace(/\s+/g, " ").trim();
  const closer = [...document.querySelectorAll("main section.closer")].some(e => shown(e) && text(e));
  const plant = [...document.querySelectorAll(".pv-plant")].some(b => shown(b)
    && /^If you run a plant here$/i.test(text(b.querySelector("h2")))
    && [...b.querySelectorAll("li")].some(li => text(li)));
  /* the standfirst counter of tools/budget.mjs: text nodes split on white space */
  const stand = document.querySelector("main .hero .stand");
  let words = null;
  if (stand) {
    words = 0;
    const walk = document.createTreeWalker(stand, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      const t = n.textContent.trim();
      if (t && !n.parentElement.closest("svg,script,style,noscript")) words += t.split(/\s+/).length;
    }
  }
  /* the first chart of tools/coldopen.mjs */
  const c = [...document.querySelectorAll("svg")].find(s => {
    const b = s.getBoundingClientRect();
    return b.width > 200 && b.height > 80 && !s.closest(".mast");
  });
  let chart = null;
  if (c) {
    const b = c.getBoundingClientRect();
    chart = {top: Math.round(b.top + scrollY), height: Math.round(b.height),
      seen: Math.round(Math.max(0, Math.min(b.bottom, innerHeight) - Math.max(b.top, 0)))};
  }
  return {closer, plant, words, chart, scrolled: scrollY};
}

/* Faults for one bundled page; every one is listed, not only the first. */
export async function standardFaults(browser, file) {
  const p = await browser.newPage({viewport: VIEW});
  try {
    await gotoReady(p, pathToFileURL(resolve(file)).href);
    await p.evaluate(() => scrollTo(0, 0));
    const r = await p.evaluate(inspect), key = await p.evaluate(readKey);
    const out = [];
    if (!r.closer) out.push("closer: no shown section.closer with text");
    if (!r.plant) out.push("plant: no shown \"If you run a plant here\" section with an item");
    if (r.words === null) out.push("standfirst: none (main .hero .stand), so it cannot be counted");
    else if (r.words > STANDFIRST_MAX) out.push(`standfirst: ${r.words} words, over ${STANDFIRST_MAX}`);
    if (!r.chart) out.push("first chart: none, so the first screen cannot be measured");
    else {
      const need = Math.min(CHART_MIN, r.chart.height);
      if (r.chart.seen < need)
        out.push(`first chart: ${r.chart.seen} px of it on the first ${VIEW.width}x${VIEW.height} screen ` +
          `(top @${r.chart.top}px, ${r.chart.height} px tall), under ${need} px`);
    }
    out.push(...keyFaults(key, {strict: true}).map(f => "key figure: " + f));
    return out;
  } catch (e) {
    return [`cannot inspect: ${e.message.split("\n")[0]}`];
  } finally { await p.close(); }
}

const isMain = !!process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  let pending;
  try { pending = JSON.parse(readFileSync("_data/pitch-pending.json", "utf8")).pending; } catch { pending = null; }
  if (!Array.isArray(pending)) { console.log("site               FAIL  cannot inspect: _data/pitch-pending.json has no pending list"); process.exit(1); }
  const names = process.argv.slice(2).filter(a => !a.startsWith("--"));
  const pitched = readdirSync(".", {withFileTypes: true})
    .filter(d => d.isDirectory() && !/^[_.]/.test(d.name) && existsSync(`${d.name}/pitch.json`)).map(d => d.name).sort();
  const list = names.length ? names : pitched.filter(n => !pending.includes(n));
  let bad = 0, held = 0;
  const b = await launch();
  try {
    for (const n of list) {
      if (pending.includes(n)) { console.log(`${n.padEnd(18)} PEND  on _data/pitch-pending.json, not held to the standard yet`); continue; }
      held++;
      const faults = await standardFaults(b, `dist/${n}.html`);
      if (faults.length) { bad++; faults.forEach(f => console.log(`${n.padEnd(18)} FAIL  ${f}`)); }
      else console.log(`${n.padEnd(18)} PASS`);
    }
  } finally { await b.close(); }
  if (!held && !names.length) { console.log("site               FAIL  no page with a pitch record is off the pending list, so nothing was checked"); bad++; }
  console.log(`\n${held} page(s) held to the standard, ${bad} failing`);
  process.exit(bad ? 1 : 0);
}
