/* TWO LAYOUTS, ONE SWITCH (DECISIONS.md, 9 December 2026).
 *
 * A story opts in to the 9 December template with one class on <body>: CONVERTED. Until
 * every page has it, the gates hold a converted page to the new rules and every other page
 * to the old ones. Every gate that finds part of the opening by class name asks this file
 * whether the page is converted, and a converted page that lacks the element FAILS: a
 * selector that matches nothing must not read as a page with nothing wrong.
 */
export const CONVERTED = "pv-v2";

/* The opening elements a converted story must keep (spec section 11, items 1, 2 and 5). */
export const OPENING = {
  hero: "main .hero",
  h1: "main .hero h1",
  stand: "main .hero .stand",
  byline: "main .hero .byline",
  chart: "main .chart svg",
  key: "main .figv.key",
  beat: "main section.beat",
};

/* In the browser: is this page converted? Pass to page.evaluate. */
export function isConverted(cls = CONVERTED) {
  return document.body.classList.contains(cls);
}

/* In the browser: the selectors a converted page lacks; [] on an unconverted page.
   Pass to page.evaluate with [selectors, CONVERTED]. */
export function lacks([sels, cls]) {
  if (!document.body.classList.contains(cls)) return [];
  return sels.filter(s => !document.querySelector(s));
}

/* In node, for gates that read the bundle as text. */
export const convertedHtml = html => new RegExp(`<body[^>]*\\bclass="[^"]*\\b${CONVERTED}\\b`).test(html);

/* One line per missing element, in one wording, so a reader can grep every gate at once. */
export const missingLine = (page, sel) => `${page} FAIL  converted page has no ${sel}`;
