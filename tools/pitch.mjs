/* EVERY STORY HAS A PITCH RECORD, AND ITS HEADLINE IS THE ONE THE PAGE PRINTS.
 *
 *   node tools/pitch.mjs [names...]
 *
 * The owner ruled on 10 December 2026 that the data-journalism-house skill's pitch gate
 * must leave a record a check can read: 24 pages shipped through a redesign whose lanes
 * never loaded the skill, and nothing could tell. Each story keeps `<page>/pitch.json`:
 *
 *   {"reader": "who reads this and why", "stakes": "one sentence: what turns on it",
 *    "idea": "the one point, in one sentence", "headline": "the h1, as printed"}
 *
 * The stories are every slug in index/story-order.json. The hub must carry one card
 * (a.card[data-slug]) for each, linking to that story, and no other card. Each story's
 * bundle is loaded in Chromium and read once it is ready, so a headline a script writes
 * counts; it must have exactly one h1. Unless the story is pending, it must have a record,
 * every field non-empty text, stakes and idea one sentence each, and the h1's text equal
 * to `headline`. A new headline needs a new pitch, not only a new h1.
 *
 * `_data/pitch-pending.json` lists stories whose record is not yet written. It may only
 * shrink: against its copy at the merge base with PITCH_BASE (default origin/main), a
 * new or repeated name fails, and so does a pending story that has a record. When the
 * base has no such file (the pull request that adds it), the file is its own baseline.
 * Anything it cannot read fails as uninspectable. It runs site-wide, never sharded, so
 * no story can fall between page lists. It checks the record exists and agrees with the
 * page, not that the pitch is good: that is the reviewer's call.
 */
import {readFileSync, existsSync} from "fs";
import {spawnSync} from "child_process";
import {pathToFileURL} from "url";
import {launch} from "./_browser.mjs";
import {gotoReady} from "./_ready.mjs";

const FIELDS = ["reader", "stakes", "idea", "headline"];
const ONE_SENTENCE = ["stakes", "idea"];
const norm = s => String(s).replace(/\s+/g, " ").trim();
/* A sentence ends at . ! or ?, maybe a closing quote or bracket, then a space and anything
   but a lower-case letter. Only titles and a lone initial ("J. Smith") do not end one;
   "U.S." does, so write "US". A false failure costs a rewrite; a false pass costs the rule. */
