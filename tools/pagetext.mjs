/* THE TEXT A BROWSER RENDERS, DUMPED FOR THE NOUN GATE.
 *
 *   node tools/pagetext.mjs [--dist=DIR] [names...]
 *
 * _data/build/verify_nouns.py binds a printed figure to the noun beside it, so it has to
 * read the page's prose exactly as a reader meets it. It used to read index.html with a
 * regex and a list of forms the regex refused, and seven review rounds on PR #25 each found
 * another tokenizer state it misread: text inside an SVG <script>, RCDATA and RAWTEXT
 * bodies (<textarea>, <title>, <xmp>, <iframe>...), an unclosed "<!--", a ">" inside a
 * quoted attribute. Every fix was a new approximation of the HTML parser, so this asks the
 * parser: Chromium loads each bundle in dist/ through the same Playwright launcher style.mjs
 * uses, and the text is read from the DOM it builds.
 *
 * SCRIPTING IS OFF. The gate binds the page's STATIC prose, as it always has. With scripts
 * running, the text also holds every chart label and table cell, and on 2026-09-29 five of
 * the seven bindings failed on those alone (a "17,725" in a data table has no noun beside
 * it and needs none). Whether the sentences a page's JavaScript writes should be bound too
 * is a separate decision; this gate does not make it silently. Off also means no settle
 * time and no flapping: the parse is deterministic.
 *
 * WHAT IS READ. Every text node under <body>, in document order, joined with a space
 * (a tag boundary is a word boundary, as it was for the regex), whitespace collapsed. A
 * TreeWalker, not innerText, for the reason style.mjs gives: innerText skips collapsed and
 * hidden content, and a <details> table twin is still on the page. Skipped: text that a
 * browser never renders as prose (script and style bodies, and the raw fallback text of
 * <iframe>, <noembed> and <noframes>). <noscript> is markup with scripting off, and read.
 * The <title> is in <head>, not on the page, so it is not read. Attributes, comments
 * and CSS generated content are not text nodes, so they never enter.
 *
 * The dump also records the text of each headline and standfirst separately. Stories
 * use .hero h1 with .hero .stand, #standfirst, or an adjacent p.stand. The hub
 * uses .hub-lead h1 and .hub-quote. Plain headings live under main. Keep text
 * from opening time elements separately so only those numerals get skipped.
 *
 * FRESHNESS. Each entry records the sha256 of the bundle it was read from. verify_nouns.py
 * recomputes it and FAILS a page whose dump is missing or was read from a different
 * bundle; it never falls back to reading HTML itself. tools/all.mjs runs this after
 * bundle and before nouns.
 *
 * Output: DIR/.pagetext.json, {page: {sha256, text, headlines, standfirsts}}, beside
 * dist/.inputs.json. Naming pages updates only those entries.
 */
import {readdirSync, readFileSync, writeFileSync, existsSync} from "fs";
import {createHash} from "crypto";
import {resolve, join, dirname} from "path";
import {fileURLToPath, pathToFileURL} from "url";
import {launch} from "./_browser.mjs";

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const distArg = args.find(a => a.startsWith("--dist="));
const DIST = distArg ? resolve(distArg.slice("--dist=".length)) : join(WEB, "dist");
const names = args.filter(a => !a.startsWith("--"));
const list = names.length ? names
  : readdirSync(DIST).filter(f => f.endsWith(".html")).map(f => f.slice(0, -5));
const OUT = join(DIST, ".pagetext.json");

const dump = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
for (const page of Object.keys(dump))
  if (!existsSync(join(DIST, `${page}.html`))) delete dump[page];

const b = await launch();
const missing = [];
for (const n of list) {
  const file = join(DIST, `${n}.html`);
  if (!existsSync(file)) { console.log(`${n.padEnd(18)} FAIL  no ${file}`); missing.push(n); delete dump[n]; continue; }
  const sha256 = createHash("sha256").update(readFileSync(file)).digest("hex");
  const p = await b.newPage({viewport: {width: 1440, height: 1000}, javaScriptEnabled: false});
  await p.goto(pathToFileURL(file).href);
  const prose = await p.evaluate(() => {
    const SKIP = "script,style,iframe,noembed,noframes,.pv-nojs [data-pv-corr-sum]";
    const read = root => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const out = [];
      for (let t; (t = w.nextNode());) {
        if (!t.parentElement?.closest(SKIP)) out.push(t.textContent);
      }
      return out.join(" ").replace(/\s+/g, " ").trim();
    };
    const headings = [...document.querySelectorAll(".hero h1, .hub-lead h1, main h1")];
    const stands = [...document.querySelectorAll(".hero .stand, .hub-lead .hub-quote, h1 + p.stand, #standfirst")];
    // budget.mjs walks main and excludes svg and noscript. Some openings sit outside main.
    const budgetRoot = document.querySelector("main");
    const walker = document.createTreeWalker(budgetRoot || document.body, NodeFilter.SHOW_TEXT);
    let budgetStandWords = 0;
    for (let t; budgetRoot && (t = walker.nextNode());) {
      const el = t.parentElement;
      if (el.closest(".hero .stand") && !el.closest("svg,script,style,noscript"))
        budgetStandWords += t.textContent.trim().split(/\s+/).filter(Boolean).length;
    }
    const usesBudget = el => budgetRoot?.contains(el) && el.matches(".hero .stand");
    const words = el => read(el).split(/\s+/).filter(Boolean).length;
    const opening = el => {
      // Emphasis can wrap just the digits or currency mark in one printed amount.
      const copy = el.cloneNode(true);
      for (const child of copy.querySelectorAll(SKIP + ",time,br")) child.replaceWith(" ");
      return copy.textContent.replace(/\s+/g, " ").trim();
    };
    const times = [...headings, ...stands].flatMap(el => [...el.querySelectorAll("time")]);
    return {
      text: read(document.body),
      headlines: headings.map(opening),
      standfirsts: stands.map(opening),
      times: times.map(el => read(el)),
      openingWords: [...headings, ...stands].map(words),
      budgetStandWords,
      otherStandWords: stands.filter(el => !usesBudget(el)).reduce((n, el) => n + words(el), 0),
      budgetSelector: stands.length > 0 && stands.every(usesBudget),
    };
  });
  await p.close();
  dump[n] = {sha256, ...prose};
  console.log(`${n.padEnd(18)} ${String(prose.text.length).padStart(7)} chars`);
}
await b.close();
writeFileSync(OUT, JSON.stringify(dump, null, 1) + "\n", "utf8");
/* the last line is the one tools/all.mjs prints, so it names the pages and the fix */
console.log(missing.length
  ? `\nno bundle for ${missing.join(", ")} in ${DIST}, so no text for it in ${OUT}: ` +
    `run node tools/bundle.mjs first (tools/all.mjs does)`
  : `\nrendered text for ${list.length} page(s) in ${OUT}`);
process.exit(missing.length ? 1 : 0);
