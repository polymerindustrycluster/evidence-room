/* Phone page budgets. Run tools/bundle.mjs first. See DESIGN.md. */
import {spawnSync} from "node:child_process";
import {closeSync, existsSync, openSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync}
  from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {launch} from "./_browser.mjs";
import {gotoReady} from "./_ready.mjs";
import {CONVERTED} from "./_mode.mjs";
import {countWords} from "./_words.mjs";

const CONFIG = "_data/budget.json";
const source = readFileSync(CONFIG, "utf8");
const cfg = JSON.parse(source);
const args = process.argv.slice(2);
const tighten = args.includes("--tighten");
const json = args.includes("--json");
const summary = args.includes("--summary");
const names = args.filter(arg => !arg.startsWith("--"));
const folders = readdirSync(".", {withFileTypes: true})
  .filter(d => d.isDirectory() && !/^[_.]/.test(d.name) &&
    !["dist", "tools", "node_modules", "shots"].includes(d.name) && existsSync(`${d.name}/index.html`))
  .map(d => d.name).sort();
const pages = names.length ? [...new Set(names)] : folders;

const reference = new Set(["sources", "unanswered", "corrections", "scorecard", "accountability"]);
const kind = page => reference.has(page) ? "reference" : page === "index" ? "hub"
  : page === "key-figures" ? "key-figures" : "story";

function measure(cls) {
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
  /* a converted page (tools/_mode.mjs) with no .hero .stand would count a standfirst of 0 words */
  if (document.body.classList.contains(cls) && !main.querySelector(".hero .stand"))
    throw new Error("converted page has no main .hero .stand, so its standfirst cannot be counted");
  const grids = [...main.querySelectorAll(".pv-method .pv-method-grid")];
  return {
    screens: Number((document.documentElement.scrollHeight / innerHeight).toFixed(1)),
    words_shown: wordsShown,
    words_total: wordsTotal,
    /* counted in Node by tools/_words.mjs, the one standfirst count (owner, 11 December 2026) */
    standfirst_words: [...main.querySelectorAll(".hero .stand")].map(s => s.textContent).join(" "),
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
      const m = await tab.evaluate(measure, CONVERTED);
      measurements.set(page, {...m, standfirst_words: countWords(m.standfirst_words)});
    } catch (e) {
      const detail = e.message.split("\n")[0].replace(/^page\.evaluate: (?:Error: )?/, "");
      errors.push(`${page} FAIL  ${detail}`);
    } finally { await tab?.close(); }
  }
} catch (e) {
  errors.push(`NOT_INSPECTED browser: ${e.message}`);
} finally { await browser?.close(); }

// A successful tree lookup with no entry means the gate is being introduced.
function mainBudget() {
  const git = (...argv) => {
    const r = spawnSync("git", argv, {encoding: "utf8"});
    if (r.status !== 0) throw new Error(r.error?.message || r.stderr.trim() || "git failed");
    return r.stdout;
  };
  if (!git("ls-tree", "origin/main", "--", CONFIG).trim()) return undefined;
  return JSON.parse(git("show", `origin/main:${CONFIG}`));
}

// An open method box is debt, so false ranks above true.
const amount = value => typeof value === "boolean" ? Number(!value) : value;
function checkRaises() {
  const base = mainBudget();
  if (base === undefined) return [];
  const headings = readFileSync("DECISIONS.md", "utf8").split("\n");
  const failures = [];
  for (const page of pages) {
    const targets = cfg.targets[kind(page)];
    const oldTargets = base.targets[kind(page)];
    const oldCeilings = base.ceilings[page] ?? {};
    const ceilings = cfg.ceilings[page] ?? {};
    for (const key of new Set([...Object.keys(oldCeilings), ...Object.keys(ceilings), ...Object.keys(oldTargets)])) {
      const from = oldCeilings[key] ?? oldTargets[key];
      const to = ceilings[key] ?? targets[key];
      if (from === undefined) continue;
      if (to === undefined) {
        failures.push(`${page} FAIL  removed ${key} ceiling (${from})`);
      } else if (amount(to) > amount(from) && !cfg.raises.some(raise =>
        raise.page === page && raise.measure === key && raise.from === from && raise.to === to &&
        /^\d{4}-\d{2}-\d{2}$/.test(raise.decision) &&
        headings.some(line => line.startsWith(`## ${raise.decision}`)))) {
        failures.push(`${page} FAIL  raised ${key} ceiling from ${from} to ${to} without a matching decision`);
      }
    }
  }
  return failures;
}

