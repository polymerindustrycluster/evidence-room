/* Run tools/standard.mjs on a small site built from tools/fixtures/standard.json: each page's
   options go to tools/fixtures/_story-page.mjs, or `html` gives the page outright; `data` is its
   claims.json key_figure, whose claim states the value unless `claimText` says otherwise. The roster is the pages listed, plus the two pitched pages with no card. */
import {spawnSync} from "node:child_process";
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import {storyPage} from "./_story-page.mjs";

const fx = JSON.parse(readFileSync("tools/fixtures/standard.json", "utf8"));
const cwd = mkdtempSync(join(tmpdir(), "evidence-room-standard-"));
const put = (file, data) => { mkdirSync(join(cwd, file, ".."), {recursive: true}); writeFileSync(join(cwd, file), data); };
try {
  put("_data/pitch-pending.json", JSON.stringify({pending: [...fx.pending, "scorecard", "accountability"]}));
  put("index/story-order.json", JSON.stringify({Stories: Object.fromEntries(Object.keys(fx.pages).map(s => [s, "x"]))}));
  for (const [slug, o] of Object.entries(fx.pages)) {
    put(`${slug}/pitch.json`, "{}");
    if (o.data) put(`${slug}/claims.json`, JSON.stringify({key_figure: o.data,
      claims: [{id: o.data.claim, text: o.claimText ?? `The figure is ${o.data.value}.`}]}));
    put(`dist/${slug}.html`, o.html ?? storyPage(o));
  }
  const run = spawnSync(process.execPath, [resolve("tools/standard.mjs"), ...(fx.args || [])], {cwd, encoding: "utf8"});
  process.stdout.write(run.stdout || "");
  process.stderr.write(run.stderr || "");
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
} finally {
  rmSync(cwd, {recursive: true, force: true});
}
