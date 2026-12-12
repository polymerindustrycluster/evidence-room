/* ONE STYLE: the 9 December rules a script can see (spec 161, sections 2 and 11).
 *
 *   node tools/onestyle.mjs [names...]
 *
 * What a page is held to follows from its kind (tools/_mode.mjs). Every page but the hub is
 * held to one h1 and to the type and colour rules: dark, palette and unseen below. A story
 * (and sources, by the owner's ruling) is held to every rule. The hub, which has its own rules
 * (DESIGN.md "The hub"), is named and skipped, never passed in silence. It fails:
 *   headline    a page with other than one h1, or an h1 over eight words (story)
 *   folds       more than five story folds (story). The folds gates require do not count: "What would
 *               prove this page wrong", "Words on this page", the method box, a chart's
 *               table twin, and anything folded inside one of those
 *   more        a fold named "More" (story)
 *   sections    (story) other than two to four section.beat (forty-billion and patents are exempt from the count, by name), or one without a chart (SVG over 200 by 80)
 *   tiles       (story) a number tile in the opening, or other than one marked key figure (.figv.key)
 *               outside the opening and after the first chart; none is allowed when claims.json
 *               key_figure holds it and the standfirst states it (tools/_keyfigure.mjs)
 *   dark        a chart with an ancestor whose background has relative luminance under 0.4
 *   palette     a chart fill, stroke or stop colour that is not a colour token in
 *               _shared/pic-viz.css
 *   unseen      a chart drawn as canvas or img, which no gate here can inspect
 */
