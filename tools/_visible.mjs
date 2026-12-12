/* WHAT A READER CAN SEE, READ IN THE PAGE (Astra refute of PR #101, 12 December 2026).
 *
 *   await page.evaluate(installVisible);   // then globalThis.__vis in later evaluations
 *
 * The standard, the key figure, the budget's standfirst count and the tooltip gate read words
 * and marks through this one kit. Reading textContent and a wrapper's box passed a page whose
 * closer, plant advice or standfirst was hidden, transparent or clipped, and a chart made
 * invisible with opacity. Here text counts only where the reader sees it, and a <br> is a word
 * break. A clip-path or `clip` on an ancestor makes the extent unreadable: `unknown` says so,
 * and callers fail on it rather than guess.
 */
export function installVisible() {
  const px = v => parseFloat(v) || 0;
  const alpha = c => {
    if (!c || c === "none" || c === "transparent") return 0;
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return 1;                                   // a paint server (url(#...)) or keyword
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    return p.length > 3 ? px(p[3]) * (p[3].endsWith("%") ? .01 : 1) : 1;
  };
  /* product of opacity from the element up to the root */
  const opacity = el => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o; };
  /* an ancestor that clips by a shape we cannot measure */
  const unknownClip = el => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
    const s = getComputedStyle(e); if (s.clipPath !== "none" || (s.clip && s.clip !== "auto")) return true; } return false; };
  /* the box the element can paint into: the viewport (when asked) and every ancestor that clips its overflow */
  const clipBox = (el, viewport) => {
    const b = viewport ? {top: 0, left: 0, bottom: innerHeight, right: document.documentElement.clientWidth || innerWidth}
      : {top: -Infinity, left: -Infinity, bottom: Infinity, right: Infinity};
    for (let e = el.parentElement; e && e !== document.documentElement && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.overflowX === "visible" && s.overflowY === "visible") continue;
      const r = e.getBoundingClientRect();
      b.top = Math.max(b.top, r.top); b.bottom = Math.min(b.bottom, r.bottom);
      b.left = Math.max(b.left, r.left); b.right = Math.min(b.right, r.right);
    }
    return b;
  };
  const meets = (r, b) => Math.min(r.right, b.right) - Math.max(r.left, b.left) > 0 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 0;
  /* is this element's own text paintable at all? */
  const inked = el => {
    const s = getComputedStyle(el);
    return s.visibility === "visible" && s.display !== "none" && px(s.fontSize) > 0 &&
      alpha(s.color) * opacity(el) > .05 && !unknownClip(el);
  };
  /* one text node, as the reader sees it: on a painted element and inside its clipping box */
  const nodeSeen = (n, viewport) => {
    const el = n.parentElement;
    if (!el || !n.textContent.trim() || !inked(el)) return false;
    const range = document.createRange(); range.selectNodeContents(n);
    const box = clipBox(el, viewport);
    return [...range.getClientRects()].some(r => r.width > 0 && r.height > 0 && meets(r, box));
  };
  /* the visible text of `root`: hidden runs become spaces, a <br> or a block edge breaks words */
  const text = (root, {viewport = false} = {}) => {
    if (!root) return "";
    let out = "";
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.currentNode; n; n = w.nextNode()) {
      if (n.nodeType === 1) {
        if (n.matches("br") || (n !== root && /^(block|flex|grid|list-item|table)/.test(getComputedStyle(n).display))) out += " ";
      } else if (!n.parentElement?.closest("script, style, noscript, template"))
        out += nodeSeen(n, viewport) ? n.textContent : " ";
    }
    return out.replace(/\s+/g, " ").trim();
  };
  const shown = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden" && opacity(el) > .05 && !unknownClip(el);
  globalThis.__vis = {alpha, opacity, unknownClip, clipBox, meets, text, shown, px};
}