const sentences = s => norm(s).split(/(?<!\b(?:Dr|Mr|Mrs|Ms|Prof|St|Jr|Sr|No|vs)\.)(?<!(?:^|\s)[A-Z]\.)(?<=[.!?]["”’)]?)\s+(?=[^a-z])/).length;

let bad = 0, checked = 0, waiting = 0;
const say = (n, word, msg) => console.log(`${String(n).padEnd(18)} ${word.padEnd(5)} ${msg}`);
const fault = (n, msg) => { bad++; say(n, "FAIL", msg); };
const readJSON = f => { try { return JSON.parse(readFileSync(f, "utf8")); } catch (e) { return {error: e.message.split("\n")[0]}; } };
const done = () => { console.log(`\n${checked} checked, ${waiting} pending, ${bad} fault(s)`); process.exit(bad ? 1 : 0); };

const order = readJSON("index/story-order.json");
const stories = order.error ? null : Object.values(order).flatMap(g => g && typeof g === "object" ? Object.keys(g) : []);
if (!stories?.length) { fault("site", `cannot inspect: index/story-order.json gives no stories (${order.error || "empty"})`); done(); }
const pend = readJSON("_data/pitch-pending.json");
if (!Array.isArray(pend.pending)) { fault("site", `cannot inspect: _data/pitch-pending.json has no pending list (${pend.error || "no list"})`); done(); }
const pending = pend.pending;

/* the pending list may only shrink: compare with its copy at the merge base */
const git = (...a) => spawnSync("git", a, {encoding: "utf8"});
const ref = process.env.PITCH_BASE || "origin/main";
const mb = git("merge-base", ref, "HEAD");
if (mb.status !== 0) fault("site", `cannot inspect: no merge base with ${ref}, so the pending list cannot be checked for growth`);
else {
  const at = git("show", `${mb.stdout.trim()}:_data/pitch-pending.json`);
  const absent = at.status !== 0 && /does not exist|exists on disk, but not in/.test(at.stderr);
  if (at.status !== 0 && !absent) fault("site", `cannot inspect: git show failed (${at.stderr.trim().split("\n")[0]})`);
  else {
    let base = pending;
    if (!absent) { try { base = JSON.parse(at.stdout).pending; } catch { base = null; } }
    if (!Array.isArray(base)) fault("site", "cannot inspect: the base copy of _data/pitch-pending.json has no pending list");
    else for (const p of pending) if (!base.includes(p)) fault(p, `added to _data/pitch-pending.json since ${ref}; the list may only shrink`);
  }
}
const seen = new Set();
for (const p of pending) {
  if (seen.has(p)) fault(p, "named twice in _data/pitch-pending.json");
  seen.add(p);
  if (!stories.includes(p)) fault(p, "on the pending list but not a story in index/story-order.json: take it off");
}

const b = await launch();
const open = async (file, fn) => {
  const p = await b.newPage({viewport: {width: 1440, height: 1000}});
  try { await gotoReady(p, pathToFileURL(`${process.cwd()}/${file}`).href); return await p.evaluate(fn); }
  finally { await p.close(); }
};
try {
  /* the hub: one card per story, each linking to its own story, and no other card */
  if (!existsSync("dist/index.html")) fault("hub", "cannot inspect: dist/index.html missing (run tools/bundle.mjs)");
  else {
    const cards = await open("dist/index.html", () => [...document.querySelectorAll("a.card")].map(a =>
      ({slug: a.getAttribute("data-slug"), path: new URL(a.href, location.href).pathname})));
    const bySlug = new Map();
    for (const c of cards) {
      if (!c.slug) { fault("hub", `a card linking to ${c.path} has no data-slug`); continue; }
      if (bySlug.has(c.slug)) fault(c.slug, "has two cards on the hub");
      bySlug.set(c.slug, c);
      if (!stories.includes(c.slug)) fault(c.slug, "has a hub card but is not a story in index/story-order.json");
      if (!new RegExp(`/${c.slug}(?:/(?:index\\.html)?|\\.html)$`).test(c.path)) fault(c.slug, `its card links to ${c.path}, not to ${c.slug}`);
    }
    for (const s of stories) if (!bySlug.has(s)) fault(s, "is a story with no card on the hub");
  }

  const names = process.argv.slice(2).filter(a => !a.startsWith("--"));
  for (const n of names) if (!stories.includes(n)) say(n, "SKIP", "not a story in index/story-order.json, not required");
  for (const n of names.length ? names.filter(x => stories.includes(x)) : stories) {
    const probs = [];
    let h1s = null;
    if (!existsSync(`dist/${n}.html`)) probs.push(`cannot inspect: dist/${n}.html missing`);
    else {
      try { h1s = await open(`dist/${n}.html`, () => [...document.querySelectorAll("h1")].map(h => h.textContent)); }
      catch (e) { probs.push(`cannot inspect: ${e.message.split("\n")[0]}`); }
      if (h1s && h1s.length !== 1) probs.push(`cannot inspect: the page has ${h1s.length} h1 elements, not one`);
    }
    const file = `${n}/pitch.json`, has = existsSync(file);
    if (pending.includes(n)) {
      if (has) probs.push(`${file} exists, so take ${n} off _data/pitch-pending.json`);
      if (probs.length) probs.forEach(p => fault(n, p));
      else { waiting++; say(n, "PEND", "no record yet (allowed by _data/pitch-pending.json)"); }
      continue;
    }
    checked++;
    if (!has) probs.push(`no pitch record: write ${file} with the data-journalism-house pitch gate`);
    else {
      const rec = readJSON(file);
      if (rec.error) probs.push(`cannot inspect: ${file} unreadable (${rec.error})`);
      else {
        for (const f of FIELDS) if (typeof rec[f] !== "string" || !norm(rec[f])) probs.push(`${f} is empty`);
        for (const f of ONE_SENTENCE)
          if (typeof rec[f] === "string" && norm(rec[f]) && sentences(rec[f]) > 1) probs.push(`${f} is more than one sentence`);
        if (h1s?.length === 1 && typeof rec.headline === "string" && norm(h1s[0]) !== norm(rec.headline))
          probs.push(`the h1 does not match the pitch record's headline\n${"".padEnd(24)}page:   ${norm(h1s[0])}\n${"".padEnd(24)}record: ${norm(rec.headline)}`);
      }
    }
    if (probs.length) probs.forEach(p => fault(n, p));
    else say(n, "ok", norm(h1s[0]));
  }
} finally { await b.close(); }
done();
