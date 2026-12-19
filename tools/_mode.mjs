/* ONE LAYOUT, THREE KINDS OF PAGE (DESIGN.md "Three kinds of page"; DECISIONS.md, 11 December 2026).
 *
 * Every page but the hub takes the one template in _shared/pic-viz.css. What differs is which
 * rules a page is held to, and that follows from its kind, named here by slug and never read
 * from the page itself. A slug not listed is a story, so a new page meets the story rules. */
export const REFERENCE = new Set(["about", "sources", "unanswered", "corrections", "scorecard", "accountability"]);
export const kind = page => REFERENCE.has(page) ? "reference" : page === "index" ? "hub"
  : page === "key-figures" ? "key-figures" : "story";

/* Pages held to the story opening (question, headline, standfirst, credit, chart): every story,
   and sources, which the owner held to it on 10 December 2026 (tools/onestyle.mjs, REFERENCE). */
export const storyOpening = page => kind(page) === "story" || page === "sources";

/* The opening elements a story keeps (spec 161, section 11, items 1, 2 and 5). */
export const OPENING = {
  hero: "main .hero",
  h1: "main .hero h1",
  stand: "main .hero .stand",
  byline: "main .hero .byline",
  chart: "main .chart svg",
  key: "main .figv.key",
  beat: "main section.beat",
};

/* In the browser: the selectors the page lacks. Call it only for a page held to the opening:
   a selector that matches nothing must not read as a page with nothing wrong. */
export function lacks(sels) {
  return sels.filter(s => !document.querySelector(s));
}

/* One line per missing element, in one wording, so a reader can grep every gate at once. */
export const missingLine = (page, sel) => `${page} FAIL  story page has no ${sel}`;
