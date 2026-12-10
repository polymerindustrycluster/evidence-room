// Every story block starts at the masthead's content edge.
import {audit} from "./_story-layout.mjs";
await audit(process.argv[2] || ".", process.argv.slice(3), [1440,1280,1024,390],
  /* unconverted: every block on the masthead's left edge; converted: every block below the
     masthead on the masthead's centre (DECISIONS.md, 9 December 2026); a chart that pans inside
     its box is held by the box */
  row => row.converted ? !row.inMast && !row.panned && Math.abs(row.centre - row.mid) > 2 : Math.abs(row.left - row.edge) > 2, "panels");
