/* EVERY STORY HAS A PITCH RECORD, AND ITS HEADLINE IS THE ONE THE PAGE PRINTS.
 *
 *   node tools/pitch.mjs [names...]
 *
 * The owner ruled on 10 December 2026 that the data-journalism-house skill's pitch gate
 * must leave a record a check can read: 24 pages shipped through a redesign whose lanes
 * never loaded the skill, and nothing could tell. Each page the hub lists keeps
 * `<page>/pitch.json`:
 *
 *   {"reader": "who reads this and why", "stakes": "one sentence: what turns on it",
 *    "idea": "the one point, in one sentence", "headline": "the h1, as printed"}
 *
 * For every page with a card on the hub (or every page named) it asserts the record
 * exists, each field is non-empty text, stakes and idea are one sentence each, and the
 * page's one h1 (from its bundle, tags stripped, entities decoded, spaces collapsed)
 * equals `headline`. A new headline needs a new pitch, not only a new h1.
 *
 * `_data/pitch-pending.json` lists pages whose record is not yet written. It may only
 * shrink: a pending page that has a record fails (take it off the list), and so does a
 * pending name the hub does not list. A page it cannot read fails as uninspectable.
 * It checks that the record is there and agrees with the page, not that the pitch is
 * good: that is the reviewer's call in the pull request that writes it.
 */
import {readFileSync, existsSync} from "fs";

const FIELDS = ["reader", "stakes", "idea", "headline"];
const ONE_SENTENCE = ["stakes", "idea"];
const norm = s => String(s).replace(/\s+/g, " ").trim();
const ENT = {amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘",
             ldquo: "“", rdquo: "”", mdash: "—", ndash: "–", hellip: "…", minus: "−", thinsp: " "};
const decode = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] !== "#" ? ENT[e.toLowerCase()] ?? m
  : String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)));
/* a sentence ends at . ! or ? then a space and a capital; "U.S. Census", "J. Smith", "Dr. Lee" and "$16.4" do not split */
const sentences = s => norm(s).split(/(?<!\b[A-Z]\.)(?<!\b(?:Dr|Mr|Mrs|Ms|St|No|vs|etc)\.)(?<=[.!?])\s+(?=[A-Z“"])/).length;

if (!existsSync("dist/index.html")) {
  console.log("cannot inspect: dist/index.html missing, so the hub's story list is unknown (run tools/bundle.mjs)");
  process.exit(1);
}
const listed = [...readFileSync("dist/index.html", "utf8")
  .matchAll(/<a class="card"[^>]*data-slug="([^"]+)"/g)].map(m => m[1]);
let pending;
try { pending = JSON.parse(readFileSync("_data/pitch-pending.json", "utf8")).pending; }
catch (e) { console.log(`cannot inspect: _data/pitch-pending.json unreadable (${e.message.split("\n")[0]})`); process.exit(1); }
if (!Array.isArray(pending)) { console.log("cannot inspect: _data/pitch-pending.json has no pending list"); process.exit(1); }

const names = process.argv.slice(2).filter(a => !a.startsWith("--"));
let bad = 0, checked = 0, waiting = 0;
const fault = (n, msg) => { bad++; console.log(`${n.padEnd(18)} FAIL  ${msg}`); };
for (const p of pending) if (!listed.includes(p)) fault(p, "on the pending list but not listed on the hub: take it off");

for (const n of names.length ? names : listed) {
  if (!listed.includes(n)) { console.log(`${n.padEnd(18)} SKIP  not listed on the hub, not required`); continue; }
  const file = `${n}/pitch.json`, has = existsSync(file);
  if (pending.includes(n)) {
    if (has) fault(n, `${file} exists, so take ${n} off _data/pitch-pending.json`);
    else { waiting++; console.log(`${n.padEnd(18)} PEND  no record yet (allowed by _data/pitch-pending.json)`); }
    continue;
  }
  checked++;
  if (!has) { fault(n, `no pitch record: write ${file} with the data-journalism-house pitch gate`); continue; }
  let rec;
  try { rec = JSON.parse(readFileSync(file, "utf8")); }
  catch (e) { fault(n, `cannot inspect: ${file} unreadable (${e.message.split("\n")[0]})`); continue; }
  const probs = [];
  for (const f of FIELDS) if (typeof rec[f] !== "string" || !norm(rec[f])) probs.push(`${f} is empty`);
  for (const f of ONE_SENTENCE)
    if (typeof rec[f] === "string" && norm(rec[f]) && sentences(rec[f]) > 1) probs.push(`${f} is more than one sentence`);
  if (!existsSync(`dist/${n}.html`)) probs.push(`cannot inspect: dist/${n}.html missing`);
  else {
    const h1s = [...readFileSync(`dist/${n}.html`, "utf8").matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)]
      .map(m => norm(decode(m[1].replace(/<[^>]*>/g, ""))));
    if (h1s.length !== 1) probs.push(`cannot inspect: the page has ${h1s.length} h1 elements, not one`);
    else if (typeof rec.headline === "string" && h1s[0] !== norm(rec.headline))
      probs.push(`the h1 does not match the pitch record's headline\n${"".padEnd(24)}page:   ${h1s[0]}\n${"".padEnd(24)}record: ${norm(rec.headline)}`);
  }
  if (probs.length) probs.forEach(p => fault(n, p));
  else console.log(`${n.padEnd(18)} ok    ${norm(rec.headline)}`);
}
console.log(`\n${checked} checked, ${waiting} pending, ${bad} fault(s)`);
process.exit(bad ? 1 : 0);
