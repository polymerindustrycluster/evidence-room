/* THE KEY FIGURE, SHOWN OR NOT (owner, 11 December 2026; DESIGN.md, "A story page", item 4).
 *
 * A page shows its key figure (.figv.key) only when that number is not already in the
 * standfirst. When it is, the figure stays in the page unrendered (display: none, inside
 * aria-hidden), so the hub card and the Key figures row, which are built from it, do not
 * change. One predicate for every gate that reads the key figure: standard, onestyle,
 * disclosure and furniture. A key figure is rendered when it has a layout box.
 */
import {numbers} from "./numbers.mjs";

/* Runs in the page. Rendered = has a client rect and is not visibility: hidden. */
export function readKey() {
  const text = e => (e?.textContent || "").replace(/\s+/g, " ").trim();
  const stand = document.querySelector("main .hero .stand");
  return {
    stand: stand ? text(stand) : null,
    keys: [...document.querySelectorAll("main .figv.key")].map(k => ({
      value: text(k.querySelector(".n")),
      shown: k.getClientRects().length > 0 && getComputedStyle(k).visibility !== "hidden",
      silent: !!k.closest('[aria-hidden="true"]'),
    })),
  };
}

/* Every number in the figure (with its unit: "$5.8 billion" is "$5.8bn") is in the standfirst. */
export function inStandfirst(value, stand) {
  const want = [...numbers(value || "").keys()], have = numbers(stand || "");
  return want.length > 0 && want.every(k => have.has(k));
}

/* Faults for one page. Every page: an unrendered key figure must be aria-hidden and repeat a
   standfirst number, so no page can hide its key number. `strict` (pages held to the
   standard, tools/standard.mjs): a rendered key figure must not repeat the standfirst, and
   a page with no key figure or no standfirst cannot be judged and fails. */
export function keyFaults({stand, keys}, {strict = false} = {}) {
  const out = [];
  if (strict && stand === null) out.push("no standfirst (main .hero .stand), so the key figure rule cannot be checked");
  if (strict && keys.length !== 1) out.push(`${keys.length} marked key figures (.figv.key), not 1`);
  for (const k of keys) {
    if (!k.value) { out.push("a key figure with no number (.n)"); continue; }
    const repeats = stand !== null && inStandfirst(k.value, stand);
    if (!k.shown && !repeats) out.push(`the key figure ${k.value} is not rendered and its number is not in the standfirst`);
    if (!k.shown && !k.silent) out.push(`the unrendered key figure ${k.value} is not inside aria-hidden`);
    if (strict && k.shown && repeats) out.push(`the key figure ${k.value} repeats the standfirst; leave it unrendered (display: none, aria-hidden)`);
  }
  return out;
}
