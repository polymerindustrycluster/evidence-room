/* Run tools/budget.mjs against a minimal isolated folder fixture. */
import {spawnSync} from "node:child_process";
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";

const example = JSON.parse(readFileSync("tools/fixtures/budget.json", "utf8"));
const cfg = JSON.parse(readFileSync("_data/budget.json", "utf8"));
const gate = resolve("tools/budget.mjs");
const cwd = mkdtempSync(join(tmpdir(), "evidence-room-budget-"));
const put = (file, data) => writeFileSync(join(cwd, file), data);

try {
  for (const dir of ["_data", "budget-story", "dist"]) mkdirSync(join(cwd, dir));
  put("_data/budget.json", JSON.stringify(cfg));
  put("budget-story/index.html", "");
  if (example.html) put("dist/budget-story.html", "<!doctype html>" + example.html);
  const run = spawnSync(process.execPath, [gate, ...process.argv.slice(2)], {cwd, encoding: "utf8"});
  process.stdout.write(run.stdout || "");
  process.stderr.write(run.stderr || "");
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
} finally {
  rmSync(cwd, {recursive: true, force: true});
}
