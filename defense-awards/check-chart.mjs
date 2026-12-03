// Check the actual labels, printed values and dot positions against the shipped records.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {launch} from "../tools/_browser.mjs";

const d = JSON.parse(readFileSync(new URL("./data/defense-awards.json", import.meta.url)));
const browser = await launch();
try {
  const page = await browser.newPage({viewport:{width:390, height:844}});
  await page.goto(new URL("../dist/defense-awards.html", import.meta.url).href);
  await page.waitForSelector("#states circle");
  const {ohio, us, trimmed, polymer, redacted} = d;
  const numbers = {
    totals: [ohio.defense, ohio.rows, us.defense, us.rows,
      (ohio.defense_dollars/1e6).toFixed(1), (ohio.dollars/1e6).toFixed(1),
      (us.defense_dollars/1e9).toFixed(2), (us.dollars/1e9).toFixed(2)],
    trimmed: [trimmed.firms_removed, trimmed.removed, trimmed.share.toFixed(1), trimmed.gap.toFixed(1)],
    polymer: [polymer.defense, polymer.rows, Math.round(100*polymer.defense/polymer.rows),
      ohio.defense, ohio.rows, Math.round(ohio.share)],
    redactions: [redacted.us, redacted.ohio]
  };
  for (const [id, expected] of Object.entries(numbers)) {
    const prose = await page.locator("#"+id).innerText();
    const printed = prose.replaceAll(",", "").match(/\d+(?:\.\d+)?/g);
    assert.deepEqual(printed, expected.map(String), id + ": printed figures differ from award data");
  }
  for (const [id, rows, max] of [
    ["states", d.states.map(r => [r.name, r.share, r.share.toFixed(1)+"%"]), 100],
    ["annual", Object.entries(d.years).map(([year,r]) => [year, r.gap, r.gap.toFixed(1)+" pts"]), 25]
  ]) {
    const ink = await page.locator("#"+id).evaluate(svg => {
      const labels = Array.from(svg.querySelectorAll("text"), t => t.textContent);
      const tracks = svg.querySelectorAll("line");
      return Array.from(svg.querySelectorAll("circle"), (dot,i) => {
        const x1 = tracks[i].x1.baseVal.value, x2 = tracks[i].x2.baseVal.value;
        return [labels[2*i], (dot.cx.baseVal.value-x1)/(x2-x1), labels[2*i+1]];
      });
    });
    assert.equal(ink.length, rows.length);
    rows.forEach(([label,value,unit],i) => {
      const [drawn, position, printed] = ink[i];
      assert.ok(drawn === label && printed === unit && Math.abs(position*max-value)<0.001,
        id + ": label or mark differs for " + label);
    });
  }
} finally {
  await browser.close();
}
