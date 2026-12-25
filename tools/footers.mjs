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
 *
 * Two more, from 25 December 2026. A note whose first sentence says "this page" about another page
 * (`about` in the log file) must name that page beside its date: Laborshed's "This page now covers
 * PIC-18, in place of PIC-12" stood on Sources, which had not moved. And a hand-written fold above the
 * footer's first note must name its log entry (data-note), carry that entry's date in its summary, so
 * it is dated with scripts off, and sit under that entry's note once the log is read.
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

/* In the page, scripts off: each fold that stands before the footer's first note, with its summary. */
function looseFolds() {
  const kids = [...(document.getElementById("footcorr")?.children || [])].filter(e => !e.matches("h2, h3"));
  const first = kids.findIndex(e => e.matches("p, .entry"));
  return kids.slice(0, first < 0 ? kids.length : first).filter(e => e.matches("details"))
    .map(e => ({note: e.dataset.note || "", summary: e.querySelector("summary")?.textContent.replace(/\s+/g, " ").trim() || ""}));
}
/* In the page, scripts on: each log note's id and heading, and the note each named fold sits under. */
function placed() {
  const sec = document.getElementById("footcorr"), heads = {}, under = {};
  for (const n of sec?.querySelectorAll("p[data-note]") || [])
    heads[n.dataset.note] = {text: n.querySelector("b")?.textContent.replace(/\s+/g, " ").trim() || "", href: n.querySelector("b a")?.getAttribute("href") || ""};
  for (const d of sec?.querySelectorAll("details[data-note]") || []) {
    let e = d.previousElementSibling;
    while (e && e.matches("details")) e = e.previousElementSibling;
    under[d.dataset.note] = e?.dataset.note || "";
  }
  return {heads, under};
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDate = iso => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };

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
        if (!js) return {own: await p.evaluate(headingDates), folds: await p.evaluate(looseFolds)};
        await p.waitForTimeout(300);   // the log is read after the page's data
        return await p.evaluate(() => {
          document.querySelectorAll("#footcorr details").forEach(d => { d.open = true; });
          return document.getElementById("footcorr")?.textContent ?? null;
        }).then(async foot => ({foot, ...await p.evaluate(placed)}));
      } finally { await ctx.close(); }
    };
    let own, folds, foot, heads, under;
    try { ({own, folds} = await read(false)); ({foot, heads, under} = await read(true)); }
    catch (e) { bad++; console.log(`${page.padEnd(18)} FAIL  cannot load: ${e.message.split("\n")[0]}`); continue; }
    if (own === null || foot === null) { bad++; console.log(`${page.padEnd(18)} FAIL  no #footcorr footer`); continue; }
    const owed = log[page].filter(e => !e.before_publication && e.date > own && e.first);
    const missing = owed.filter(e => !norm(foot).includes(norm(e.first).slice(0, 80)));
    pairs += owed.length;
    const wrong = [];
    for (const e of owed.filter(e => e.about)) {
      if (!heads[e.id]?.text.includes(`about the ${e.about.label} page`) || heads[e.id].href !== `../${e.about.page}/`)
        wrong.push(`the ${e.date} note "${norm(e.first).slice(0, 50)}..." is about ${e.about.page} and does not say so`);
    }
    for (const f of folds) {
      const e = log[page].find(e => e.id === f.note);
      if (!e) wrong.push(`the fold "${f.summary}" stands above the first note and names no log entry of this page (data-note)`);
      else if (!f.summary.includes(longDate(e.date))) wrong.push(`the fold "${f.summary}" does not carry its date, ${longDate(e.date)}`);
      else if (under[f.note] !== f.note) wrong.push(`the fold for ${f.note} sits under ${under[f.note] || "no log note"}`);
    }
    for (const w of wrong) console.log(`${page.padEnd(18)} FAIL  ${w}`);
    if (wrong.length || missing.length) {
      bad++;
      for (const e of missing) console.log(`${page.padEnd(18)} FAIL  the ${e.date} note "${norm(e.first).slice(0, 60)}..." is not in the footer` +
        ` (newest hand-written heading: ${own || "none"})`);
    } else console.log(`${page.padEnd(18)} PASS  ${owed.length} log note(s) after ${own || "no hand-written note"}`);
  }
} finally { await b.close(); }
console.log(`\n${pages.length - bad} of ${pages.length} footers carry every log note owed them (${pairs} page-note pairs)`);
process.exitCode = bad || !pages.length ? 1 : 0;
