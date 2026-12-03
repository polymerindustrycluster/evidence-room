/* Full-page screenshots of every bundled artifact, for HUMAN (or model) eyes.
 *
 *   node tools/shots.mjs                 every artifact at 1440
 *   node tools/shots.mjs --mobile        every artifact at 390
 *   node tools/shots.mjs talent peers    just those
 *
 * verify.mjs proves a page does not ERROR. It cannot see that a chart is squashed, a
 * label collides, a band is empty, or a section is starved of content. Those are the
 * defects that survive every automated check and are obvious the moment you look, so
 * looking is a step, not a nicety.
 *
 * Writes shots/<name>-<width>.png. Tables are opened first, because a page whose
 * table views are collapsed hides half of what it publishes.
 */
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {readdirSync, existsSync, mkdirSync, readFileSync, writeFileSync} from "fs";
import {resolve, dirname} from "path";
import {fileURLToPath, pathToFileURL} from "url";

import {launch} from "./_browser.mjs";
import {gotoReady} from "./_ready.mjs";

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SHOTS = resolve(WEB, "shots");

const args = process.argv.slice(2);
const mobile = args.includes("--mobile");
const openTables = args.includes("--tables");
const names = args.filter(a => !a.startsWith("--"));
if (args.includes("--thumbs")) {
  await thumbs(names);
  process.exit(0);
}
mkdirSync(SHOTS, {recursive: true});
const list = names.length ? names
  : readdirSync(`${WEB}/dist`).filter(f => f.endsWith(".html")).map(f => f.slice(0, -5));

const W = mobile ? 390 : 1440, H = mobile ? 844 : 900;
const browser = await launch();
for (const name of list) {
  const file = `${WEB}/dist/${name}.html`;
  if (!existsSync(file)) { console.log(`${name}: missing`); continue; }
  const page = await browser.newPage({viewport: {width: W, height: H}});
  await page.goto(pathToFileURL(file).href);
  await page.waitForTimeout(1100);
  if (openTables)
    await page.evaluate(() => document.querySelectorAll("details").forEach(d => d.open = true));
  await page.waitForTimeout(250);
  const dims = await page.evaluate(() => ({
    h: document.documentElement.scrollHeight,
    sections: document.querySelectorAll("section").length,
    svgs: document.querySelectorAll("svg").length}));
  const out = `${SHOTS}/${name}-${W}${openTables ? "-tables" : ""}.png`;
  await page.screenshot({path: out, fullPage: true});
  console.log(`${name.padEnd(20)} ${W}px  ${String(dims.h).padStart(6)}px tall  ` +
              `${dims.sections} sections  ${dims.svgs} svg  -> shots/${name}-${W}.png`);
  await page.close();
}
await browser.close();

async function thumbs(names) {
  const origin = "http://evidence-room.test";
  const dir = resolve(WEB, "index/img");
  mkdirSync(dir, {recursive: true});
  const manifestPath = resolve(dir, "stories.json");
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
  const inputs = () => JSON.parse(execFileSync("python3",
    ["_data/build/render_static.py", "--thumb-inputs"], {cwd: WEB, encoding: "utf8"}));
  const before = inputs();
  const list = (names.length ? names : Object.keys(before)).filter(slug => {
    if (Object.hasOwn(before, slug)) return true;
    if (!/^[a-z0-9-]+$/.test(slug) || !existsSync(resolve(WEB, slug, "index.html")) ||
        !existsSync(resolve(WEB, slug, ".unlisted"))) throw new Error("Unknown story in thumbnail request");
    if (Object.hasOwn(manifest, slug) || existsSync(resolve(dir, slug + ".jpg")))
      throw new Error(slug + ": unlisted page has a hub thumbnail");
    console.log(slug + ": confirmed unlisted and absent from the hub thumbnails");
    return false;
  });
  if (!list.length) return;
  execFileSync("python3", ["_data/build/stamp_cite.py"], {cwd: WEB});
  const browser = await launch();
  const captures = new Map();
  try {
    for (const slug of list) {
      const page = await browser.newPage({viewport: {width: 1440, height: 900}, reducedMotion: "reduce"});
      try {
        await page.route(`${origin}/**`, route => {
          const path = decodeURIComponent(new URL(route.request().url()).pathname);
          const file = resolve(WEB, "." + (path.endsWith("/") ? path + "index.html" : path));
          return file.startsWith(WEB + "/") && existsSync(file)
            ? route.fulfill({path: file}) : route.fulfill({status: 404});
        });
        await gotoReady(page, `${origin}/${slug}/`);
        const {chartIndex, alt, figures} = await page.evaluate(() => {
          const clean = el => (el?.textContent || "").replace(/\s+/g, " ").trim();
          const svgs = [...document.querySelectorAll("svg")];
          const chartIndex = svgs.findIndex(svg => {
            const box = svg.getBoundingClientRect();
            return box.width > 200 && box.height > 80 && !svg.closest(".mast");
          });
          const chart = svgs[chartIndex];
          const alt = [clean(chart?.querySelector(":scope > title")) || chart?.getAttribute("aria-label"),
            clean(chart?.querySelector(":scope > desc"))].filter(Boolean).join(" ");
          const figures = [...document.querySelectorAll(".figv.key")].map(tile => {
            const label = tile.querySelector(".k")?.cloneNode(true);
            label?.querySelectorAll(".pv-sr").forEach(el => el.remove());
            return {value: clean(tile.querySelector(".n")), label: clean(label),
              claim: tile.querySelector(".pv-scope")?.dataset.claim || null};
          });
          return {chartIndex, alt, figures};
        });
        if (figures.length !== 1 || !figures[0].value || !figures[0].label)
          throw new Error(`expected one marked key figure with a value and label, found ${figures.length}`);
        if (!alt || chartIndex < 0) throw new Error("first chart needs a description");
        const png = await page.locator("svg").nth(chartIndex).screenshot({animations: "disabled"});
        const jpeg = await page.evaluate(async png => {
          const img = new Image();
          img.src = "data:image/png;base64," + png;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = 600;
          canvas.height = 400;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1);
          const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          ctx.fillRect(0, 0, 600, 400);
          const scale = Math.min(600 / img.width, 400 / img.height);
          const w = img.width * scale, h = img.height * scale;
          ctx.drawImage(img, (600 - w) / 2, (400 - h) / 2, w, h);
          return canvas.toDataURL("image/jpeg", 0.83).split(",")[1];
        }, png.toString("base64"));
        const image = Buffer.from(jpeg, "base64");
        if (image.length >= 60_000) throw new Error(`thumbnail is ${image.length} bytes`);
        captures.set(slug, image);
        manifest[slug] = {inputs: before[slug], image: createHash("sha256").update(image).digest("hex"),
          alt, figure: figures[0]};
        console.log(`${slug}: ${image.length} bytes, ${figures[0].value} ${figures[0].label}`);
      } catch (error) {
        throw new Error(`${slug}: ${error.message}`, {cause: error});
      } finally {
        await page.close();
      }
    }
    const after = inputs();
    for (const slug of list)
      if (before[slug] !== after[slug]) throw new Error(`${slug}: inputs changed during capture`);
    for (const [slug, image] of captures) writeFileSync(resolve(dir, `${slug}.jpg`), image);
    const ordered = Object.keys(before).filter(slug => manifest[slug]).map(slug => [slug, manifest[slug]]);
    writeFileSync(manifestPath, JSON.stringify(Object.fromEntries(ordered), null, 2) + "\n");
  } finally {
    await browser.close();
  }
}
