// Wide charts may extend beyond the wrap. Narrow charts and text use its measure.
import {audit} from "./_story-layout.mjs";
await audit(".", process.argv.slice(2), [768,900,1024,1280,1440,1800,2560], row => {
  const cap=row.chart ? 980 : row.measure;
  return row.width > cap+2 || ((row.narrow || row.text) && row.width < row.measure-2);
});
