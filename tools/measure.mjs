/* Check expanded prose and the plant box against the desktop text column. */
import {CONVERTED} from "./_mode.mjs";
import {readFileSync, readdirSync} from "fs";
import {resolve, dirname} from "path";
import {fileURLToPath, pathToFileURL} from "url";
import {launch} from "./_browser.mjs";

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TOL = 15;

let allow = {};
try { allow = JSON.parse(readFileSync(`${WEB}/_data/measure-whitelist.json`, "utf-8")).allowed || {}; }
catch { /* no whitelist is a valid state: everything must hold the measure */ }

const args = process.argv.slice(2).filter(a => !a.startsWith("--"));
const pages = (args.length ? args
  : readdirSync(`${WEB}/dist`).filter(f => f.endsWith(".html") && f !== "index.html").map(f => f.slice(0, -5)));

const b = await launch();
let fail = 0, checked = 0, tolerated = 0;
for (const name of pages) {
  const p = await b.newPage({viewport: {width: 1440, height: 1000}});
  await p.goto(pathToFileURL(`${WEB}/dist/${name}.html`).href);
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelectorAll("details").forEach(d => d.open = true));
  await p.waitForTimeout(300);
  const {measure: MEASURE, edge, mid, plant} = await p.evaluate(cls => {
    const mast = document.querySelector(".mast .wrap"), box = document.querySelector(".pv-plant");
    if (document.querySelector("footer.foot")) {
      if (!mast) throw new Error("No masthead wrap");
      const m = mast.getBoundingClientRect();
      /* a converted page (tools/_mode.mjs) centres its column: prose shares the masthead's centre */
      if (document.body.classList.contains(cls)) return {measure:678, mid:m.left + m.width / 2, plant:box?.getBoundingClientRect().width};
      return {measure:678, edge:m.left + parseFloat(getComputedStyle(mast).paddingLeft),
        plant:box?.getBoundingClientRect().width};
    }
    const probe = document.createElement("div");
    probe.style.width = "var(--measure)";
    document.body.append(probe);
    const measure = probe.getBoundingClientRect().width;
    probe.remove();
    return {measure};
  }, CONVERTED);
  if (plant !== undefined && Math.abs(plant - MEASURE) > 2) {
    console.log(`OFF-MEASURE ${name} plant box at ${plant}px, expected ${MEASURE}px`);
    fail++;
  }
  const rows = await p.evaluate((allowKeys) => {
    const out = [];
    document.querySelectorAll("p").forEach(e => {
      if (e.closest(".chart,svg,.legend")) return;
      const cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden") return;
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (e.textContent.trim().length <= 80) return;
      /* which whitelist keys could claim this element: its own classes, or a classed/
         named ancestor (aside cards, source boxes) */
      const keys = [...e.classList];
      allowKeys.forEach(k => { if (!keys.includes(k) && e.closest("." + CSS.escape(k) + ", " + k)) keys.push(k); });
      const panel = e.closest(".hero-viz,.chainwrap");
      const panelWidth = panel && Math.min(678, panel.getBoundingClientRect().width - 36);
      out.push({panelWidth,w: Math.round(r.width), left: Math.round(r.left),
                cls: e.className || "(bare)", keys,
                txt: e.textContent.trim().slice(0, 44)});
    });
    return out;
  }, Object.keys(allow));
  // Standalone indexes keep their own prose alignment.
  const railCounts = new Map();
  rows.forEach(r => { if (Math.abs(r.w - MEASURE) <= TOL)
    railCounts.set(r.left, (railCounts.get(r.left) || 0) + 1); });
  const RAIL = edge ?? [...railCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  for (const row of rows) {
    checked++;
    const excuse = row.keys.find(k => allow[k] && (allow[k].includes("*") || allow[k].includes(name)));
    if (Math.abs(row.w - (row.panelWidth ?? MEASURE)) > TOL) {
      if (excuse) { tolerated++; continue; }
      console.log(`  \x1b[31mOFF-MEASURE\x1b[0m ${name}  <p class="${row.cls}"> at ${row.w}px against the ${MEASURE}px measure  "${row.txt}"`);
      fail++; continue;
    }
    if (mid !== undefined && Math.abs(row.left + row.w / 2 - mid) > TOL) {
      if (excuse) { tolerated++; continue; }
      console.log(`  \x1b[31mOFF-CENTRE\x1b[0m ${name}  <p class="${row.cls}"> centred at ${row.left + row.w / 2} against the page's ${mid}px centre  "${row.txt}"`);
      fail++;
    } else if (mid === undefined && RAIL !== undefined && Math.abs(row.left - (RAIL + (row.panelWidth ? 18 : 0))) > TOL) {
      if (excuse) { tolerated++; continue; }
      console.log(`  \x1b[31mOFF-RAIL\x1b[0m ${name}  <p class="${row.cls}"> at left=${row.left} against the page's ${RAIL}px rail  "${row.txt}"`);
      fail++;
    }
  }
  await p.close();
}
await b.close();

console.log();
if (fail) {
  console.log(`\x1b[31mmeasure: ${fail} paragraph(s) off the measure\x1b[0m (${checked} checked).`);
  console.log("Fix the width, or — for a deliberate register a human has adjudicated — add it to _data/measure-whitelist.json.");
  process.exit(1);
}
console.log(`\x1b[32mmeasure: clean\x1b[0m  (${pages.length} pages, ${checked} paragraphs${tolerated ? `, ${tolerated} on whitelisted registers` : ""})`);
