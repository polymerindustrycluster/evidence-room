/* Run tools/pitch.mjs (and through it tools/standard.mjs) on a small site built from tools/fixtures/pitch.json, in a temp git repository whose
   base commit holds `basePending` (null: no pending file at the base) as _data/pitch-pending.json. */
import {spawnSync} from "node:child_process";
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import {storyPage} from "./_story-page.mjs";

const fx = JSON.parse(readFileSync("tools/fixtures/pitch.json", "utf8"));
const cwd = mkdtempSync(join(tmpdir(), "evidence-room-pitch-"));
const put = (file, data) => { mkdirSync(join(cwd, file, ".."), {recursive: true}); writeFileSync(join(cwd, file), data); };
const git = (...args) => {
  const r = spawnSync("git", ["-c", "user.name=Pitch fixture", "-c", "user.email=pitch@example.invalid",
    "-c", "commit.gpgsign=false", ...args], {cwd, encoding: "utf8"});
  if (r.status !== 0) throw new Error(r.stderr);
};
try {
  git("init", "-q", "--template=");
  put("README", "fixture\n");
  put(".gitignore", "dist/\n");  // as in the repository: bundles are built, not published from git
  if (fx.basePending !== null) put("_data/pitch-pending.json", JSON.stringify({pending: fx.basePending}));
  for (const slug of fx.baseRecords || []) put(`${slug}/pitch.json`, "{}");
  for (const slug of fx.folders) put(`${slug}/index.html`, "");  // so a new-coverage case tests the file, not the folder
  git("add", "-A"); git("commit", "-qm", "base"); git("update-ref", "refs/remotes/origin/main", "HEAD");
  for (const slug of fx.baseRecords || []) rmSync(join(cwd, slug, "pitch.json"));  // deleted since the base
  put("index/story-order.json", JSON.stringify({"Stories": Object.fromEntries(fx.stories.map(s => [s, "x"]))}));
  put("dist/index.html", `<!doctype html><body>${fx.hub}</body>`);
  /* each page is its h1 inside a page that meets the standard (tools/standard.mjs); a page named in `bare` is only its h1 */
  for (const [slug, html] of Object.entries(fx.pages))
    put(`dist/${slug}.html`, (fx.bare || []).includes(slug) ? `<!doctype html><body>${html}</body>` : storyPage({head: html}));
  for (const slug of fx.folders) put(`${slug}/index.html`, "");
  for (const [slug, rec] of Object.entries(fx.records))
    if (rec !== null) put(`${slug}/pitch.json`, typeof rec === "string" ? rec : JSON.stringify(rec));
  put("_data/pitch-pending.json", JSON.stringify({pending: fx.pending}));
  const run = spawnSync(process.execPath, [resolve("tools/pitch.mjs")], {cwd, encoding: "utf8"});
  process.stdout.write(run.stdout || "");
  process.stderr.write(run.stderr || "");
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
} finally {
  rmSync(cwd, {recursive: true, force: true});
}
