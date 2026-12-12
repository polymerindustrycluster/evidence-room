/* EVERY NUMBER ON A REDESIGNED PAGE WAS ON THE PAGE BEFORE (spec 161, sections 6 and 11.11).
 *
 *   node tools/numbers.mjs check [names...]       compare dist/<name>.html with the frozen dump
 *   node tools/numbers.mjs dump --out=DIR [names...]   write the dump (run from a clean checkout)
 *
 * The frozen dump in _data/numbers-frozen/ was taken once, from a clean checkout at the commit
 * its MANIFEST.json names, never from the live site: a check against the live site would pass
 * in silence once a redesigned page deployed. Both modes read the same text the same way: the
 * text of <main> and <footer> with every fold and the how-we-checked box open, every SVG <text>,
 * <title> and <desc>, the page <title>, and every aria-label and alt, at 390 x 844 and 1440 x 900.
 *
 * A number keeps its sign and its unit: "−22.5" is not "22.5", and "40%" is not "40 points".
 * The hub and Key figures repeat other pages' numbers, so they check against every story's dump.
 * Axis ticks a redrawn chart adds are listed by hand per page in _data/numbers-ticks.json, and
 * that list goes on the batch's change list for the owner.
 *
 * Limits: a page is compared as a set of numbers, not sentence by sentence, so a number moved to
 * the wrong sentence passes; a number written in words ("about a third") is not read; a chart
 * state behind a control the reader must press is not read.
 */
import {createHash} from "node:crypto";
import {mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync} from "node:fs";
import {resolve, join} from "node:path";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import {launch} from "./_browser.mjs";
import {gotoReady} from "./_ready.mjs";

export const WIDTHS = [[390, 844], [1440, 900]];
const FROZEN = "_data/numbers-frozen";
const ROOMS = new Set(["index", "key-figures"]);

/* In the browser: every piece of text the check reads, folds open. */
function pageText() {
  document.querySelectorAll("details").forEach(d => { d.open = true; });
  document.querySelectorAll(".pv-made[hidden]").forEach(e => { e.hidden = false; });
  /* a revision date, or the correction line that names one, is not a figure: its day changes with every revision */
  document.querySelectorAll("main time, footer time, [data-pv-corr-sum], .pv-corr-sum").forEach(t => { t.textContent = ""; });
  const parts = [document.title];
  for (const root of document.querySelectorAll("main, footer")) parts.push(root.innerText);
  for (const e of document.querySelectorAll("main svg text, main svg title, main svg desc, footer svg text"))
    if (!e.closest("text") || e.localName === "text") parts.push(e.textContent);
  for (const e of document.querySelectorAll("body [aria-label], body [alt]"))
    parts.push(e.getAttribute("aria-label") || "", e.getAttribute("alt") || "");
  return parts.join("\n");
}

/* Numbers with sign and unit. A hyphen is a minus only where a number starts a word. */
const UNITS = [[/^\s?(?:percentage points?|points?|pts?)\b/i, "pt"], [/^\s?(?:percent|per cent)\b/i, "%"], [/^%/, "%"],
  [/^\s?(?:billion|bn)\b/i, "bn"], [/^\s?(?:million|m)\b/, "m"], [/^\s?(?:thousand|k)\b/, "k"], [/^x\b|^×/, "x"]];
