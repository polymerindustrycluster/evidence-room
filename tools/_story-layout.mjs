// Render the same story blocks for the centre and width checks.
import {readdirSync, existsSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {launch} from "./_browser.mjs";
import {gotoReady} from "./_ready.mjs";
import {OPENING, lacks, missingLine, storyOpening} from "./_mode.mjs";

/* what a story must have for the column to be measured at all */
const LAYOUT_NEEDS = [OPENING.hero, OPENING.h1, OPENING.stand, OPENING.chart];

export const standalone = ["index", "key-figures", "corrections"];
/* Every page centres its column, so each row carries its own centre, the masthead's centre,
   and whether it is in the masthead. */
export function geometry() {
  const mast = document.querySelector(".mast .wrap");
  if (!mast) throw new Error("Missing masthead wrap");
  const edge = mast.getBoundingClientRect().left + parseFloat(getComputedStyle(mast).paddingLeft);
  const mb = mast.getBoundingClientRect(), mid = mb.left + mb.width / 2;
  const wrapRight = mb.right - parseFloat(getComputedStyle(mast).paddingRight);
  /* The mark sits inside the home link, before its words, and is measured against the
     words; every other masthead block, each nav link included, against the whole home link
     (PR #100 review; PR review, 12 December 2026). */
  const home = document.querySelector(".mast .mast-home");
  const words = home?.querySelector("strong") || home;
  const overlap = e => { const t = e.matches(".pv-markwrap") ? words : home;
    if (!t || e.contains(t) || t.contains(e)) return 0;
    const a = e.getBoundingClientRect(), b = t.getBoundingClientRect();
    return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
           Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)); };
  const selectors = [".mast .wrap > *", ".mast .pv-markwrap", ".mast .mast-nav > a", ".mast .pv-status", "main .wrap > *", "main.wrap > *",
    ".hero .wrap > *", "footer .wrap > *", ".closer .wrap", ".chainwrap > svg", ".mapgrid svg[role=img]", ".chart svg[role=img]", ".pv-plant > *", ".pv-table > summary", ".hero-viz > *",
    ".wrap .fig-title", ".wrap .fig-sub", ".wrap .legend", ".wrap .chart", ".wrap .src"];
  const rows = [];
  for (const e of document.querySelectorAll(selectors.join(","))) {
    if (e.closest("noscript") || e.matches(".pv-sr,.pv-skipchart")) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || !e.checkVisibility()) continue;
    const panel = e.parentElement?.closest(".hero-viz,.chainwrap");
    const inset = panel ? 18 : 0;
    const measure = panel ? Math.min(678,panel.getBoundingClientRect().width - 2*inset) : 678;
    rows.push({block:e.localName + (e.id ? "#" + e.id : "") + [...e.classList].map(c => "."+c).join(""),
      left:r.left, width:r.width, edge:edge+inset, measure, centre:r.left + r.width / 2, mid,
      inMast:!!e.closest(".mast"), wrapRight, clash:e.closest(".mast") ? overlap(e) : 0,
      panned:(() => { const c = e.matches("svg") && e.parentElement?.closest(".chart"); return !!c && c.scrollWidth > c.clientWidth + 1; })(), chart:e.matches(".chart:not(.narrow), .chart:not(.narrow) svg, .chainwrap, .chainwrap > svg"), narrow:e.matches(".chart.narrow"),
      wideTable:e.matches(".wide-table:is(.board,.table-scroll,.tablewrap)"),
      text:e.matches("h1,h2,p.stand,p.lede,.pv-plant,.legend,.pv-table > summary")});
  }
  if (!rows.length) throw new Error("No rendered blocks");
  return rows;
}

// Filled content blocks in a wrap. A band paints the page background; its wrap lays out the story.
export function panelGeometry() {
  const faults = [], name = e => e.id || e.className.baseVal || String(e.className) || e.localName;
  let panels = 0, lines = 0;
  for (const panel of document.querySelectorAll("main .wrap > :is(div,section,aside,figure,article,details), .hero .wrap > div")) {
    const cs = getComputedStyle(panel), box = panel.getBoundingClientRect();
    if (!box.width || !box.height || cs.backgroundColor === "rgba(0, 0, 0, 0)" || !panel.checkVisibility()) continue;
    panels++;
    const opening = panel.matches(".hero-viz,.chainwrap");
    const pad = Math.max(opening ? 18 : 0, parseFloat(cs.paddingLeft));
    const fail = (rule, child) => faults.push(rule + " in " + name(panel) + " (" + child + ")");
    if (opening && (parseFloat(cs.paddingLeft) !== 18 || parseFloat(cs.paddingRight) !== 18))
      fail("panel-padding", "expected 18px on both sides");
    const line = (r, text) => {
      if (!r.width || !r.height) return;
      lines++;
      if (r.left < box.left + pad - 1 || r.right > box.right - 4 + 0.5)
        fail("panel-text-inset", text.trim().slice(0,32));
    };
    let first;
    for (const el of panel.querySelectorAll("*")) {
      if (el.closest("defs,clipPath,mask,title,desc,noscript,script,style,.pv-sr,.pv-skipchart") ||
          !el.checkVisibility({visibilityProperty:true,opacityProperty:true})) continue;
      // A closed disclosure has no painted body, even when Chromium retains its layout boxes.
      if (el.closest("details:not([open]) > :not(summary)")) continue;
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      if (r.left < box.left-1 || r.right > box.right+1 || r.top < box.top-1 || r.bottom > box.bottom+1)
        fail("panel-overflow", name(el));
      if (el.matches("svg text")) line(r,el.textContent);
    }
    const walker = document.createTreeWalker(panel,NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode, el = node.parentElement;
      if (!node.textContent.trim() || el.closest("svg,script,style,noscript,.pv-sr,.pv-skipchart,details:not([open]) > :not(summary)") ||
          !el.checkVisibility({visibilityProperty:true,opacityProperty:true})) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) line(rect,node.textContent);
    }
    for (const el of panel.children) {
      if (!el.matches("p,h1,h2,h3,h4,h5,h6,blockquote,figcaption") || !el.textContent.trim() || !el.checkVisibility()) continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      const rect = [...range.getClientRects()].find(r=>r.width && r.height);
      if (!rect) { fail("panel-uninspectable",name(el)); continue; }
      if (first === undefined) first = rect.left;
      if (Math.abs(rect.left-first)>2) fail("panel-text-alignment",name(el));
    }
  }
  return {panels,lines,faults:[...new Set(faults)]};
}

