/* DOES EVERY FOOTER CARRY THE CORRECTIONS THE LOG GIVES IT?
 *
 *   node tools/footers.mjs [pages...]
 *
 * _data/corrections_by_page.json lists each page's notes from CORRECTIONS.md; PV.correctionsSummary
 * writes into #footcorr each one dated after the newest note the footer already carries by hand.
 * Twice that went wrong in silence: 28 of 31 new notes never reached a footer (Astra refute of
 * PR #101), then Accountability lost six because a commitment due in 2029, in the text of a note,
 * read as the newest correction (round 2). This loads each page from the source tree at 390 x 844,
 * first with scripting off to read the dates in the headings of its hand-written notes, then with
 * scripting on, and fails on any log note dated after them whose first sentence the footer does
 * not show (folds open). It fails closed: a page it cannot load, or a footer it cannot find, fails.
 */
import {readFileSync, existsSync} from "node:fs";
import {resolve} from "node:path";
import {launch} from "./_browser.mjs";

const WEB = resolve(".");
const origin = "http://evidence-room.test";
const log = JSON.parse(readFileSync("_data/corrections_by_page.json", "utf8")).pages;
const names = process.argv.slice(2).filter(a => !a.startsWith("--"));
const pages = (names.length ? names : Object.keys(log)).filter(p => existsSync(`${p}/index.html`)).sort();
const norm = s => String(s).replace(/\s+/g, " ").trim();

/* In the page: the newest date in the headings of the footer's notes, read from the first words of each. */
function headingDates() {
  const sec = document.getElementById("footcorr");
  if (!sec) return null;
  const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const iso = (y, m, d) => `${y}-${String(M.indexOf(m) + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const out = [];
  for (const n of sec.querySelectorAll(":scope > p, :scope > .entry")) {
    const head = (n.querySelector(".when") || n).textContent.replace(/\s+/g, " ").trim().slice(0, 48);
    const a = head.match(new RegExp(`\\b(\\d{1,2}) (${M.join("|")}) (\\d{4})`)), b = head.match(new RegExp(`\\b(${M.join("|")}) (\\d{1,2}), (\\d{4})`));
    if (a) out.push(iso(a[3], a[2], a[1])); else if (b) out.push(iso(b[3], b[1], b[2]));
  }
  return out.sort().pop() || "";
}

const b = await launch();
let bad = 0, pairs = 0;
try {
  for (const page of pages) {
    const read = async js => {
      const ctx = await b.newContext({viewport: {width: 390, height: 844}, javaScriptEnabled: js});
      await ctx.route(`${origin}/**`, route => {
        const path = decodeURIComponent(new URL(route.request().url()).pathname);
        const file = resolve(WEB, "." + (path.endsWith("/") ? path + "index.html" : path));
        return file.startsWith(WEB + "/") && existsSync(file) ? route.fulfill({path: file}) : route.fulfill({status: 404});
      });
      const p = await ctx.newPage();
      try {
        await p.goto(`${origin}/${page}/`, {waitUntil: "networkidle"});
        if (!js) return await p.evaluate(headingDates);
        await p.waitForTimeout(300);   // the log is read after the page's data
        return await p.evaluate(() => {
          document.querySelectorAll("#footcorr details").forEach(d => { d.open = true; });
          return document.getElementById("footcorr")?.textContent ?? null;
        });
      } finally { await ctx.close(); }
    };
    let own, foot;
    try { own = await read(false); foot = await read(true); }
    catch (e) { bad++; console.log(`${page.padEnd(18)} FAIL  cannot load: ${e.message.split("\n")[0]}`); continue; }
    if (own === null || foot === null) { bad++; console.log(`${page.padEnd(18)} FAIL  no #footcorr footer`); continue; }
    const owed = log[page].filter(e => !e.before_publication && e.date > own && e.first);
    const missing = owed.filter(e => !norm(foot).includes(norm(e.first).slice(0, 80)));
    pairs += owed.length;
    if (missing.length) {
      bad++;
      for (const e of missing) console.log(`${page.padEnd(18)} FAIL  the ${e.date} note "${norm(e.first).slice(0, 60)}..." is not in the footer` +
        ` (newest hand-written heading: ${own || "none"})`);
    } else console.log(`${page.padEnd(18)} PASS  ${owed.length} log note(s) after ${own || "no hand-written note"}`);
  }
} finally { await b.close(); }
console.log(`\n${pages.length - bad} of ${pages.length} footers carry every log note owed them (${pairs} page-note pairs)`);
process.exitCode = bad || !pages.length ? 1 : 0;