export function numbers(text) {
  const out = new Map();
  const t = text.replace(/ | | /g, " ");
  const re = /(^|[^\w.,$£€])([-−–]?)(\$?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?/g;
  for (let m; (m = re.exec(t));) {
    const [, before, signRaw, cur, int, dec = ""] = m;
    let sign = signRaw === "−" ? "−" : "";
    if (signRaw === "-" || signRaw === "–") sign = /^$|[\s(\[:=,;]$/.test(before) ? "−" : "";
    const rest = t.slice(re.lastIndex, re.lastIndex + 24);
    const unit = UNITS.find(([u]) => u.test(rest))?.[1] || "";
    const key = sign + cur + String(Number(int.replace(/,/g, "") + dec)) + unit;   // 22.50 and 22.5 are one number
    out.set(key, (out.get(key) || 0) + 1);
  }
  return out;
}

async function read(browser, page) {
  const all = new Map(), sha = createHash("sha256");
  for (const [width, height] of WIDTHS) {
    const tab = await browser.newPage({viewport: {width, height}});
    await gotoReady(tab, pathToFileURL(resolve("dist", `${page}.html`)).href);
    const text = await tab.evaluate(pageText);
    await tab.close();
    if (text.length < 200) throw new Error(`${page} at ${width}: only ${text.length} characters of text read`);
    sha.update(text);
    for (const [k, n] of numbers(text)) all.set(k, Math.max(all.get(k) || 0, n));
  }
  return {numbers: Object.fromEntries([...all].sort()), text_sha256: sha.digest("hex")};
}

const isMain = !!process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const [mode, ...rest] = process.argv.slice(2);
  const outArg = rest.find(a => a.startsWith("--out="));
  const names = rest.filter(a => !a.startsWith("--"));
  const pages = names.length ? names : readdirSync("dist").filter(f => f.endsWith(".html") && f !== "404.html")
    .map(f => f.slice(0, -5)).filter(p => existsSync(`${p}/index.html`));
  if (!["dump", "check"].includes(mode)) {
    console.error("usage: node tools/numbers.mjs check [names...] | dump --out=DIR [names...]");
    process.exit(2);
  }
  const browser = await launch();
  let bad = 0;
  try {
    if (mode === "dump") {
      if (!outArg) throw new Error("dump needs --out=DIR");
      const out = resolve(outArg.slice(6));
      mkdirSync(out, {recursive: true});
      const commit = spawnSync("git", ["rev-parse", "HEAD"], {encoding: "utf8"}).stdout.trim();
      const dirty = spawnSync("git", ["status", "--porcelain", "--untracked-files=no"], {encoding: "utf8"}).stdout.trim();
      if (dirty) throw new Error("dump from a clean checkout only; tracked files differ from HEAD");
      const files = {};
      for (const page of pages) {
        const r = await read(browser, page);
        const n = Object.keys(r.numbers).length;
        if (!n) throw new Error(`${page}: no numbers read`);
        const body = JSON.stringify({page, commit, ...r}, null, 1) + "\n";
        writeFileSync(join(out, `${page}.json`), body);
        files[page] = {numbers: n, sha256: createHash("sha256").update(body).digest("hex")};
        console.log(`${page.padEnd(18)} ${n} numbers`);
      }
      writeFileSync(join(out, "MANIFEST.json"), JSON.stringify({commit, widths: WIDTHS.map(w => w.join("x")),
        reads: "main and footer text with folds and the how-we-checked box open; SVG text, title and desc; page title; aria-label; alt",
        pages: files}, null, 1) + "\n");
      console.log(`\n${pages.length} pages dumped at ${commit}`);
    } else {
      const manifest = JSON.parse(readFileSync(join(FROZEN, "MANIFEST.json"), "utf8"));
      const ticks = existsSync("_data/numbers-ticks.json") ? JSON.parse(readFileSync("_data/numbers-ticks.json", "utf8")) : {};
      const frozen = p => {
        const f = join(FROZEN, `${p}.json`), body = existsSync(f) ? readFileSync(f, "utf8") : null;
        if (!body) throw new Error(`${p}: no frozen dump in ${FROZEN}`);
        if (createHash("sha256").update(body).digest("hex") !== manifest.pages[p]?.sha256)
          throw new Error(`${p}: frozen dump differs from MANIFEST.json`);
        return Object.keys(JSON.parse(body).numbers);
      };
      const stories = Object.keys(manifest.pages).filter(p => !ROOMS.has(p));
      for (const page of pages) {
        const allowed = new Set([...(ROOMS.has(page) ? stories.flatMap(frozen) : frozen(page)), ...(ticks[page] || [])]);
        const now = await read(browser, page);
        const miss = Object.keys(now.numbers).filter(k => !allowed.has(k));
        if (miss.length) { bad++; console.log(`${page.padEnd(18)} FAIL  not on the page at ${manifest.commit.slice(0, 7)}: ${miss.join(" ")}`); }
        else console.log(`${page.padEnd(18)} PASS  ${Object.keys(now.numbers).length} numbers, all on the frozen page`);
      }
      console.log(bad ? `\n${bad} page(s) print a number the frozen page did not` : `\nall ${pages.length} pages print only frozen numbers`);
    }
  } finally { await browser.close(); }
  process.exit(bad ? 1 : 0);
}
