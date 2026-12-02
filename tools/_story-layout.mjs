// Render the same story blocks for the left-edge and width checks.
import {readdirSync, existsSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {launch} from "./_browser.mjs";
import {gotoReady} from "./_ready.mjs";

export const standalone = ["index", "key-figures", "corrections"];
export function geometry() {
  const mast = document.querySelector(".mast .wrap");
  if (!mast) throw new Error("Missing masthead wrap");
  const edge = mast.getBoundingClientRect().left + parseFloat(getComputedStyle(mast).paddingLeft);
  const selectors = [".mast .wrap > :first-child", ".mast .pv-status", "main .wrap > *", "main.wrap > *",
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
      left:r.left, width:r.width, edge:edge+inset, measure, chart:e.matches(".chart:not(.narrow), .chart:not(.narrow) svg, .chainwrap, .chainwrap > svg"), narrow:e.matches(".chart.narrow"),
      text:e.matches("h1,h2,p.stand,p.lede,.pv-plant,.legend,.pv-table > summary")});
  }
  if (!rows.length) throw new Error("No rendered blocks");
  return rows;
}

export async function audit(root, names, widths, check) {
  const pages = names.length ? names : readdirSync(root,{withFileTypes:true})
    .filter(d=>d.isDirectory() && !d.name.startsWith("_") && d.name !== "dist" && existsSync(resolve(root,d.name,"index.html")))
    .map(d=>d.name);
  const browser = await launch();
  let faults=0, checked=0;
  try {
    for (const width of widths) {
      const page=await browser.newPage({viewport:{width,height:900}});
      for (const slug of pages.filter(p=>!standalone.includes(p))) {
        await gotoReady(page,pathToFileURL(resolve(root,"dist",slug+".html")).href);
        const rows=await page.evaluate(geometry);
        const bad=rows.filter(row=>check(row,width));
        for (const r of bad) console.log(`${slug} ${width} ${r.block}: left ${r.left.toFixed(1)}, width ${r.width.toFixed(1)}, masthead ${r.edge.toFixed(1)}`);
        faults+=bad.length;
        checked+=rows.length;
      }
      await page.close();
    }
  } finally { await browser.close(); }
  console.log(`${checked} block measurements, ${faults} violations`);
  if (faults) process.exitCode=1;
}
