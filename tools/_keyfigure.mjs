/* THE KEY FIGURE: A TILE, OR THE PAGE DATA (owner, 11 December 2026; DESIGN.md item 4).
 *
 * Every listed story has one verified key figure: a value, a label and a scoped claim, which
 * the hub card and the Key figures row are built from. A page shows it as a tile (.figv.key)
 * unless its standfirst already states that quantity. Then the tile goes and the figure lives
 * in claims.json as `key_figure: {value, label, claim, also_printed_as?}`. One source, never
 * both. Shared by tools/standard.mjs, onestyle, disclosure and shots, and by
 * _data/build/render_static.py through the capture shots writes.
 */
import {readFileSync, existsSync} from "node:fs";
import {numbers} from "./numbers.mjs";

/* Runs in the page: the standfirst's text and every number tile, shown or not. */
export function readTiles() {
  const text = e => (e?.textContent || "").replace(/\s+/g, " ").trim();
  const shown = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
  const stands = [...document.querySelectorAll("main .hero .stand")];
  return {
    stands: stands.map(s => ({text: text(s), shown: shown(s)})),
    tiles: [...document.querySelectorAll("main .figv")].map(t => ({
      key: t.classList.contains("key"), value: text(t.querySelector(".n")), shown: shown(t)})),
  };
}

/* The page's key figure in its data, or null. A malformed entry throws. */
export function dataKey(page) {
  const file = `${page}/claims.json`;
  if (!existsSync(file)) return null;
  const k = JSON.parse(readFileSync(file, "utf8")).key_figure;
  if (k === undefined) return null;
  for (const f of ["value", "label", "claim"])
    if (typeof k?.[f] !== "string" || !k[f].trim()) throw new Error(`${file}: key_figure.${f} is missing`);
  return k;
}

const norm = s => String(s).replace(/[  ]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
const RATIO = /(\d[\d,.]*)\s+(of|in)\s+(every\s+)?(\d[\d,.]*)/i;

/* Does `text` state the same quantity as `value` (or one of its declared spellings)? Each
   number keeps its sign, currency and unit ("$5.8 billion" is "$5.8bn"; "#1" is not the 1 in
   "10,248"; "8 of 15" is not "$85.3 million"). A ratio ("8 of 15") must appear as a ratio. A
   spelling with no digits ("two of every three") must appear as a phrase. */
export function states(text, value, also = []) {
  const have = numbers(text || ""), t = norm(text || "");
  return [value, ...also].some(s => {
    const want = [...numbers(s).keys()];
    if (!want.length) return norm(s).length > 0 && new RegExp(`\\b${norm(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(t);
    if (!want.every(k => have.has(k))) return false;
    const r = s.match(RATIO);
    return !r || new RegExp(`\\b${r[1]}\\s+${r[2]}\\s+(every\\s+)?${r[4]}\\b`, "i").test(text);
  });
}

/* Faults for one page. `data` is dataKey(page). Every converted page (onestyle): one source,
   and a key figure kept in the data must be stated in the standfirst. `strict` (pages held to
   the standard): one visible standfirst, and no shown number tile repeating it. */
export function keyFaults({stands, tiles}, data, {strict = false} = {}) {
  const out = [], keys = tiles.filter(t => t.key), stand = stands.find(s => s.shown)?.text ?? null;
  if (strict && (stands.filter(s => s.shown && s.text).length !== 1))
    out.push(`${stands.filter(s => s.shown && s.text).length} visible standfirsts (main .hero .stand), not 1`);
  if (data && keys.length) out.push(`the key figure is in claims.json key_figure and also on the page as a tile; keep one`);
  if (!data && keys.length !== 1) out.push(`${keys.length} key figure tiles (.figv.key) and no claims.json key_figure`);
  if (data && !states(stand, data.value, data.also_printed_as))
    out.push(`claims.json key_figure ${data.value} is not stated in the standfirst; show it as a tile instead`);
  if (strict) for (const t of tiles)
    if (t.shown && t.value && states(stand, t.value))
      out.push(`the ${t.key ? "key figure" : "number"} tile ${t.value} repeats the standfirst; drop the tile and keep the figure in claims.json key_figure`);
  return out;
}
