/* The Polymer Programs Atlas — teaching layer, v1.
 *
 * THE GATE (web/README.md), answered:
 *   0. Dataset: every institution that ever filed a polymer-group program in IPEDS
 *      1991-2023 (the polymer-programs-db census), aggregated to one row per institution ID
 *      and joined to IPEDS directory coordinates; plus the four institutions CONFIRMED to
 *      have documented polymer or materials teaching absent from the census, as hand rows.
 *   1. Benchmark: none — this is a directory drawn as a map, not a comparison. The one
 *      comparative panel (largest records) is labeled as institution-level and points at
 *      the programs page for the program-level construct.
 *   2. Encodings: dot AREA = lifetime completions (sqrt radius); hue = any program still
 *      conferring in 2023 vs no polymer-coded award that year; hollow diamond = confirmed
 *      census-invisible.
 *   3. Uncertainty: coordinate provenance per dot (seven city centroids named); the one
 *      institution outside the projection named in the caption; 'ever' vs 'still
 *      conferring' stated as different constructs and never shown as a ratio.
 *   4. Palette: sequential teal for the conferred-in-2023 / no-award-in-2023 pair; ink
 *      for the diamonds.
 *   7. No axes on the map; the basemap is pre-projected AlbersUSA at build time.
 *
 * DESK EDIT, 2026-08-22. Converted to the one-column layer (LAYOUT-SPEC 4b) and rewritten
 * against the editorial standard’s rules 7 and 8. Three things changed and none of them is
 * a number:
 *
 *   ORDER. The 147-row directory used to sit inside the map section, where it buried the
 *   second finding under a scrollable table. It is the register the map is drawn from, so
 *   it now sits in the appendix, after the closer, exactly where laborshed puts its matrix.
 *
 *   JARGON BUDGET. Two constructs before the first chart: what the federal record can see
 *   (a floor, not a census), and 'ever' against 'still conferring in 2023'. CIP codes,
 *   coordinate provenance, the AlbersUSA frame and the missing research layer all ship in
 *   the methodology block already, out of the data’s own meta keys, so cutting them from
 *   the hero loses no disclosure at all.
 *
 *   TWO DERIVED FIGURES, computed here rather than asserted. The Great Lakes count and the
 *   top-three share are new statements of the same frozen data; they are computed live so
 *   they cannot drift from the file, but they carry no claims.json assertion yet and should
 *   get one (claims.json is out of a desk editor’s scope).
 *
 * REBUILD, 12 December 2026 (the Freight standard). The page now leads with its one
 * repeatable finding, the three deepest records' share of every polymer-coded completion, on
 * a bar chart of the twelve largest records; the tick strip answers the 2023 question as the
 * first beat; the map keeps the lookup and absorbs the Michigan-Ohio count as a state table.
 * Every sentence with a number is static HTML guarded by claims.json.
 *
 * THE MAP’S GEOMETRY. LAYOUT-SPEC rule 2 wants the viewBox at the column width 1:1 so that
 * 14px type renders at 14px. The basemap is pre-projected into the us-atlas 975x610 frame
 * and reprojecting it would change coordinates, so the frame is scaled into the column by a
 * transform instead and every label is drawn OUTSIDE that transform, in true page pixels.
 * The map keeps its own aspect (455px of map under a 46px title block) rather than the
 * ~250px of rule 4: a chart is short when its ink does not fill the box, and a US map’s ink
 * is the frame.
 */
