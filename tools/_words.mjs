/* ONE WORD COUNT for the standfirst, used by tools/budget.mjs and tools/standard.mjs (owner,
   11 December 2026). The element's joined text, split on white space, so punctuation after
   inline markup ("<b>2017</b>,") stays on its word and does not count as one. */
export const countWords = text => (String(text || "").match(/\S+/g) || []).length;
