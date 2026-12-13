import assert from "node:assert/strict";
import {numbers} from "./numbers.mjs";

export function selftest(result, withdrawals) {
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
  assert.throws(() => withdrawals("laborshed", undefined, decisions, unrelated.base),
    /bad withdrawn token: 378/);
  console.log("PASS stale default list: rejected 378 before it could excuse 73 local jobs");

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
}
