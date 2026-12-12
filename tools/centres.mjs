// Every story block shares the masthead's centre.
import {audit} from "./_story-layout.mjs";
await audit(process.argv[2] || ".", process.argv.slice(3), [1440,1280,1024,390],
  /* every block below the masthead on the masthead's centre (DECISIONS.md, 9 and 11 December
     2026); a chart that pans inside its box is held by the box. The masthead's own children
     stay inside its wrap and clear of the home link (PR #100 review). */
  row => row.inMast
    ? row.left < row.edge - 2 || row.left + row.width > row.wrapRight + 2 || row.clash > 1
    : !row.panned && Math.abs(row.centre - row.mid) > 2, "panels");
