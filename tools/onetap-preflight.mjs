/* CHECK THAT A PAGE'S SELFTEST INJECTIONS STILL FIND THEIR MARK.
 *
 *   node tools/bundle.mjs <page>
 *   node tools/onetap-preflight.mjs <page> [--bundle <HTML copy>]
 *
 * Run from the checkout root. Each fixture edits its own in-memory copy.
 * A fixture for a text gate must also change what the page prints at 1440 and 390 px; that
 * check opens Playwright Chromium, and a page with no such fixture stays browserless.
 * Exit 0 passes, 1 means a stale fixture, a silent injection or a failed read, and 2 means bad usage.
 */
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve, normalize, isAbsolute} from "node:path";
import {compileFunction} from "node:vm";
import {pathToFileURL} from "node:url";
import {launch} from "./_browser.mjs";
import {gotoReady} from "./_ready.mjs";

const usage = "Usage: node tools/onetap-preflight.mjs <page> [--bundle <HTML copy>]";
const isMain = !!process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

/* Gates that read the text a page prints. An injection that leaves that text alone, such as a
   change inside inlined data the page never shows, cannot reach them and fails in CI only. A
   fixture these gates run for another reason (a link address) says so with unrendered: "<why>".
   Layout and behaviour gates are not listed: their fixtures change bytes, not words. */
const TEXT_GATES = new Set(["style", "nouns", "numbers", "disclosure", "award-prose", "alttext", "caveat", "figures", "furniture"]);

function printedText() {
  document.querySelectorAll("details").forEach(d => { d.open = true; });
  document.querySelectorAll(".pv-made[hidden]").forEach(e => { e.hidden = false; });
  const parts = [document.title, document.body.innerText];
  for (const e of document.querySelectorAll("body svg text, body svg title, body svg desc")) parts.push(e.textContent);
  for (const e of document.querySelectorAll("body [aria-label], body [alt]"))
    parts.push(e.getAttribute("aria-label") || "", e.getAttribute("alt") || "");
  return parts.join("\n");
}

async function printed(browser, file) {
  const url = pathToFileURL(resolve(file)).href, out = [];
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const tab = await browser.newPage({viewport: {width, height}});
    try { await gotoReady(tab, url); out.push(await tab.evaluate(printedText)); } finally { await tab.close(); }
  }
  return out.join("\n--\n");
}

async function check(page, bundle) {
  const read = file => readFileSync(file, "utf8");
  const source = read("tools/selftest.mjs");
  // shortcut: read fixture declarations until the suite exports them.
  const definitions = source.match(/^const turned = [\s\S]+?(?=^const only = process\.argv)/m)?.[0];
  const helper = source.match(/^const inBody = [^\n]+$/m)?.[0];
  if (!definitions?.includes("const CASES = [") || !helper) throw new Error("cannot locate selftest fixture declarations");
  const cases = compileFunction(definitions + "\n" + helper + "\nreturn CASES;", ["readFileSync"],
    {filename: "tools/selftest.mjs (fixture declarations)"})((file, encoding) => {
      if (isAbsolute(file) || normalize(file).startsWith("..")) throw new Error("fixture read outside checkout");
      return readFileSync(file, encoding);
    });
  const defaultFile = "dist/" + page + ".html";
  const applies = c => c.page === page || (c.file && (
    normalize(c.file).startsWith(page + "/") || normalize(c.file) === defaultFile));
  const reads = (c, file) => TEXT_GATES.has(c.gate) && !c.unrendered && resolve(file) === resolve(defaultFile);
  const mine = cases.filter(applies);
  const browser = mine.some(c => reads(c, c.file ?? defaultFile)) ? await launch() : null;
  const scratch = browser ? mkdtempSync(join(tmpdir(), "onetap-preflight-")) : null;
  const before = new Map();
  let checked = 0, failed = 0;
  try {
    for (const c of mine) {
      const file = c.file ?? defaultFile;
      checked++;
      try {
        const source = bundle && resolve(file) === resolve(defaultFile) ? bundle : file;
        const original = read(source), hurt = c.inject(original);
        if (hurt === original) throw new Error("the fixture is stale (injection changed nothing)");
        if (reads(c, file)) {
          const injected = join(scratch, "injected.html");
          writeFileSync(injected, hurt);
          if (!before.has(source)) before.set(source, await printed(browser, source));
          // an injection that stops the page rendering has changed what it prints
          const after = await printed(browser, injected).catch(error => "RENDER FAILED " + error.message);
          if (before.get(source) === after)
            throw new Error("the injection changes bytes the page never prints, so a gate that reads printed text cannot see it");
        }
        console.log("OK " + c.gate + " " + file + " — " + c.defect);
      } catch (error) {
        failed++;
        console.log("FAIL " + c.gate + " " + file + " — " + error.message + " — " + c.defect);
      }
    }
  } finally {
    await browser?.close();
    if (scratch) rmSync(scratch, {recursive: true, force: true});
  }
  console.log(page + ": " + checked + " fixture(s), " + failed + " failed");
  return Number(failed > 0);
}

if (isMain) {
  const [page, flag, bundle, ...extra] = process.argv.slice(2);
  if (!/^[a-z0-9-]+$/.test(page || "") || (flag !== undefined && (flag !== "--bundle" || !bundle)) || extra.length) {
    console.error(usage);
    process.exitCode = 2;
  } else {
    try { process.exitCode = await check(page, bundle); }
    catch (error) {
      console.error("UNINSPECTABLE " + error.message);
      process.exitCode = 1;
    }
  }
}
