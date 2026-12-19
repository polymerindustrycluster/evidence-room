/* Phone type and colour budgets. Run tools/bundle.mjs first. See DESIGN.md.
 * Length metrics (screens, words_shown, words_total, standfirst_words) are measured for
 * --json and --summary reporting only; the shrink-only ceiling ratchet was retired on
 * 18 December 2026 (DECISIONS.md). */
import {existsSync, readdirSync, readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {launch} from "./_browser.mjs";
import {gotoReady} from "./_ready.mjs";
import {kind, storyOpening} from "./_mode.mjs";
import {countWords} from "./_words.mjs";
import {installVisible} from "./_visible.mjs";

const CONFIG = "_data/budget.json";
const cfg = JSON.parse(readFileSync(CONFIG, "utf8"));
const args = process.argv.slice(2);
const json = args.includes("--json");
const summary = args.includes("--summary");
const names = args.filter(arg => !arg.startsWith("--"));
const folders = readdirSync(".", {withFileTypes: true})
  .filter(d => d.isDirectory() && !/^[_.]/.test(d.name) &&
    !["dist", "tools", "node_modules", "shots"].includes(d.name) && existsSync(`${d.name}/index.html`))
  .map(d => d.name).sort();
const pages = names.length ? [...new Set(names)] : folders;

function measure(story) {
  const main = document.querySelector("main");
  if (!main) throw new Error("no <main>");
  const sizes = new Set(), colours = new Set();
  const hidden = "details:not([open]) > :not(summary)";
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  let wordsShown = 0, wordsTotal = 0;
  for (let node; (node = walker.nextNode());) {
    const text = node.textContent.trim(), el = node.parentElement;
    if (!text || el.closest("svg,script,style,noscript")) continue;
    const words = text.split(/\s+/).length;
    wordsTotal += words;
    const {width, height} = el.getBoundingClientRect();
    if (!width || !height || el.closest(hidden)) continue;
    wordsShown += words;
    const {fontSize, color} = getComputedStyle(el);
    sizes.add(fontSize);
    colours.add(color);
  }
  if (!wordsTotal) throw new Error("zero words in <main>");
  /* a story (tools/_mode.mjs) with no .hero .stand would count a standfirst of 0 words */
  if (story && !main.querySelector(".hero .stand"))
    throw new Error("story page has no main .hero .stand, so its standfirst cannot be counted");
  const grids = [...main.querySelectorAll(".pv-method .pv-method-grid")];
  return {
    screens: Number((document.documentElement.scrollHeight / innerHeight).toFixed(1)),
    words_shown: wordsShown,
    words_total: wordsTotal,
    standfirst_words: [...main.querySelectorAll(".hero .stand")].map(s => globalThis.__vis.text(s)).join(" "),
    type_sizes: sizes.size,
    text_colours: colours.size,
    method_closed: !!grids.length && grids.every(grid => grid.closest(hidden)),
  };
}

const measurements = new Map(), errors = [];
let browser;
try {
  browser = await launch();
  for (const page of pages) {
    if (!folders.includes(page)) {
      errors.push(`${page} FAIL  no page folder`);
      continue;
    }
    const bundle = resolve("dist", `${page}.html`);
    if (!existsSync(bundle)) {
      errors.push(`${page} FAIL  no bundle (run node tools/bundle.mjs)`);
      continue;
    }
    let tab;
    try {
      tab = await browser.newPage({viewport: cfg.viewport});
      await gotoReady(tab, pathToFileURL(bundle).href);
      await tab.evaluate(installVisible);
      const m = await tab.evaluate(measure, storyOpening(page));
      measurements.set(page, {...m, standfirst_words: countWords(m.standfirst_words)});
    } catch (e) {
      const detail = e.message.split("\n")[0].replace(/^page\.evaluate: (?:Error: )?/, "");
      errors.push(`${page} FAIL  ${detail}`);
    } finally { await tab?.close(); }
  }
} catch (e) {
  errors.push(`NOT_INSPECTED browser: ${e.message}`);
} finally { await browser?.close(); }

for (const [page, measured] of measurements) {
  const targets = cfg.targets[kind(page)];
  if (!targets) { errors.push(`${page} FAIL  no budget targets for kind ${kind(page)}`); continue; }
  for (const [key, limit] of Object.entries(targets)) {
    const value = measured[key];
    if (value === undefined || typeof limit !== "number") {
      errors.push(`${page} FAIL  invalid budget for ${key}`);
      continue;
    }
    if (value > limit) {
      errors.push(`${page} FAIL  ${key} ${value} exceeds target ${limit}`);
    }
  }
}

if (!pages.length) errors.push("FAIL  no page folders");
const census = `Measured ${measurements.size}/${pages.length} page folders` +
  (names.length ? ` (${folders.length} site-wide)` : "");
if (json) {
  console.log(JSON.stringify(Object.fromEntries(measurements), null, 1));
} else if (summary) {
  const stories = pages.filter(page => kind(page) === "story");
  const measured = stories.map(page => measurements.get(page)).filter(Boolean);
  const advisory = cfg.advisory?.story ?? {screens: 10, words_shown: 900};
  const within = measured.filter(m => m.screens <= advisory.screens && m.words_shown <= advisory.words_shown).length;
  const screens = measured.map(m => m.screens).sort((a, b) => a - b);
  const mid = Math.floor(screens.length / 2);
  const median = screens.length ? ((screens[mid] + screens[Math.floor((screens.length - 1) / 2)]) / 2).toFixed(1) : "n/a";
  console.log(`${within}/${stories.length} stories at or under advisory length (${advisory.screens} screens / ${advisory.words_shown} words); median ${median} phone screens`);
}
errors.forEach(error => console.error(error));
if (!summary || errors.length) {
  const report = json || summary ? console.error : console.log;
  report(`${census}; ${errors.length ? `${errors.length} budget failure(s)` : "page budgets pass"}`);
}
process.exitCode = errors.length ? 1 : 0;
