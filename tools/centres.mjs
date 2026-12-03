// Every story block starts at the masthead's content edge.
import {audit} from "./_story-layout.mjs";
await audit(process.argv[2] || ".", process.argv.slice(3), [1440,1280,1024,390],
  row => Math.abs(row.left - row.edge) > 2, "panels");
