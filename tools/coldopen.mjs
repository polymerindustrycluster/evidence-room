/* THE COLD OPEN — a reader meets evidence in the first screen.
 *
 * page-design.md has said so since it was written. Measured on 2026-08-28, fifteen of
 * sixteen pages put their first chart below the fold, the median at 1,668px: two full
 * screens of prose before a single mark. No gate was looking, which is the same shape as
 * every other defect this harness has found in itself.
 *
 *   node tools/coldopen.mjs [names...]
 *
 * A RATCHET, not a pass/fail line. _data/coldopen.json records where each unfixed page
 * stands today; those pages may only improve. Fixed pages, and any page not listed, must
 * clear the limit outright, so a NEW page cannot be born in debt.
 *
 * "First chart" means the first SVG wider than 200px and taller than 80px outside the
 * masthead — the masthead mark and a 0x0 placeholder are not evidence.
 */
import {readFileSync, readdirSync, existsSync} from "fs";
import {pathToFileURL} from "url";
import {launch} from "./_browser.mjs";
import {CONVERTED} from "./_mode.mjs";

const CFG = JSON.parse(readFileSync("_data/coldopen.json", "utf8"));
const LIMIT = CFG.limit;
const FIXED = new Set(CFG.fixed);
/* PAGES WITH NO CHART BY DESIGN, named in coldopen.json with the reason. Only the
   no-chart failure is waived, and the waiver is printed; a chart that appears is held to
   the limit like any other. A name with no page fails, so the list cannot outlive it. */
const NOCHART = CFG.no_chart || {};
const names = process.argv.slice(2).filter(a => !a.startsWith("--"));
const list = names.length ? names
  : readdirSync("dist").filter(f => f.endsWith(".html")).map(f => f.slice(0, -5));

