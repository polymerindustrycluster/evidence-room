import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {numbers} from "./numbers.mjs";

// Pre-flight must fail a fixture that changes bytes the page never prints. Real run: a scratch
// checkout holding one synthetic page and four fixtures, and the real tools/onetap-preflight.mjs.
function preflightCase() {
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Synthetic</title></head><body>
<main><p id="shown"></p></main>
<script type="application/json" data-pv-file="d.json">{"shown":"Shown words","kept":"Kept words"}</script>
<script>document.getElementById("shown").textContent = JSON.parse(document.querySelector("script[data-pv-file]").textContent).shown;</script>
</body></html>`;
  const fixtures = `const turned = 0;
const CASES = [
  {gate: "style", page: "synth", defect: "data the page never prints", inject: s => s.replace("Kept words", "Kept words, changed")},
  {gate: "style", page: "synth", defect: "data the page prints", inject: s => s.replace("Shown words", "Shown words, changed")},
  {gate: "style", page: "synth", unrendered: "a link address", defect: "declared unprinted", inject: s => s.replace("Kept words", "Kept words, again")},
  {gate: "columns", page: "synth", defect: "a layout gate", inject: s => s.replace("Kept words", "Kept words, layout")},
];
const only = process.argv.slice(2);
const inBody = s => s;
`;
  const dir = mkdtempSync(join(tmpdir(), "onetap-preflight-"));
  try {
    mkdirSync(join(dir, "tools")); mkdirSync(join(dir, "dist"));
    writeFileSync(join(dir, "tools", "selftest.mjs"), fixtures);
    writeFileSync(join(dir, "dist", "synth.html"), page);
    const r = spawnSync(process.execPath, [fileURLToPath(new URL("./onetap-preflight.mjs", import.meta.url)), "synth"],
      {cwd: dir, encoding: "utf8"});
    const out = r.stdout + r.stderr;
    assert.match(out, /^FAIL style dist\/synth\.html — .*never prints.* — data the page never prints$/m, out);
    assert.match(out, /^OK style dist\/synth\.html — data the page prints$/m, out);
    assert.match(out, /^OK style dist\/synth\.html — declared unprinted$/m, out);
    assert.match(out, /^OK columns dist\/synth\.html — a layout gate$/m, out);
    assert.equal(r.status, 1, out);
    console.log("PASS pre-flight: a text gate's injection into data the page never prints fails; printed, declared and layout cases stand");
  } finally { rmSync(dir, {recursive: true, force: true}); }
}

export function selftest(result, withdrawals, report) {
  const widths = [390, 1440];
  const downloads = widths.flatMap(width => [
    {width, file: "totals.csv", text: "Area,Jobs,Other\nAll,1732617,8\n"},
    {width, file: "pairs.csv", text: "Origin,Jobs,Destination\nA,84,B\nC,84,D\n"},
  ]);
  const captured = {
    base: {numbers: {"1732617": 1, "84": 1}}, head: {numbers: {}},
    observed: {items: [], precision: {}}, approved: [], accepted: [],
    view: {tables: [], downloads, items: [], issues: []},
    evidence: {tableText: [], contexts: {"1732617": ["1,732,617 jobs"], "84": ["Ashtabula to Wayne: 84 jobs"]}},
  };
  const check = ({base, head, observed, approved, accepted, view, evidence}) =>
    result(base, head, observed, new Map(approved), new Map(accepted), view, numbers, evidence);
  const only = (...tokens) => {
    const sample = structuredClone(captured);
    sample.base.numbers = Object.fromEntries(tokens.map(t => [t, sample.base.numbers[t]]));
    return sample;
  };
  const state = (r, token) => r.dropped.find(n => n.token === token);
  const erase = (sample, file, before, after) => {
    let edits = 0;
    for (const download of sample.view.downloads.filter(d => d.file === file)) {
      assert(download.text.includes(before), file + ": mutation anchor missing");
      download.text = download.text.replace(before, after);
      edits++;
    }
    assert.equal(edits, 2, "edit both viewport captures of the same CSV");
  };

  const unrelated = only();
  const localJobs = "Local commuters held 73 jobs.";
  unrelated.base.numbers = Object.fromEntries(numbers(localJobs));
  unrelated.evidence.contexts["73"] = [localJobs];
  assert.equal(state(check(unrelated), "73").status, "MISSING");
  const decisions = new URL("../DECISIONS.md", import.meta.url);
  const heading = "2026-12-13 — Laborshed's peer comparison is retired, not republished";
  const recorded = () => Object.keys(JSON.parse(readFileSync(
    new URL("../_data/numbers-frozen/laborshed.json", import.meta.url), "utf8")).numbers);

  // A base newer than the list's own holds only one listed number: 95.2% (still excused), not the other 23.
  const newer = structuredClone(unrelated);
  newer.base.numbers = {"95.2%": 1};
  newer.evidence.contexts = {"95.2%": ["95.2% of the peers"]};
  const list = withdrawals("laborshed", undefined, decisions, newer.base, recorded);
  assert.equal(list.size, 24);
  newer.accepted = [...list];
  const later = check(newer);
  assert(!later.failed);
  assert.equal(state(later, "95.2%").status, "WITHDRAWN");
  assert.equal(later.listed, 24);
  assert.equal(later.gone, 23);
  const scratch = mkdtempSync(join(tmpdir(), "onetap-selftest-"));
  try {
    report(scratch, {base: {page: "laborshed", commit: "base", numbers: newer.base.numbers}, head: {commit: "head"},
      observed: newer.observed, seconds: "0", view: newer.view}, later);
    assert.match(readFileSync(join(scratch, "report.md"), "utf8"),
      /24 withdrawal entries; 23 name a number this base no longer holds/);
    console.log("PASS newer base: 23 of 24 listed numbers already gone, the run completes and the report says 23");

    // A token that was never on the page at the recorded base is a typo and still fails the run.
    const table = token => {
      const file = join(scratch, token + ".tsv");
      writeFileSync(file, "token\treason\tdecision\n" + token + "\tTest row.\t" + heading + "\n");
      return file;
    };
    assert.equal(withdrawals("laborshed", table("378"), decisions, newer.base, recorded).size, 1);
    assert.throws(() => withdrawals("laborshed", table("7777"), decisions, newer.base, recorded),
      /bad withdrawn token: 7777/);
    assert.throws(() => withdrawals("laborshed", table("378"), decisions, newer.base),
      /bad withdrawn token: 378/);
    console.log("PASS typo: 7777 was never on the page, so the run fails; 378 was, so it stands");
  } finally { rmSync(scratch, {recursive: true, force: true}); }

  const distinctive = only("1732617");
  assert.equal(state(check(distinctive), "1732617").status, "CSV");
  assert(!check(distinctive).failed);
  erase(distinctive, "totals.csv", ",1732617,", ",,");
  const removed = check(distinctive);
  assert(removed.failed);
  assert.equal(state(removed, "1732617").status, "MISSING");
  assert(state(removed, "1732617").context.some(text => text.includes("1,732,617")));
  console.log("PASS distinctive deletion: 1732617 CSV -> MISSING; gate fails");

  const short = only("84");
  const before = state(check(short), "84");
  assert.equal(before.status, "WEAK");
  assert(before.context.some(text => text.includes("Ashtabula to Wayne: 84 jobs")));
  erase(short, "pairs.csv", ',84,', ',,');
  const after = state(check(short), "84");
  assert.equal(after.status, "WEAK");
  assert.equal(after.hits.length, before.hits.length - 2);
  console.log("PASS short deletion: 84 stays WEAK; " + before.hits.length + " -> " + after.hits.length +
    " viewport hits; remaining match " + after.hits[0].file + " line " + after.hits[0].row + ", " + after.hits[0].column);

  const control = only("1732617");
  assert(!check(control).failed);
  control.observed.items.push({selector: "#fake-control", kind: "control", widths: [390, 1440], reason: "Unseen control state."});
  const unseen = check(control);
  assert(unseen.failed);
  assert.equal(unseen.counts.MISSING, 0);
  assert.equal(unseen.unread.find(i => i.selector === "#fake-control")?.status, "UNLISTED");
  console.log("PASS added baseline control: #fake-control is UNLISTED; gate fails with zero missing numbers");

  const verbatim = only("1732617");
  erase(verbatim, "totals.csv", ",1732617,", ",,");
  verbatim.view.downloads.push({file: "company.csv", width: 390, text: "Recipient\nCompany 1732617\n"});
  assert.equal(state(check(verbatim), "1732617").status, "MISSING");
  verbatim.evidence.tableText.push("Company 1732617");
  const copied = state(check(verbatim), "1732617");
  assert.equal(copied.status, "CSV");
  assert(copied.hits.every(hit => hit.verbatim));
  console.log("PASS text-cell replay: only a verbatim baseline table cell is accepted");

  const atlas = only("1732617");
  const map = {selector: "#map", kind: "map", widths};
  const outside = {name: "Outside the census", outside: true};
  const inside = {name: "Inside the census", city: "Akron", state: "OH", programs: "3",
    awards: "1200", years: ["1991", "2023"], active: "2"};
  atlas.observed.items.push({...map, records: [inside, outside]});
  atlas.approved.push(["#map", "Maps have interactive states."]);
  atlas.view.items.push(map);
  assert(!check(atlas).failed);
  atlas.view.items = [{...map, widths: [390]}];
  atlas.view.downloads.push({
    file: "institutions.csv", width: 1440,
    text: "Institution,City,State,Programs,Completions,Years,Active programs\nInside the census,Akron,OH,3,1200,1991 to 2023,2\n",
  });
  const removedMap = check(atlas);
  assert(removedMap.failed);
  assert.deepEqual(removedMap.maps[0].missing, [{...outside, width: 1440}]);
  console.log("PASS map removal replay: " + removedMap.maps[0].note);
  preflightCase();
}