// Measure the scrollport, then each cell. An oversized table inside a full-width scrollport is valid.
function tableGeometry() {
  const faults = [];
  let tables = 0, cells = 0;
  const figure = Math.min(980, innerWidth - 64);
  for (const table of document.querySelectorAll("main table")) {
    if (!table.checkVisibility() || !table.offsetWidth || table.closest("details:not([open])")) continue;
    tables++;
    let box = table;
    for (let el = table.parentElement; el && !el.matches(".wrap"); el = el.parentElement) {
      if (["scroll", "auto"].includes(getComputedStyle(el).overflowX)) {
        box = el;
        break;
      }
    }
    const width = box.getBoundingClientRect().width;
    const panel = table.closest(".hero-viz,.chainwrap");
    const measure = panel ? Math.min(678, panel.clientWidth - 36) : 678;
    const name = table.id || table.className || table.caption?.textContent.trim().slice(0,40) || "table";
    if (Math.abs(width - measure) > 2 && Math.abs(width - figure) > 2)
      faults.push(name + " table box at " + width + "px");
    if (box.scrollWidth > box.clientWidth + 1 && width < figure - 2)
      faults.push(name + " table scrolls below figure width");
    for (const cell of table.querySelectorAll("th,td")) {
      if (!cell.checkVisibility() || !cell.clientWidth) continue;
      cells++;
      if (cell.scrollWidth > cell.clientWidth + 1)
        faults.push(name + " cell spills: " + cell.textContent.trim().slice(0,40));
    }
  }
  return {tables, cells, faults};
}

export async function audit(root, names, widths, check, inspect) {
  const pages = names.length ? names : readdirSync(root,{withFileTypes:true})
    .filter(d=>d.isDirectory() && !d.name.startsWith("_") && d.name !== "dist" && existsSync(resolve(root,d.name,"index.html")))
    .map(d=>d.name);
  const browser = await launch();
  let faults=0, checked=0, panels=0, lines=0, tables=0, cells=0;
  try {
    for (const width of widths) {
      const page=await browser.newPage({viewport:{width,height:900}});
      for (const slug of pages.filter(p=>!standalone.includes(p))) {
        await gotoReady(page,pathToFileURL(resolve(root,"dist",slug+".html")).href);
        if (inspect === "panels" && (width === 390 || width === 1280)) {
          const result=await page.evaluate(panelGeometry);
          panels+=result.panels;
          lines+=result.lines;
          faults+=result.faults.length;
          for (const fault of result.faults) console.log(slug,width,fault);
        }
        if (width === widths[0] && storyOpening(slug)) for (const sel of await page.evaluate(lacks, LAYOUT_NEEDS)) {
          console.log(missingLine(slug, sel));
          faults++;
        }
        if (width <= 760) continue;
        const rows=await page.evaluate(geometry);
        const bad=rows.filter(row=>check(row,width));
        for (const r of bad) console.log(`${slug} ${width} ${r.block}: left ${r.left.toFixed(1)}, width ${r.width.toFixed(1)}, masthead ${r.edge.toFixed(1)}`);
        faults+=bad.length;
        checked+=rows.length;
        if (inspect === "tables" && (width === 1024 || width === 1280)) {
          for (const state of ["closed","open"]) {
            await page.evaluate(open => {
              document.querySelectorAll("details").forEach(d => d.open = open);
              return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
            }, state === "open");
            const result = await page.evaluate(tableGeometry);
            tables += result.tables;
            cells += result.cells;
            faults += result.faults.length;
            for (const fault of result.faults) console.log(slug, width, state, fault);
          }
        }
      }
      await page.close();
    }
  } finally { await browser.close(); }
  if (inspect === "tables") console.log(`${tables} visible tables, ${cells} cells in closed and open states`);
  if (inspect === "panels") console.log(`${panels} filled panels, ${lines} text lines or labels`);
  console.log(`${checked} block measurements, ${faults} violations`);
  if (faults) process.exitCode=1;
}