import {readFileSync, readdirSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {launch} from "./_browser.mjs";
import {gotoReady} from "./_ready.mjs";
import {kind, storyOpening} from "./_mode.mjs";
import {readTiles, dataKey, keyFaults} from "./_keyfigure.mjs";
import {installVisible} from "./_visible.mjs";

/* Every colour token the shared sheet declares, as lowercase six-digit hex. */
const css = readFileSync("_shared/pic-viz.css", "utf8");
const hex6 = h => (h.length === 4 ? "#" + [...h.slice(1)].map(c => c + c).join("") : h.slice(0, 7)).toLowerCase();
const TOKENS = [...new Set([...css.matchAll(/--[\w-]+\s*:\s*(#[0-9a-fA-F]{3,8})\b/g)].map(m => hex6(m[1])))];
if (TOKENS.length < 10) throw new Error(`onestyle: read only ${TOKENS.length} colour tokens from _shared/pic-viz.css`);

/* A chart drawn without SVG, kept on purpose: {page: {selector: reason}}. Timeline's archive photographs only. */
const UNSEEN_OK = {timeline: {".photos img": "archive photographs with captions and source links, not charts"}};
/* Pages the owner exempted by name (10 December 2026) from the two-to-four chart sections count, each with its reason.
   A page not named here that has fewer or more still fails. */
const NO_SECTION_COUNT = {
  "forty-billion": "text-led: it weighs one claim against its source in prose, and the opening chart carries the figures",
  patents: "table-led: its sections are tables of counts that a chart would only repeat",
};
/* The reference page the owner held to the story rules (10 December 2026), named with the reason
   (tools/_mode.mjs, storyOpening). It carries no section.beat count and no cap on story folds;
   every other story rule holds (headline length, no fold named "More", opening, one key figure).
   The other reference pages and Key figures keep the type and colour rules only. */
const REFERENCE = {
  sources: "reference: five worked recipes, a register and a classification guide, read one at a time and never top to bottom",
};

const names = process.argv.slice(2).filter(a => !a.startsWith("--"));
const pages = names.length ? names : readdirSync("dist").filter(f => f.endsWith(".html")).map(f => f.slice(0, -5));

function inspect([tokens, story, unseenOk, noCount, reference]) {
  const out = [], main = document.querySelector("main");
  if (!main) return ["structure: no <main>"];
  const big = e => { const b = e.getBoundingClientRect(); return b.width > 200 && b.height > 80; };
  const name = e => e.localName + (e.id ? "#" + e.id : "") + (e.classList.length ? "." + [...e.classList].join(".") : "");

  const h1 = [...main.querySelectorAll("h1")];
  if (h1.length !== 1) out.push(`headline: ${h1.length} h1 elements`);
  if (story) for (const h of h1) {
    const n = h.textContent.trim().split(/\s+/).filter(Boolean).length;
    if (n > 8) out.push(`headline: ${n} words ("${h.textContent.trim().slice(0, 60)}")`);
  }

  if (story) {
    const exempt = ".pv-method, .pv-method-fold, .pv-breaks-all, .pv-words, .pv-table";
    const folds = [...main.querySelectorAll("details")].filter(d =>
      !d.matches(exempt) && !d.closest(exempt) && !d.parentElement.closest("details"));
    if (!reference && folds.length > 5) out.push(`folds: ${folds.length} story folds (${folds.map(d =>
      (d.querySelector("summary")?.textContent || "?").trim().slice(0, 30)).join("; ")})`);
    for (const s of main.querySelectorAll("summary"))
      if (/^more\W*$/i.test(s.textContent.trim())) out.push(`more: a fold named "${s.textContent.trim()}" in ${name(s.closest("section") || s.parentElement)}`);

    const beats = [...main.querySelectorAll("section.beat")];
    if (!noCount && (beats.length < 2 || beats.length > 4)) out.push(`sections: ${beats.length} section.beat, not 2 to 4`);
    beats.forEach((b, i) => { if (![...b.querySelectorAll("svg")].some(big))
      out.push(`sections: section.beat ${i + 1} ("${(b.querySelector("h2")?.textContent || "").trim().slice(0, 40)}") has no chart`); });

    const hero = main.querySelector(".hero");
    if (!hero) out.push("tiles: no .hero, so the opening cannot be read");
    else for (const t of hero.querySelectorAll(".figv, .statv, .statgrid, .hero-row, .tile, .tiles"))
      out.push(`tiles: ${name(t)} in the opening`);
    const keys = [...main.querySelectorAll(".figv.key")];
    const first = [...main.querySelectorAll("svg")].find(big);
    /* how many key tiles a page has is tools/_keyfigure.mjs's call: one, or none with claims.json key_figure */
    if (keys.length === 1 && first && !(first.compareDocumentPosition(keys[0]) & Node.DOCUMENT_POSITION_FOLLOWING))
      out.push("tiles: the key figure comes before the first chart");
  }

  const charts = [...main.querySelectorAll("svg")].filter(big);
  const lum = c => {
    const m = c.match(/[\d.]+/g); if (!m) return 1;
    const [r, g, b, a = 1] = m.map(Number);
    if (+a === 0) return null;
    const ch = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  };
  const hex = c => { const m = c.match(/[\d.]+/g); if (!m || (m[3] !== undefined && +m[3] === 0)) return null;
    return "#" + m.slice(0, 3).map(v => (+v).toString(16).padStart(2, "0")).join(""); };
  const off = new Map();
  for (const svg of charts) {
    for (let e = svg; e; e = e.parentElement) {
      const L = lum(getComputedStyle(e).backgroundColor);
      if (L !== null && L < 0.4) { out.push(`dark: ${name(svg)} sits on ${name(e)} (luminance ${L.toFixed(2)})`); break; }
    }
    /* painted marks only: a <g> or <title> carries an inherited fill it never paints */
    for (const e of svg.querySelectorAll("path,line,polyline,polygon,rect,circle,ellipse,text,tspan,stop")) {
      if (e.closest("title,desc,metadata,clipPath,mask")) continue;
      const cs = getComputedStyle(e);
      const props = e.localName === "stop" ? ["stop-color"] : e.localName === "line" ? ["stroke"] : ["fill", "stroke"];
      for (const prop of props) {
        const v = cs.getPropertyValue(prop);
        if (!v || v === "none" || v.startsWith("url(")) continue;
        const h = hex(v);
        if (h && !tokens.includes(h) && !off.has(h)) off.set(h, `${name(svg)} ${e.localName} ${prop}`);
      }
    }
  }
  for (const [h, where] of off) out.push(`palette: ${h} is not a colour token (${where})`);

  for (const e of main.querySelectorAll("canvas, img"))
    if (big(e) && !Object.keys(unseenOk).some(s => e.matches(s))) out.push(`unseen: ${name(e)} is a chart no gate can inspect`);
  return out;
}

const browser = await launch();
let bad = 0, stories = 0, others = 0;
const skipped = pages.filter(page => kind(page) === "hub");
try {
  for (const page of pages.filter(page => kind(page) !== "hub")) {
    const story = storyOpening(page);
    const tab = await browser.newPage({viewport: {width: 1440, height: 900}});
    await gotoReady(tab, pathToFileURL(resolve("dist", `${page}.html`)).href);
    const r = await tab.evaluate(inspect, [TOKENS, story, UNSEEN_OK[page] || {}, page in NO_SECTION_COUNT || page in REFERENCE, page in REFERENCE]);
    /* one key figure: a tile, or claims.json key_figure stated in the standfirst (tools/_keyfigure.mjs) */
    if (story) {
      let data = null;
      try { data = dataKey(page); } catch (e) { r.push("tiles: " + e.message); }
      await tab.evaluate(installVisible);
      r.push(...keyFaults(await tab.evaluate(readTiles), data).map(f => "tiles: " + f));
    }
    // printed, so an exemption fixture can show what the page it let through rendered
    const keys = await tab.evaluate(() => document.querySelectorAll("main .figv.key").length);
    await tab.close();
    if (story) stories++; else others++;
    if (!r.length) console.log(`${page.padEnd(18)} PASS${story ? "" :
      `  (${kind(page)}: type and colour rules; ${keys} key figure${keys === 1 ? "" : "s"})`}`);
    for (const line of r) console.log(`${page.padEnd(18)} FAIL  ${line}`);
    if (r.length) bad++;
  }
} finally { await browser.close(); }
console.log(`\n${stories + others} page(s) checked, ${bad} failing: ${stories} held to the story rules, ${others} to the ` +
  `type and colour rules only` + (skipped.length ? `; skipped ${skipped.join(", ")} (the hub, held by its own rules)` : ""));
process.exit(bad ? 1 : 0);
