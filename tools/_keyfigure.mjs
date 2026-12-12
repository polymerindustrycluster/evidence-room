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

/* Runs in the page, after tools/_visible.mjs's installVisible: the standfirst's visible words
   and every number tile, with what it shows. Hidden or transparent text does not count. */
export function readTiles() {
  const V = globalThis.__vis;
  if (!V) throw new Error("readTiles needs tools/_visible.mjs installed in the page first");
  const stands = [...document.querySelectorAll("main .hero .stand")];
  return {
    stands: stands.map(s => ({text: V.text(s), shown: V.shown(s)})),
    tiles: [...document.querySelectorAll("main .figv")].map(t => ({
      key: t.classList.contains("key"), value: V.text(t.querySelector(".n")), shown: V.shown(t)})),
  };
}

/* The page's key figure in its data, or null. A malformed entry throws, and so does one whose
   claim is not in claims.json or does not state the value: a key figure is the number its
   verified claim carries, not a number lent to it. */
export function dataKey(page) {
  const file = `${page}/claims.json`;
  if (!existsSync(file)) return null;
  const all = JSON.parse(readFileSync(file, "utf8")), k = all.key_figure;
  if (k === undefined) return null;
  for (const f of ["value", "label", "claim"])
    if (typeof k?.[f] !== "string" || !k[f].trim()) throw new Error(`${file}: key_figure.${f} is missing`);
  const claim = (all.claims || []).find(c => c.id === k.claim);
  if (!claim) throw new Error(`${file}: key_figure.claim "${k.claim}" is not a claim in the file`);
  if (!states(claim.text, k.value, k.also_printed_as))
    throw new Error(`${file}: claim "${k.claim}" does not state key_figure ${k.value}`);
  return k;
}

const norm = s => String(s).replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
const SCALE = {k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9, tn: 1e12, trillion: 1e12};
const QTY = /(^|[^\w.,$#])([-\u2212\u2013]?)([$#]?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s?(k|thousand|mn|million|m|bn|billion|b|tn|trillion)\b)?(?:\s?(percentage points?|points?|pts?|per ?cent|%|times\b|x\b|\u00d7))?/gi;
const RATIO = /(\d[\d,.]*)\s+(?:out of|of|in)\s+(?:every\s+)?(\d[\d,.]*)/gi;

/* Every quantity in `s`, as keys that keep what makes two numbers the same: sign, currency or
   rank ("$", "#"), the value with its scale multiplied out ("$41.4M" and "$41.4 million" are
   one key; "#1" is not the 1 in "1 county"), and the unit (%, pt, x). A ratio ("2 of 3", "2 in
   every 3") adds a key of its own. */
export function quantities(s) {
  const t = String(s || "").replace(/[\u00a0\u202f]/g, " "), out = new Set();
  for (let m; (m = QTY.exec(t));) {
    const [, before, sg, cur, int, dec = "", scale, unit = ""] = m;
    const sign = sg === "\u2212" || ((sg === "-" || sg === "\u2013") && /^$|[\s(\[:=,;]$/.test(before)) ? "-" : "";
    const v = Number((Number(int.replace(/,/g, "") + dec) * (scale ? SCALE[scale.toLowerCase()] : 1)).toPrecision(12));
    const u = /^(percentage|p(oin)?ts?\b)/i.test(unit) ? "pt" : /^(per|%)/i.test(unit) ? "%" : unit ? "x" : "";
    out.add(sign + cur + v + u);
  }
  for (let m; (m = RATIO.exec(t));) out.add(`${Number(m[1].replace(/,/g, ""))}:${Number(m[2].replace(/,/g, ""))}`);
  return out;
}

/* Does `text` state the same quantity as `value` (or one of its declared spellings)? Every
   quantity of the value must be among the text's. A spelling with no digits ("two of every
   three") must appear as a phrase. */
export function states(text, value, also = []) {
  const have = quantities(text), t = norm(text || "");
  return [value, ...also].some(s => {
    const want = [...quantities(s)];
    if (!want.length) return norm(s).length > 0 && new RegExp(`\\b${norm(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(t);
    return want.every(k => have.has(k));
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
  else if (!data && (!keys[0].shown || !keys[0].value)) out.push(`the key figure tile (.figv.key) shows no figure`);
  if (data && !states(stand, data.value, data.also_printed_as))
    out.push(`claims.json key_figure ${data.value} is not stated in the standfirst; show it as a tile instead`);
  if (strict) for (const t of tiles)
    if (t.shown && t.value && states(stand, t.value))
      out.push(`the ${t.key ? "key figure" : "number"} tile ${t.value} repeats the standfirst; drop the tile and keep the figure in claims.json key_figure`);
  return out;
}
