/* Run tools/pitch.mjs on a one-story site built from tools/fixtures/pitch.json, in a temp folder. */
import {spawnSync} from "node:child_process";
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";

const fx = JSON.parse(readFileSync("tools/fixtures/pitch.json", "utf8"));
const cwd = mkdtempSync(join(tmpdir(), "evidence-room-pitch-"));
const put = (file, data) => writeFileSync(join(cwd, file), data);
try {
  for (const dir of ["_data", "story", "dist"]) mkdirSync(join(cwd, dir));
  put("dist/index.html", '<a class="card" href="story/" data-slug="story">Story</a>');
  if (fx.h1 !== null) put("dist/story.html", `<!doctype html><h1>${fx.h1}</h1>`);
  if (fx.record !== null) put("story/pitch.json", typeof fx.record === "string" ? fx.record : JSON.stringify(fx.record));
  put("_data/pitch-pending.json", JSON.stringify({pending: fx.pending}));
  const run = spawnSync(process.execPath, [resolve("tools/pitch.mjs")], {cwd, encoding: "utf8"});
  process.stdout.write(run.stdout || "");
  process.stderr.write(run.stderr || "");
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
} finally {
  rmSync(cwd, {recursive: true, force: true});
}