const b = await launch();
let bad = 0, loose = 0;
for (const n of list) {
  const p = await b.newPage({viewport: {width: 1440, height: 900}});
  await p.goto(pathToFileURL(process.cwd() + "/dist/" + n + ".html").href);
  await p.waitForTimeout(1000);
  const {top, hidden, opening} = await p.evaluate(cls => {
    const c = [...document.querySelectorAll("svg")].find(s => {
      const bx = s.getBoundingClientRect();
      return bx.width > 200 && bx.height > 80 && !s.closest(".mast");
    });
    /* A VISUAL THAT IS NOT SVG IS INVISIBLE TO EVERY GATE HERE. One page carried an
       isotype in its hero built from HTML <i> squares: this gate read the gap it left
       and reported the first chart 5,000px further down, while textsize and collide
       could not measure it at all. Repeated small empty elements are the signature, so
       name them rather than let a page keep an unmeasurable graphic. */
    const hidden = [];
    document.querySelectorAll(".hero *, .band *, .beat *").forEach(el => {
      const kids = [...el.children];
      if (kids.length < 12 || el.closest("svg")) return;
      const tag = kids[0].tagName;
      if (!kids.every(k => k.tagName === tag && !k.textContent.trim())) return;
      const ok = kids.every(k => { const b = k.getBoundingClientRect();
        return b.width > 0 && b.width < 24 && b.height < 24; });
      if (ok) hidden.push(`${kids.length}x <${tag.toLowerCase()}> in ` +
        `.${(el.getAttribute("class") || el.tagName).split(" ")[0]}`);
    });
    /* A CONVERTED PAGE (tools/_mode.mjs) opens on its best chart, inside the opening and on
       white, not in a dark panel (DECISIONS.md, 9 December 2026). */
    const opening = [];
    if (document.body.classList.contains(cls)) {
      if (!document.querySelector("main .hero")) opening.push("converted page has no main .hero");
      else if (!c || !c.closest(".hero")) opening.push("the first chart is not in the opening");
      for (let e = c; e && c; e = e.parentElement) {
        const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g);
        if (!m || (m[3] !== undefined && +m[3] === 0)) continue;
        const ch = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        const L = 0.2126 * ch(+m[0]) + 0.7152 * ch(+m[1]) + 0.0722 * ch(+m[2]);
        if (L < 0.4) { opening.push(`the opening chart sits on a dark ground (${e.localName}.${[...e.classList].join(".")})`); break; }
      }
    }
    return {top: c ? Math.round(c.getBoundingClientRect().top + scrollY) : null,
            hidden: [...new Set(hidden)], opening};
  }, CONVERTED);
  const room = n === "index" || n === "key-figures";
  const roomEvidence = async () => p.evaluate(n => {
    // The hub leads with a drawn chart that has a description; Key figures with its first data row.
    const el = document.querySelector(n === "index" ? ".hub-lead .hub-chart svg" : ".numbers-table tr.numbers-row");
    if (!el || (n === "index" && (!el.querySelector(":scope > title")?.textContent.trim() || !el.querySelector("rect")))) return null;
    const rect = el.getBoundingClientRect();
    return rect.width && rect.height ? Math.round(rect.top + scrollY) : null;
  }, n);
  if (room) {
    const desktop = await roomEvidence();
    await p.setViewportSize({width: 390, height: 844});
    const phone = await roomEvidence();
    const failure = [["desktop", desktop, LIMIT], ["phone", phone, 844]].find(
      ([, top, limit]) => top === null || top >= limit);
    const label = n === "index" ? "lead chart" : "first data row";
    if (failure) {
      const [view, top, limit] = failure;
      bad++;
      console.log(`${n.padEnd(18)} FAIL  ${label} ${top === null ? "missing" : `@${top}px`} on ${view} (limit ${limit}px)`);
    } else {
      console.log(`${n.padEnd(18)} PASS  ${label} @${desktop}px desktop, @${phone}px phone`);
    }
    await p.close();
    continue;
  }
  await p.close();
  if (hidden.length) loose++,
    console.log(`${" ".repeat(18)}      note: graphic built from HTML, unmeasurable by ` +
                `any gate here (${hidden.join("; ")}) — redraw it as SVG`);

  const ceiling = FIXED.has(n) ? LIMIT : (CFG.ceilings[n] ?? LIMIT);
  const kind = FIXED.has(n) || !(n in CFG.ceilings) ? "limit" : "debt";

  if (opening.length) {
    bad++;
    console.log(`${n.padEnd(18)} FAIL  ${opening.join("; ")}`);
  } else if (top === null && NOCHART[n]) {
    console.log(`${n.padEnd(18)} EXEMPT  no chart, by design: ${NOCHART[n]}`);
  } else if (top === null) {
    /* a page with no chart at all cannot satisfy a cold-open rule, and pretending it
       passes is the silent-pass failure this harness keeps meeting */
    bad++;
    console.log(`${n.padEnd(18)} FAIL  no chart on the page at all`);
  } else if (top > ceiling) {
    bad++;
    console.log(`${n.padEnd(18)} FAIL  first chart @${top}px, over its ${kind} of ${ceiling}px`);
  } else {
    const slack = ceiling - top;
    if (kind === "debt" && slack > 60) {
      loose++;
      console.log(`${n.padEnd(18)} PASS  @${top}px, ${slack}px under its recorded debt ` +
                  `of ${ceiling} — tighten _data/coldopen.json`);
    } else {
      console.log(`${n.padEnd(18)} PASS  @${top}px (${kind} ${ceiling}px)`);
    }
  }
}
await b.close();
for (const n of Object.keys(NOCHART)) {
  if (!existsSync(`${n}/index.html`)) { bad++; console.log(`${n.padEnd(18)} FAIL  no_chart names a page that does not exist`); }
}
const debts = Object.keys(CFG.ceilings).filter(k => list.includes(k)).length;
console.log(bad ? `\n${bad} page(s) open later than they are allowed to`
                : `\nall ${list.length} pages within their cold-open budget` +
                  (debts ? `; ${debts} still carry a recorded debt` : ""));
if (loose) console.log(`${loose} page(s) improved past their recorded debt — lower it so the ratchet holds.`);
process.exit(bad ? 1 : 0);