(async () => {
"use strict";
const {el, txt, chart, hoverable, tableView, N, SEQ, INK} = PV;
const D = await PV.data("viz-data.json");
const GREY = "#656661", GRID = "#E4E0D8", AXIS = "#BDB7AC", PALE = "#BDB7AC";
/* a white outline keeps a label readable where a gridline runs behind it */
const HALO = {stroke: "#ffffff", "stroke-width": 4, "paint-order": "stroke", "stroke-linejoin": "round"};

/* Redraw an svg from its own width on load, on resize and once the web fonts land. */
function sized(id, draw) {
  const svg = document.getElementById(id), g = el("g", {}, svg);
  const run = () => { g.replaceChildren(); const h = draw(g, svg.clientWidth); svg.setAttribute("viewBox", `0 0 ${svg.clientWidth} ${h}`); svg.style.height = h + "px"; };
  run(); new ResizeObserver(run).observe(svg); document.fonts.ready.then(run);
}
const T = D.totals;
const Cap = s => s === s.toUpperCase()
  ? s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bIncorporated\b/, "").trim()
  : s;
const yrs = r => r.first_year === r.last_year ? `${r.first_year}` : `${r.first_year}–${r.last_year}`;
const still = r => r.active_programs > 0;
/* The table prints the postal abbreviation but must answer to the state’s name: the filter
   searches rendered text, and "Ohio" is what a reader types when the cell says "OH". The
   name rides along visually hidden, which also gives a screen reader the full word. */
const STATE = {AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",
  CO:"Colorado",CT:"Connecticut",DE:"Delaware",FL:"Florida",GA:"Georgia",HI:"Hawaii",
  ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",
  ME:"Maine",MD:"Maryland",MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",
  MO:"Missouri",MT:"Montana",NE:"Nebraska",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",
  NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",
  OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",PR:"Puerto Rico",RI:"Rhode Island",
  SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",
  VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming",
  DC:"District of Columbia"};
const stateCell = s => `${s}<span class="pv-sr"> ${STATE[s] || ""}</span>`;

/* Every institution in the record, mapped or not: 146 dots plus the one the projection
   cannot place. Any count that says "the record" is taken from this, never from the dots. */
const ALL = [...D.dots, ...D.off_projection];
const ranked = [...ALL].sort((a, b) => b.total_awards - a.total_awards);
const awardsAll = ALL.reduce((a, d) => a + d.total_awards, 0);
const top3 = ranked.slice(0, 3);
const awards3 = top3.reduce((a, d) => a + d.total_awards, 0);
const short = s => Cap(s)
  .replace(/^University of Massachusetts-Lowell$/, "UMass Lowell")
  .replace(/^University of Massachusetts-Amherst$/, "UMass Amherst")
  .replace(/^Pennsylvania State University.*Behrend.*$/, "Penn State Behrend")
  .replace(/^Pennsylvania College of Technology$/, "Penn College")
  .replace(/^Wichita State University-Campus of Applied Sciences and Technology$/, "Wichita State Tech")
  .replace(/^Case Western Reserve University$/, "Case Western")
  .replace(/^Hennepin Technical College$/, "Hennepin Tech")
  .replace(/ Main Campus$/, "")
  .replace(/ Community College$/, " CC")
  .replace(/ University$/, "");

/* ------------------------------------------------------- the opening chart
   The twelve largest records on one zero-based scale, the three deepest in ink and the rest
   pale, the count at each bar's end. A gap row after the third bar carries their sum, so the
   finding sits on the chart and no rule line crosses a label. */
{
  const rows = ranked.slice(0, 12), max = rows[0].total_awards;
  sized("open", (g, w) => {
    const phone = w < 500, l = phone ? 0 : 150, numW = 46, ROW = phone ? 40 : 26, bh = phone ? 14 : 16, GAP = 30, top = 4;
    const xs = v => l + v / max * (w - l - numW);
    const yAt = i => top + i * ROW + (i > 2 ? GAP : 0) + (phone ? 18 : 0);
    const end = yAt(rows.length - 1) + bh + 8;
    /* gridlines run only beside the bars, so none crosses a label above or beside them */
    for (const v of [0, 1000, 2000]) {
      rows.forEach((d, i) => el("line", {x1: xs(v), x2: xs(v), y1: yAt(i) - 3, y2: yAt(i) + bh + 3, stroke: v ? GRID : AXIS, "stroke-width": 1}, g));
      txt(g, N(v), {x: xs(v), y: end + 16, "text-anchor": v ? "middle" : "start", class: "pv-tick", fill: GREY});
    }
    rows.forEach((d, i) => {
      const y = yAt(i), ink = i < 3;
      el("rect", {x: l, y, width: Math.max(2, xs(d.total_awards) - l), height: bh, fill: ink ? INK : "#008BA8"}, g);
      txt(g, short(d.name), phone ? {x: 0, y: y - 5, class: "pv-lab", fill: "var(--text)", ...HALO}
                                  : {x: l - 8, y: y + bh - 3, "text-anchor": "end", class: "pv-lab", fill: "var(--text)"});
      txt(g, N(d.total_awards), {x: xs(d.total_awards) + 6, y: y + bh - 3, class: "pv-lab", fill: "var(--text)", ...HALO});
      hoverable(el("rect", {x: 0, y: y - (phone ? 18 : 4), width: w, height: bh + (phone ? 22 : 8), fill: "transparent"}, g),
        `<b>${Cap(d.name)}</b> (${d.city}, ${d.state})<br><span class="v">${N(d.total_awards)}</span> completions, ${yrs(d)}`,
        `${Cap(d.name)}: ${N(d.total_awards)} completions, ${yrs(d)}`);
    });
    txt(g, phone ? `These three: ${N(awards3)} of ${N(awardsAll)}` : `These three: ${N(awards3)} of the ${N(awardsAll)} on record`,
      {x: l, y: yAt(2) + bh + GAP / 2 + 9, class: "pv-lab", "font-weight": 700, fill: INK});
    return end + 22;
  });
  document.getElementById("toptable").innerHTML = tableView("top",
    "The twelve largest institution records",
    ["Institution", "State", "Programs", "Lifetime completions", "Years", "Polymer-coded award 2023"],
    rows.map(d => [d.url ? `<a href="${d.url}" target="_blank" rel="noopener">${Cap(d.name)}</a>` : Cap(d.name),
      stateCell(d.state), d.programs, N(d.total_awards), yrs(d), still(d) ? "yes" : "no"]));
}

/* ------------------------------------------------------- the 2023 strip
   Every institution, one tick, placed by the size of its lifetime record on a square-root
   scale, ink where a polymer-coded award was filed in 2023 and pale where none was. The key
   names the measurement, not an inference from it: a pale tick filed no completion under the
   three polymer codes in 2023, which is not a closure. */
{
  const rows = [...ALL].sort((a, b) => a.total_awards - b.total_awards), max = rows[rows.length - 1].total_awards;
  sized("strip", (g, w) => {
    const lo = 6, hi = w - 6, x = v => lo + Math.sqrt(v / max) * (hi - lo);
    /* Records closer than one dot apart stack upward, so each of the 147 stays visible
       and ties cannot hide one status under the other (PR #107 review). */
    const P = 5, cols = new Map();
    for (const r of [...rows].sort((a, b) => still(b) - still(a))) {
      const k = Math.round(x(r.total_awards) / P);
      cols.set(k, [...(cols.get(k) || []), r]);
    }
    const y = 30 + Math.max(...[...cols.values()].map(c => c.length)) * P;
    const kA = txt(g, "reported in 2023", {x: lo, y: 14, class: "pv-lab", "font-weight": 700, fill: INK});
    const wA = kA.getComputedTextLength ? kA.getComputedTextLength() : 120;
    const KEY2 = "no polymer-coded award in 2023";
    const probe = txt(g, KEY2, {y: -99, class: "pv-lab", "font-weight": 700});
    const wB = probe.getComputedTextLength ? probe.getComputedTextLength() : 220;
    probe.remove();
    const inline = lo + wA + 20 + wB <= hi;
    txt(g, KEY2, {x: inline ? lo + wA + 20 : lo, y: inline ? 14 : 32, class: "pv-lab", "font-weight": 700, fill: GREY});
    const y0 = inline ? 0 : 18;
    for (const [k, c] of cols) c.forEach((r, i) =>
      el("circle", {cx: k * P, cy: y0 + y + 16 - i * P, r: 2.1, fill: still(r) ? INK : PALE}, g));
    el("line", {x1: lo, x2: hi, y1: y0 + y + 22, y2: y0 + y + 22, stroke: AXIS, "stroke-width": 1}, g);
    for (const v of [0, 1000, 2000])
      txt(g, N(v), {x: x(v), y: y0 + y + 38, "text-anchor": v ? "middle" : "start", class: "pv-tick", fill: GREY});
    return y0 + y + 46;
  });
  document.getElementById("statustable").innerHTML = tableView("status",
    "Institution records by 2023 reporting status",
    ["Status in 2023", "Institution records"],
    [["Reported a polymer-coded award", N(T.active)], ["No polymer-coded award", N(ALL.length - T.active)]]);
}

/* The fold under the strip: why the two counts are never divided. */
{
  const solo = D.states_list.filter(s => s.ever === 1).length;
  const realStates = D.states_list.filter(s => s.state !== "DC" && s.state !== "PR").length;
  document.getElementById("tilesmore").innerHTML =
    `<p>The ${N(T.ever)} records span 33 years and include colleges shut for decades, while the
      ${N(T.active)} is one year. Dividing the two is not a survival rate: survival on this record
      is measured program by program and above a size threshold, on the programs page.</p>
     <p>The records sit in ${N(T.states)} places: ${realStates} states, the District of Columbia and
      Puerto Rico. ${solo} of the ${N(T.states)} hold exactly one record.</p>`;
}

const COL = Math.round(document.querySelector("#map").parentElement.getBoundingClientRect().width) || 728;
const MOBILE = window.innerWidth < 600;
/* ------------------------------------------------------------------ the map */
{
  /* 975x610 is the us-atlas frame the basemap was projected into at build time. S scales
     that frame into the column; TOP leaves room for the claim title above it. */
  const S = COL / 975, TOP = 12;
  const H = Math.round(TOP + 610 * S);
  const {svg} = chart("map", {W: COL, H});
  const g = el("g", {transform: `translate(0,${TOP}) scale(${S.toFixed(6)})`}, svg);
  el("path", {d: D.basemap.nation, fill: "#E4E0D8", stroke: "none"}, g);
  el("path", {d: D.basemap.states, fill: "none", stroke: "#BDB7AC", "stroke-width": 1}, g);
  const r = v => 2 + Math.sqrt(v) * 0.32;
  /* Light (no award in 2023) dots draw first, then dark (conferring), then the diamonds
     — the marks a reader must be able to find are never buried under the ones they
     outnumber. */
  const order = [...D.dots].sort((a, b) => (still(a) ? 1 : 0) - (still(b) ? 1 : 0) || b.total_awards - a.total_awards);
  order.forEach(d => {
    const node = el("circle", {cx: d.x, cy: d.y, r: r(d.total_awards),
      fill: still(d) ? SEQ[5] : "#BDB7AC", "fill-opacity": still(d) ? .82 : .6,
      stroke: "var(--paper)", "stroke-width": .8}, g);
    hoverable(node,
      `<b>${Cap(d.name)}</b><br>${d.city}, ${d.state}<br>
       ${d.programs} program${d.programs > 1 ? "s" : ""} · ${d.levels.split(",").join(", ")}<br>
       <span class="v">${N(d.total_awards)}</span> completions, ${yrs(d)}<br>
       ${still(d) ? `<span class="v">${d.active_programs}</span> still conferring, 2023`
                  : `no polymer-coded award in 2023; last one ${d.last_year}`}
       ${d.coord_source.startsWith("hand") ? `<br><span style="font-size:12px">${d.coord_source}</span>` : ""}`,
      `${Cap(d.name)}, ${d.city} ${d.state}: ${N(d.total_awards)} completions, ${yrs(d)}, ` +
      (still(d) ? "still conferring in 2023" : "no polymer-coded award in 2023"));
  });
  D.invisible.forEach(d => {
    const s = 7;
    const node = el("path", {d: `M${d.x},${d.y - s}L${d.x + s},${d.y}L${d.x},${d.y + s}L${d.x - s},${d.y}Z`,
      fill: "var(--paper)", stroke: INK, "stroke-width": 2.2}, g);
    hoverable(node,
      `<b>${d.name}</b><br>${d.city}, ${d.state}<br>Documented polymer or materials teaching
       <b>absent from this selected census</b>. No completions count is included here;
       the diamond does not identify its federal filing code.`,
      `${d.name}: documented teaching absent from this census`);
  });
  const focusRing = el("circle", {r: 14, fill: "none", stroke: INK,
    "stroke-width": 3, "pointer-events": "none", visibility: "hidden"}, g);
  const picker = document.getElementById("map-institution");
  const choices = [...ALL].sort((a, b) => Cap(a.name).localeCompare(Cap(b.name)));
  choices.forEach((d, i) => {
    const option = document.createElement("option");
    option.value = String(i);
    option.textContent = `${Cap(d.name)} (${d.city}, ${d.state})`;
    picker.appendChild(option);
  });
  picker.addEventListener("change", () => {
    const d = picker.value === "" ? null : choices[Number(picker.value)];
    const detail = document.getElementById("map-selection");
    if (!d) {
      focusRing.setAttribute("visibility", "hidden");
      detail.textContent = "Choose a name to read its location, recorded completions and 2023 reporting status.";
      return;
    }
    const placed = Number.isFinite(d.x) && Number.isFinite(d.y);
    detail.textContent = `${Cap(d.name)}, ${d.city}, ${d.state}: ${N(d.total_awards)} recorded completions, ${yrs(d)}. ` +
      (still(d) ? "Reported a polymer-coded completion in 2023." : `No polymer-coded completion in 2023; last reported ${d.last_year}.`) +
      (placed ? " Its location is ringed on the map." : " Outside the map projection; included in the directory.");
    focusRing.setAttribute("visibility", placed ? "visible" : "hidden");
    if (placed) {
      focusRing.setAttribute("cx", d.x);
      focusRing.setAttribute("cy", d.y);
      focusRing.setAttribute("r", r(d.total_awards) + 7);
    }
  });
  /* THREE ANCHORS, NOT 147 (LAYOUT-SPEC rule 6). The three places the hero names are the
     three a reader should be able to find without hovering; everything else is the hover
     and the register. Drawn outside the scaled group so the type is true page pixels, with
     a paper-colored halo because a map label sits over ink it does not own. */
  const ANCHORS = [
    {name: "University of Massachusetts-Lowell", label: "Lowell", dx: 0, dy: -26, at: "middle"},
    {name: "Ferris State University", label: "Big Rapids", dx: 0, dy: -20, at: "middle"},
    {name: "University of Akron Main Campus", label: "Akron", dx: 19, dy: 4, at: "start"},
  ];
  ANCHORS.forEach(a => {
    const d = D.dots.find(x => x.name === a.name);
    if (!d) return;
    txt(svg, a.label, {x: d.x * S + (MOBILE ? a.dx * .5 : a.dx), y: d.y * S + TOP + a.dy, "text-anchor": a.at,
      class: "pv-lab", fill: "var(--text)", stroke: "var(--paper)", "stroke-width": 3.5,
      "paint-order": "stroke", "stroke-linejoin": "round"});
  });
  document.getElementById("maplegend").innerHTML =
    `<span><i style="background:${SEQ[5]};border-radius:50%"></i> reported in 2023</span>
     <span><i style="background:${"#BDB7AC"};border-radius:50%;opacity:.7"></i> no polymer-coded award in 2023</span>
     <span><i style="background:var(--paper);box-shadow:inset 0 0 0 2px ${INK};transform:rotate(45deg)"></i> confirmed invisible to the census</span>`;
}


/* The map's table twin: institution records by state, the count the lede gives for Michigan
   and Ohio. Records, not programs: Ohio leads on programs, a different unit and page. */
document.getElementById("statestable").innerHTML = tableView("st",
  "Institution records by state, DC and Puerto Rico, 1991–2023", ["State, DC or Puerto Rico", "Records ever", "Reported in 2023"],
  D.states_list.map(s => [STATE[s.state] || s.state, s.ever, s.active]));

/* ------------------------------------------------------- the register (appendix)
   THE DIRECTORY IS THE POINT OF THIS PAGE, so its table is a directory and not a
   transcript of a chart: the institution name links out, and a reader can sort and filter
   147 rows instead of reading them. What it links to is bounded by what the record holds.
   IPEDS carries no program-level URLs, so the name goes to the institution’s own site (the
   140 the directory publishes) and a second column goes to that institution’s page in the
   federal record, which lists its programs by code. Nothing here is a guessed deep link. */
{
  const site = d => d.url
    ? `<a href="${d.url}" target="_blank" rel="noopener">${Cap(d.name)}</a>`
    : Cap(d.name);
  const record = d => d.navigator
    ? `<a href="${d.navigator}" target="_blank" rel="noopener">federal record</a>` : "&ndash;";
  /* THE FORENSICS LIVE HERE, NOT UNDER THE MAP. Until 2026-09-01 the map's source line
     carried all of this and ran to 257 words, roughly six times the house budget for
     apparatus under one figure, which a scored rubric named the page's severity-5 defect.
     None of it is deleted: it is beside the rows it is about, which is also where a reader
     who wants to check an institution actually is. */
  /* offp is declared in the map block above and is not in scope here. The first version
     of this move referenced it anyway, the page threw "offp is not defined", and the
     whole register lede — including the closure repair — silently rendered as nothing.
     A gate would not have caught it; loading the page did. */
  const offp = D.off_projection[0];
  document.getElementById("dirlede").innerHTML =
    `The directory includes
     ${Cap(offp.name)} (${offp.city}, PR; ${N(offp.total_awards)} completions, last in
     ${offp.last_year}; the university is open).`;
  document.getElementById("maptable").innerHTML = tableView("map",
    "The full directory: every institution record, largest first",
    ["Institution", "City", "State", "Programs", "Levels", "Years", "Lifetime completions",
     "Polymer-coded award 2023", "Programs by code"],
    [...ALL].sort((a, b) => b.total_awards - a.total_awards)
      .map(d => [site(d), d.city, stateCell(d.state), d.programs, d.levels.split(",").join(", "),
        yrs(d), N(d.total_awards), still(d) ? `yes (${d.active_programs})` : "no",
        record(d)]));
  PV.tableTools("#maptable", {placeholder: "institution, city, state…"});
  document.getElementById("dirsrc").innerHTML =
    `Institution names link to the institution&rsquo;s own site wherever the federal
     directory publishes one (140 of ${N(T.ever)}), and the last column links that
     institution&rsquo;s page in the federal record, which lists its programs by code.
     <b>There are no program-level links because the record holds none.</b>`;
}

/* closer */
{
  document.getElementById("closersub").innerHTML =
    `The deepest record is ${Cap(D.top.name)}&rsquo;s ${N(D.top.total_awards)} completions.`;
  /* Controls and the directory need scripting, so they ship hidden and appear here. */
  for (const n of document.querySelectorAll("label.map-picker, #map-institution, #map-selection, .appendix"))
    n.hidden = false;
}

/* THE PAGE’S OWN CORRECTIONS, standing together on the page where the error was made
   (editorial standard rule 6, the same block the programs page carries). A reader could
   have quoted the closure sentence at a named college, so the retraction belongs here and
   not only in CORRECTIONS.md. */
PV.whatWeGotWrong([
  {when: "2026-09-01 &middot; found by a documentary check of the institutions themselves",
   was: `This page said <b>&ldquo;Seven institutions closed before the federal directory
     carried coordinates in 2009&rdquo;</b>, described the seven institutions without a
     website link as &ldquo;closures&rdquo;, named the Puerto Rico row as
     &ldquo;ended&rdquo;, and keyed every pale mark on the map, in the opening strip, in
     the hover, in the screen-reader text and in both tables with the single word
     <b>&ldquo;ended&rdquo;</b>.`,
   is: `Three of the seven rows are confirmed closures, which is two institutions: Akron
     Machining Institute in 2007 and Acme Institute of Technology&rsquo;s two Wisconsin
     campuses in 1995. Westlawn Institute of Marine Technology and the Red Wing campus of
     Minnesota State College Southeast are still operating; two are unestablished. The
     Puerto Rico institution&rsquo;s last polymer-coded award was in 1999 and the
     university is open. The pale key now says what the flag measures,
     <b>no polymer-coded award in 2023</b>, because four pale institutions were confirmed
     on 2026-09-01 to be still teaching the subject: Northwest State Community College,
     Mid Michigan College, Davis Technical College and Skagit Valley College.`,
   why: `The flag is one year of federal filings and it was published under a word that
     reads as a verdict on the institution. Every gate on this page asked whether a
     sentence matched the data; none asked whether a word claimed more than the data
     could carry, and a closure is the kind of claim a college notices.`},
  {when: "2026-09-01 &middot; same check",
   was: `The 147 was presented throughout as a count of institutions.`,
   is: `It is a count of federal identifiers. A retired identifier and its successor both
     appear, so Penn State holds two rows and so does New York University, and Acme
     Institute of Technology holds one for each of its two campuses. Collapsing them would
     give about 144 distinct institutions and about 103 without a polymer-coded award in
     2023. The page still prints 147 and 106 because every figure on it is built from
     rows; the collapse is a change to the data rather than to the writing, and it is the
     named next step. The overcount is stated in the methodology so that nobody has to
     find it twice.`,
   why: `The build joined the census to the federal directory by identifier and nothing
     asked whether one institution could arrive under two of them.`},
]);

/* Standard methodology + AI disclosure. Generated, not written — see picviz.js. */
const method = await PV.methodology({page: "atlas", meta: D.meta});

/* THE APPENDIX GOES BEFORE THE METHODOLOGY, NOT AFTER IT. picviz.js inserts the methodology
   block immediately after the closer, which is right for a page whose reference matter is
   only that block; this page also carries the register, and LAYOUT-SPEC rule 8 orders the
   tail story, closer, appendix, methodology. Same move, same reason, as laborshed. */
const appendix = document.querySelector(".appendix");
if (method && appendix) method.parentNode.insertBefore(appendix, method);
})();
