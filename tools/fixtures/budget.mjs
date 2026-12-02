/* Give the budget gate a real origin/main without changing this worktree's refs. */
import {spawnSync} from "node:child_process";
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";

const example = JSON.parse(readFileSync("tools/fixtures/budget.json", "utf8"));
const {targets, viewport} = JSON.parse(readFileSync("_data/budget.json", "utf8"));
const gate = resolve("tools/budget.mjs");
const cwd = mkdtempSync(join(tmpdir(), "evidence-room-budget-"));
const put = (file, data) => writeFileSync(join(cwd, file), data);
const git = (...args) => {
  const r = spawnSync("git", args, {cwd, encoding: "utf8"});
  if (r.status !== 0) throw new Error(r.error?.message || r.stderr);
  return r.stdout.trim();
};
const setBudget = (limits, raises) => put("_data/budget.json",
  JSON.stringify({targets, viewport, ceilings: {"budget-story": limits}, raises}));

try {
  for (const dir of ["_data", "budget-story", "dist"]) mkdirSync(join(cwd, dir));
  put("budget-story/index.html", "");
  if (example.html) put("dist/budget-story.html", "<!doctype html>" + example.html);
  put("DECISIONS.md", example.decisions);
  git("init", "-q", "--template=");
  setBudget({words_total: 4}, []);
  git("add", "_data/budget.json");
  git("-c", "user.name=Budget fixture", "-c", "user.email=budget@example.invalid",
    "-c", "commit.gpgsign=false", "commit", "-qm", "Record the baseline");
  git("update-ref", example.ref, git("rev-parse", "HEAD"));
  setBudget(example.ceilings, example.raises);
  const invoke = args => {
    const run = spawnSync(process.execPath, [gate, ...args], {cwd, encoding: "utf8"});
    process.stdout.write(run.stdout || "");
    process.stderr.write(run.stderr || "");
    if (run.error) throw run.error;
    return run.status ?? 1;
  };
  const args = process.argv.slice(2);
  process.exitCode = invoke(args);
  if (args.includes("--tighten") && process.exitCode === 0) process.exitCode = invoke([]);
} finally {
  rmSync(cwd, {recursive: true, force: true});
}
