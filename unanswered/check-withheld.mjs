import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {launch} from "../tools/_browser.mjs";
import {gotoReady} from "../tools/_ready.mjs";

const data = JSON.parse(readFileSync(new URL("data/questions.json", import.meta.url)));
const q = data.questions.find(row => row.id === "U16");
const browser = await launch();
try {
  const page = await browser.newPage();
  await gotoReady(page, new URL("../dist/unanswered.html#withheld-cells", import.meta.url).href);
  const entry = page.locator("#withheld-cells");
  assert.equal(await entry.getAttribute("open"), null);
  await entry.locator("summary").click();
  assert.equal(await entry.locator("summary").textContent(), "U16 · " + q.question);
  assert.deepEqual(await entry.locator(":scope > p").allTextContents(), [
    "December 2026 · Lookup ran.", q.checked, q.limits, q.sources.qcew,
    "What would reopen it? " + q.reopen,
  ]);
  assert.equal(await entry.locator("p[data-claims]").getAttribute("data-claims"), q.claims.join(" "));
  assert.match(await entry.locator("a").getAttribute("href"),
    /#sec-register:~:text=BLS%20Quarterly%20Census%20of%20Employment%20and%20Wages$/);
  assert.equal(await page.locator("#questions details").count(), 16);
  assert.equal(await page.locator("#group-U10 #withheld-cells").count(), 1);
  assert.equal(await page.locator("#groups rect").count(), 16);
  assert.equal(await page.locator("#reasons-title").textContent(),
    "Sixteen questions grouped by why the desk stopped. The list below gives the questions in each group.");
  await page.getByText("How we chose the questions", {exact: true}).click();
  assert.equal(await page.getByText("In the desk’s first review, 15 of the 23 questions set aside still needed an answer that public records could supply. We left out the following questions.", {exact: true}).count(), 1);
  assert.equal(await page.locator(".pv-repro").getByText(
    "Count annual private-sector county and industry rows flagged N. Count missing rows separately.", {exact: true}).count(), 1);
  assert.deepEqual(await page.locator(".pv-repro a").evaluateAll(links => links.slice(-2).map(
    a => [a.textContent, a.getAttribute("href")])), [
    ["Annual data slices", "https://www.bls.gov/cew/additional-resources/open-data/csv-data-slices.htm"],
    ["Recount the withheld cells", "https://github.com/polymerindustrycluster/evidence-room/blob/main/_data/build/derive_unanswered_withheld_cells.py"],
  ]);
  assert.match(await page.locator(".byline").textContent(), /Newest data retrieved 5 December 2026/);
  console.log("Rendered U16 copy, credits, reproduction links and 16 entries and squares match");
} finally {
  await browser.close();
}