let history = [];
try { history = checkRaises(); }
catch (e) { history = [`NOT_INSPECTED origin/main:${CONFIG}: ${e.message}`]; }
const canTighten = tighten && !errors.length && !history.length;
errors.push(...history);
let lowered = 0;
for (const [page, values] of measurements) {
  const targets = cfg.targets[kind(page)];
  const ceilings = cfg.ceilings[page] ?? {};
  for (const key of new Set([...Object.keys(targets), ...Object.keys(ceilings)])) {
    const ceiling = ceilings[key];
    const target = targets[key];
    const limit = ceiling ?? target;
    const value = values[key];
    if (value === undefined || (typeof value === "boolean" ? typeof limit !== "boolean"
      : !Number.isFinite(limit) || limit < 0)) {
      errors.push(`${page} FAIL  invalid budget for ${key}`);
      continue;
    }
    // Screens get 0.2 either way: where a page has a screens ceiling, the CI image measured up to 0.1 shorter than a Mac.
    const past = (a, b) => key === "screens" ? Math.round((a - b) * 10) > 2 : amount(a) > amount(b);
    const over = ceiling !== undefined ? past(value, limit) : amount(value) > amount(limit);
    if (over) {
      errors.push(`${page} FAIL  ${key} ${value} exceeds ${ceiling === undefined ? "target" : "ceiling"} ${limit}`);
      continue;
    }
    const lower = target !== undefined && amount(target) > amount(value) ? target : value;
    if (ceiling !== undefined && past(ceiling, lower)) {
      if (canTighten) { ceilings[key] = lower; lowered++; }
      else errors.push(`${page} FAIL  ${key} can tighten from ${ceiling} to ${lower}; run node tools/budget.mjs --tighten`);
    }
  }
}
if (lowered) {
  // Hold the replacement path until rename so concurrent runs cannot undo a cut.
  const replacement = `${CONFIG}.tighten`;
  try {
    const fd = openSync(replacement, "wx");
    try {
      try {
        if (readFileSync(CONFIG, "utf8") !== source) throw new Error("budget changed during measurement; run --tighten again");
        writeFileSync(fd, JSON.stringify(cfg, null, 1) + "\n");
      } finally { closeSync(fd); }
      renameSync(replacement, CONFIG);
    } catch (e) {
      unlinkSync(replacement);
      throw e;
    }
  } catch (e) {
    lowered = 0;
    errors.push(`FAIL  could not tighten ${CONFIG}: ${e.message}`);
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
  const target = cfg.targets.story;
  const within = measured.filter(m => m.screens <= target.screens && m.words_shown <= target.words_shown).length;
  const screens = measured.map(m => m.screens).sort((a, b) => a - b);
  const mid = Math.floor(screens.length / 2);
  const median = screens.length ? ((screens[mid] + screens[Math.floor((screens.length - 1) / 2)]) / 2).toFixed(1) : "n/a";
  console.log(`${within}/${stories.length} stories at or under both targets; median ${median} phone screens`);
}
errors.forEach(error => console.error(error));
if (!summary || errors.length) {
  const report = json || summary ? console.error : console.log;
  report(`${census}; ${errors.length ? `${errors.length} budget failure(s)` : "page budgets pass"}` +
    (lowered ? `; tightened ${lowered} ceiling(s)` : ""));
}
process.exitCode = errors.length ? 1 : 0;
