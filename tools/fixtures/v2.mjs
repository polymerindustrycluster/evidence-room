/* Run one gate on the static converted story (tools/fixtures/v2/story.html), styled by this
 * checkout's _shared/pic-viz.css, in a scratch folder. Until a story converts, this page is
 * the clean case every converted-mode fixture plants its defect in.
 *
 *   node tools/fixtures/v2.mjs <gate> [gate arguments, naming the page v2-story]
 */
import {spawnSync} from "node:child_process";
import {copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";

const [gate, ...args] = process.argv.slice(2);
if (!gate) { console.error("usage: node tools/fixtures/v2.mjs <gate> [args]"); process.exit(2); }
const root = mkdtempSync(join(tmpdir(), "evidence-room-v2-"));
try {
  for (const dir of ["dist", "_data", "_shared", "v2-story"]) mkdirSync(join(root, dir));
  const css = readFileSync("_shared/pic-viz.css", "utf8");
  const html = readFileSync("tools/fixtures/v2/story.html", "utf8")
    .replace('<link rel="stylesheet" href="../_shared/pic-viz.css">', () => `<style>${css}</style>`);
  if (html.includes("../_shared/pic-viz.css")) throw new Error("the fixture no longer links the shared sheet");
  writeFileSync(join(root, "dist", "v2-story.html"), html);
  writeFileSync(join(root, "v2-story", "index.html"), html);
  copyFileSync("_shared/pic-viz.css", join(root, "_shared", "pic-viz.css"));
  cpSync("_shared/fonts", join(root, "dist", "fonts"), {recursive: true});   // the inlined sheet loads fonts/ beside the bundle
  copyFileSync("_data/budget.json", join(root, "_data", "budget.json"));
  const cold = JSON.parse(readFileSync("_data/coldopen.json", "utf8"));
  writeFileSync(join(root, "_data", "coldopen.json"), JSON.stringify({...cold, no_chart: {}}));   // its pages are not in the scratch folder
  const run = spawnSync(process.execPath, [resolve("tools", `${gate}.mjs`), ...args], {cwd: root, encoding: "utf8"});
  process.stdout.write(run.stdout || "");
  process.stderr.write(run.stderr || "");
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
} finally { rmSync(root, {recursive: true, force: true}); }
