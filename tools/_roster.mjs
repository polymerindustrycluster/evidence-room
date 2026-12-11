/* THE PITCH ROSTER: every story that keeps a pitch record (tools/pitch.mjs) and is held to the
   standard once it leaves _data/pitch-pending.json (tools/standard.mjs). The carded stories in
   index/story-order.json, plus ALSO_PITCHED: pages with no hub card whose claims readers act on
   (owner, 11 December 2026). EXEMPT: the navigation and reference pages. */
import {readFileSync} from "node:fs";

export const ALSO_PITCHED = ["scorecard", "accountability"];
export const EXEMPT = ["index", "key-figures", "unanswered", "corrections"];

/* {carded, stories}; throws when the order file gives no stories. */
export function roster() {
  const order = JSON.parse(readFileSync("index/story-order.json", "utf8"));
  const carded = Object.values(order).flatMap(g => g && typeof g === "object" ? Object.keys(g) : []);
  if (!carded.length) throw new Error("index/story-order.json gives no stories");
  return {carded, stories: [...carded, ...ALSO_PITCHED.filter(p => !carded.includes(p))]};
}
