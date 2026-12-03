// Wide charts and tables share the figure width. Other blocks use the text measure.
import {audit} from "./_story-layout.mjs";
await audit(".", process.argv.slice(2), [768,900,1024,1280,1440,1800,2560], row => {
  const cap=row.chart || row.wideTable ? 980 : row.measure;
  return row.width > cap+2 || ((row.narrow || row.text) && row.width < row.measure-2);
}, "tables");
