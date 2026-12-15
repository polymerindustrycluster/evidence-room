(async () => {
"use strict";
const DATA = await PV.data("chain-data.json");
const {meta, tiers, enablers, counties, companies, geo} = DATA;
// The headline's words where the reader meets the counts; the data file says Monomer and Fabrication.
for (const t of tiers) t.label = {monomer: "Feedstock", fabricate: "Converters"}[t.key] || t.label;
const N = n => n.toLocaleString("en-US");
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Keep the initial HTML headline and the unfiltered interactive headline aligned. */
const DEK = "The register lists 12 feedstock firms, 235 converters";

/* ------------------------------------------------------------ vocabulary */
const ALIAS = {
  plastics:"plastic", resins:"resin", polymers:"polymer", thermoplastics:"thermoplastic",
  elastomers:"elastomer", rubbers:"rubber", composites:"composite", adhesives:"adhesive",
  coatings:"coating", sealants:"sealant", additives:"additive", moldings:"molding",
  moulding:"molding", moulded:"molding", molded:"molding", molding:"molding",
  extruded:"extrusion", extruding:"extrusion", compounded:"compounding",
  compounds:"compound", machined:"machining", pp:"polypropylene", pe:"polyethylene",
  hdpe:"polyethylene", ldpe:"polyethylene", pu:"polyurethane", pc:"polycarbonate",
  tpe:"elastomer", tpu:"polyurethane", lfam:"large format additive manufacturing",
  antidegradant:"antidegradant", "6ppd":"antidegradant"
};
const EXPAND = {
  antidegradant:["antidegradant","antiozonant","antioxidant","stabilizer","accelerator"],
  recycling:["recycling","recycle","reclaim","regrind","repro","circular"],
  medical:["medical","healthcare","cleanroom","catheter","implant","biocompatible"],
  battery:["battery","separator","electrolyte","electrode","energy storage"],
  packaging:["packaging","package","bottle","container","closure","label"],
  sustainable:["sustainable","biobased","bio-based","compostable","renewable","circular"],
  tooling:["tooling","tool","mold","die","fixture","pattern"]
};
const tok = s => (s||"").toLowerCase().replace(/[^a-z0-9\- ]+/g," ").split(/\s+/)
  .filter(w => w.length > 1).map(w => ALIAS[w] || w);

/* ------------------------------------------------------------ query state */
const state = {q:"", tier:null, county:null, loose:false};

/* Every query token becomes a synonym GROUP. A company must satisfy EVERY group
   (AND), which is what people mean by "chemical recycling". If nothing satisfies
   all of them we fall back to ANY group and say so, rather than silently
   returning a broad OR result and calling it a count. */
function search() {
  const raw = state.q.trim();
  state.loose = false;
  let hits = companies;

  if (raw) {
    const groups = [...new Set(tok(raw))].map(t => [...new Set(EXPAND[t] || [t])]);
    const rawLC = raw.toLowerCase();

    const score = (c, requireAll) => {
      const nameLC = c.n.toLowerCase();
      let total = 0, met = 0, matched = new Set();
      for (const g of groups) {
        let best = 0, label = null;
        for (const t of g) {
          if (nameLC.includes(t))                    { best = Math.max(best, 16); label ??= t; }
          for (const p of c.p) if (p.includes(t))    { best = Math.max(best, 12); label ??= p; break; }
          for (const m of c.m) if (m.includes(t))    { best = Math.max(best, 8);  label ??= m; break; }
          if (c.b.includes(t))                       { best = Math.max(best, 4);  label ??= t; }
        }
        if (best) { met++; total += best; if (label) matched.add(label); }
      }
      if (requireAll && met < groups.length) return null;
      if (!met) return null;
      if (nameLC.includes(rawLC)) total += 70;        // exact company name
      if (c.b.includes(rawLC)) total += 25;           // exact phrase in evidence
      if (c.member) total += 2;                       // tiny nudge, never decisive
      return {c, total, matched:[...matched].slice(0, 4)};
    };

    let scored = companies.map(c => score(c, true)).filter(Boolean);
    if (!scored.length) {
      state.loose = true;
      scored = companies.map(c => score(c, false)).filter(Boolean);
    }
    scored.sort((a, b) => b.total - a.total || a.c.n.localeCompare(b.c.n));
    hits = scored.map(s => Object.assign({}, s.c, {_hits: s.matched}));
  }

  if (state.tier)   hits = hits.filter(c => c.t.includes(state.tier));
  if (state.county) hits = hits.filter(c => c.c === state.county);
  return hits;
}

/* ----------------------------------------------------------- chain render */
/* foot is the band BELOW the plot: two-line tier labels end at 451, so the per-tier
   break marks and the flow caption need room of their own. They used to be written at
   470 and 464 inside a 470-tall viewBox, which put them on the same line as each other
   and clipped their descenders at the frame. */
const CH = {w:1180, h:470, padL:78, padR:78, top:118, botPad:96, foot:46};
const svgNS = "http://www.w3.org/2000/svg";
const el = (t, a) => { const n = document.createElementNS(svgNS, t);
  for (const k in a) if (a[k] != null) n.setAttribute(k, a[k]); return n; };

function spline(pts) {                       // smooth monotone-ish cubic through points
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0,y0] = pts[i], [x1,y1] = pts[i+1], dx = (x1 - x0) * .42;
    d += `C${x0+dx},${y0} ${x1-dx},${y1} ${x1},${y1}`;
  }
  return d;
}

const chainSvg = document.getElementById("chain");
function drawChain(hits) {
  const filtered = state.q.trim() !== "" || state.county !== null;
  const counts = tiers.map(t => hits.filter(c => c.t.includes(t.key)).length);
  const base   = tiers.map(t => t.neo);
  // A subset of 10 firms drawn on a 0-246 scale is a flat line. Re-fit the scale
  // to the query and say so, rather than draw an honest but unreadable hairline.
  const scaleMax = Math.max(...(filtered ? counts : base), 1);
  const usable = CH.h - CH.top - CH.botPad, half = usable / 2, cy = CH.top + half;
  const step = (CH.w - CH.padL - CH.padR) / (tiers.length - 1);
  const X = i => CH.padL + i * step;
  const H = v => Math.max(v > 0 ? 3.5 : 0, (v / scaleMax) * (half - 14));

  // expected shape: outside-region mix rescaled to the NEO total
  const neoSum = base.reduce((a,b) => a+b, 0);
  const outSum = tiers.reduce((a,t) => a + t.outside, 0);
  const expected = tiers.map(t => t.outside * (neoSum / outSum));

  /* Keep the <title> the svg's aria-labelledby points to: the old loop kept exactly
     one child, and that child was the leading whitespace text node, so every redraw
     deleted the chart's accessible name. Found by a first-read editor, 2026-09-01. */
  [...chainSvg.childNodes].forEach(n => {
    if (!(n.nodeType === 1 && n.tagName.toLowerCase() === "title")) chainSvg.removeChild(n); });

  const defs = el("defs");
  const grad = el("linearGradient", {id:"ribbon", x1:"0", y1:"0", x2:"1", y2:"0"});
  [["0%","#188295"],["100%","#188295"]].forEach(([o,c]) =>
    grad.appendChild(el("stop", {offset:o, "stop-color":c})));
  defs.appendChild(grad);
  chainSvg.appendChild(defs);

  // The expected-shape guide compares the whole classified base against the
  // megaregion mix. It says nothing about a subset, so it goes away on a query.
  if (!filtered) {
    const eTop = expected.map((v,i) => [X(i), cy - H(v)]);
    const eBot = expected.map((v,i) => [X(i), cy + H(v)]).reverse();
    chainSvg.appendChild(el("path", {class:"expected", d: spline(eTop)}));
    chainSvg.appendChild(el("path", {class:"expected", d: spline(eBot)}));
  }

  const vals = filtered ? counts : base;
  const rTop = vals.map((v,i) => [X(i), cy - H(v)]);
  const rBot = vals.map((v,i) => [X(i), cy + H(v)]).reverse();
  const ribbon = el("path", {d: spline(rTop) + "L" + spline(rBot).slice(1) + "Z",
    fill:"url(#ribbon)"});
  chainSvg.appendChild(ribbon);
  if (!REDUCED) {
    ribbon.animate([{opacity:.35}, {opacity:1}], {duration:260, easing:"ease-out"});
  }

  tiers.forEach((t, i) => {
    const x = X(i), v = vals[i], exp = expected[i];
    const ratio = exp > 0 ? v / exp : 1;
    const thin = !filtered && ratio < .62;
    const on = state.tier === t.key;

    const g = el("g", {class:"tierhit" + (on ? " tier-on" : ""), tabindex:"0",
      role:"button", "aria-pressed":String(on), "data-focuskey":"tier-svg:" + t.key,
      "aria-label":`${t.label}: ${v} companies. Filter the chain to this stage.`});
    g.appendChild(el("rect", {class:"hit", x:x-58, y:CH.top-92, width:116,
      height:CH.h-CH.top+62, fill:"transparent"}));
    g.appendChild(el("line", {x1:x, y1:CH.top-30, x2:x, y2:CH.h-CH.botPad+42,
      stroke:"#E4E0D8", "stroke-width":"1"}));

    const num = el("text", {class:"tiernum" + (thin ? " thin" : ""), x, y:CH.top-42,
      "text-anchor":"middle"});
    num.textContent = N(v);
    g.appendChild(num);

    const lab = el("text", {class:"tierlab", x, y:CH.h-CH.botPad+62, "text-anchor":"middle"});
    t.label.split(" & ").forEach((part, k, arr) => {
      const ts = el("tspan", {x, dy: k === 0 ? 0 : 15});
      ts.textContent = part + (k < arr.length-1 ? " &" : "");
      lab.appendChild(ts);
    });
    g.appendChild(lab);

    const sub = el("text", {class:"tiersub", x, y:CH.top-22, "text-anchor":"middle"});
    sub.textContent = filtered ? `of ${N(base[i])}` : `expected about ${Math.round(exp)}`;
    g.appendChild(sub);
    if (thin) {
      const bm = el("text", {class:"breakmark", x, y:CH.h+6,
        "text-anchor":"middle"});
      bm.textContent = `${Math.round(ratio*100)}% of expected`;
      g.appendChild(bm);
    }
    // SVG elements have no HTMLElement.click(), so both paths call one handler.
    const toggle = () => { state.tier = on ? null : t.key; render(); };
    g.addEventListener("click", toggle);
    g.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
    chainSvg.appendChild(g);
  });

  const note = el("text", {class:"axisnote", x:CH.padL, y:CH.h+36});
  note.textContent =
    `Flow of material, left to right. Recycling returns to the front of the chain.`;
  chainSvg.appendChild(note);
  chainSvg.setAttribute("viewBox", `0 0 ${CH.w} ${CH.h + CH.foot}`);

  document.getElementById("scalenote").innerHTML = filtered
    ? (Math.max(...counts) ? `<b>Scale re-fits to this query</b>: widest stage is ${N(scaleMax)}`
                           : `<b>No stage has a match</b>`)
    : `<b>Scale</b>: widest stage is ${N(scaleMax)} companies`;
  drawChainBars(vals, base, expected, filtered);
  PV.rove(chainSvg, ".tierhit");    // one Tab stop for the six stages, arrows between them
}

/* Phone form: the same six numbers as stacked bars, because a 1240-wide ribbon
   scaled into 350 CSS pixels loses every label that makes it readable. */
function drawChainBars(vals, base, expected, filtered) {
  const max = Math.max(...vals, 1);
  const box = document.getElementById("chainbars");
  box.innerHTML = tiers.map((t, i) => {
    const v = vals[i], exp = expected[i], ratio = exp > 0 ? v / exp : 1;
    const thin = !filtered && ratio < .62;
    const on = state.tier === t.key;
    const expPct = filtered ? null : Math.min(100, (exp / max) * 100);
    return `<div class="cbar${thin ? " thin" : ""}" role="button" tabindex="0"
        aria-pressed="${on}" data-tier="${t.key}" data-focuskey="tier-bar:${t.key}"
        aria-label="${t.label}: ${v} companies">
      <div class="cb-lab">${t.label}</div>
      <div class="cb-num">${N(v)}</div>
      <div class="cb-track">
        <div class="cb-fill" style="width:${(v / max) * 100}%"></div>
        ${expPct != null ? `<div class="cb-exp" style="left:${expPct}%"></div>` : ""}
      </div>
      <div class="cb-sub">${filtered ? `of ${N(base[i])} classified here`
        : `expected about ${Math.round(exp)}${thin ? ` &middot; ${Math.round(ratio * 100)}% of expected` : ""}`}</div>
    </div>`;
  }).join("");
  box.querySelectorAll(".cbar").forEach(node => {
    const toggle = () => {
      state.tier = state.tier === node.dataset.tier ? null : node.dataset.tier;
      render();
    };
    node.addEventListener("click", toggle);
    node.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
  });
  PV.rove(box, ".cbar");
}

/* ------------------------------------------------------------- map render */
const mapSvg = document.getElementById("map");
function drawMap(hits) {
  /* The box FOLLOWS the map, not the other way round. With a fixed 660x470 viewBox the
     projection fitted by whichever dimension bound first — height, for this region — and
     the fourteen counties then occupied barely half the width of their own container, with
     the rest dead space. Worse, squeezing the map that small is what pushed the Summit and
     Portage labels into each other. Width is fixed; height is whatever the geography is. */
  const MW = 660, pad = 16;
  let minX=180, maxX=-180, minY=90, maxY=-90;
  const rings = geo.features.map(f => {
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates]
                                                : f.geometry.coordinates;
    polys.forEach(p => p.forEach(r => r.forEach(([lo,la]) => {
      if (lo<minX) minX=lo; if (lo>maxX) maxX=lo;
      if (la<minY) minY=la; if (la>maxY) maxY=la;
    })));
    return {name: f.properties.NAME || f.properties.name, polys};
  });
  const k = Math.cos((minY+maxY)/2 * Math.PI/180);
  const sc = (MW - pad*2) / ((maxX-minX)*k);
  const MH = Math.round((maxY-minY)*sc + pad*2);
  mapSvg.setAttribute("viewBox", `0 0 ${MW} ${MH}`);
  const ox = pad, oy = pad;
  const PX = lo => ox + (lo-minX)*k*sc, PY = la => oy + (maxY-la)*sc;

  const byCounty = {};
  counties.forEach(c => byCounty[c.county] = c);
  const unshaded = rings.map(r => r.name).filter(n => !byCounty[n]);
  if (unshaded.length) throw new Error(
    "chain: map counties missing from the register table: " + unshaded.join(", "));
  const liveCount = {};
  hits.forEach(c => liveCount[c.c] = (liveCount[c.c]||0) + 1);
  const filtered = state.q.trim() !== "" || state.tier !== null;

  /* Six classes from the colour tokens: pale grey for none, lighter than the first teal step so a darker county always holds more records, the action teal at three strengths, then ink and deep. */
  const KS = [["#EFEDE8", 1], ["#188295", .18], ["#188295", .35], ["#188295", .55], ["#0C6473", 1], ["#073F49", 1]];
  const cls = count => count === 0 ? 0 : 1 + [25, 50, 100, 200].filter(boundary => count >= boundary).length;
  const shade = count => KS[cls(count)][0];
  const alpha = count => KS[cls(count)][1];
  const ink = count => cls(count) >= 4 ? "#FAF9F7" : "#141A1C";

  [...mapSvg.childNodes].forEach(n => {
    if (!(n.nodeType === 1 && n.tagName.toLowerCase() === "title")) mapSvg.removeChild(n); });
  rings.forEach(r => {
    const rec = byCounty[r.name];
    const val = filtered ? (liveCount[r.name]||0) : rec.classified;
    let cx=0, cy=0, n=0;
    const d = r.polys.map(p => p.map(ring =>
      ring.map(([lo,la], i) => {
        const x = PX(lo), y = PY(la); cx+=x; cy+=y; n++;
        return (i ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1);
      }).join("") + "Z").join("")).join("");
    const on = state.county === r.name;
    const path = el("path", {class:"county" + (on ? " on" : ""), d,
      fill: shade(val), "fill-opacity": alpha(val), tabindex:"0", role:"button", "aria-pressed":String(on),
      "data-focuskey":"county:" + r.name,
      "aria-label":`${r.name} County: ${val} ${filtered ? "matching" : "classified"} company records, ` +
                   `${rec.cbp_estab} Census establishments.`});
    const toggle = () => { state.county = on ? null : r.name; render(); };
    path.addEventListener("click", toggle);
    path.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
    mapSvg.appendChild(path);
    if (r.name === "Cuyahoga") cy += 26 * n; // the vertex mean sits on the lake edge; move the label onto land
    const t = el("text", {class:"clab", x:(cx/n).toFixed(0), y:(cy/n).toFixed(0),
      "text-anchor":"middle", fill: ink(val)});
    t.textContent = r.name;
    mapSvg.appendChild(t);
    const v = el("text", {class:"clab", x:(cx/n).toFixed(0),
      y:(cy/n + 14).toFixed(0), "text-anchor":"middle",
      fill: ink(val)});
    v.textContent = val;
    mapSvg.appendChild(v);
  });
  PV.rove(mapSvg, "path.county");
}

/* ------------------------------------------------------------ side panels */
function drawCoverage() {
  const rows = [...counties].sort((a,b) => b.classified - a.classified || a.county.localeCompare(b.county));
  document.getElementById("covbody").innerHTML = rows.map(r =>
    `<tr data-county="${r.county}">
      <td>${r.county}</td><td>${r.classified}</td><td>${r.cbp_estab}</td></tr>`
  ).join("");
  document.querySelectorAll("#covbody tr").forEach(tr => {
    tr.addEventListener("click", () => {
      const c = tr.firstElementChild.textContent;
      state.county = state.county === c ? null : c; render();
      document.getElementById("takeaway").scrollIntoView({behavior: REDUCED ? "auto" : "smooth"});
    });
  });
  document.getElementById("mapsrc").innerHTML =
    `Map: classified company records, or matching records when a search or stage filter is active.
      The table retains the full classified count. Census columns are separate context:
      County Business Patterns 2023, NAICS 325 (chemicals) and 326 (plastics and rubber products).
      These sources have different units and industry scopes; their quotient cannot measure
      register coverage. Census totals: ${N(meta.cbp_estab)} establishments and
      ${N(meta.cbp_emp)} reported employees across the fourteen counties.`;
}

function drawMethods() {
  const HO = meta.holdout;
  const cards = [
    ["What a row is", `One company record from vault notes, not one plant. The register does not
      enumerate all of a company’s sites. Census counts establishments; a coverage rate would
      need matched sites and industry scope. A company with a recorded address outside the
      region can still run a plant inside it. The address filter cannot establish that a
      regional plant is absent.`],
    ["What is held out, and why", `<b>${N(meta.holdout_total)}</b> previously included records fail the register’s address rule, which needs a qualifying county <b>and</b> an Ohio or
      blank state. <b>${HO.homonym_county_join.n}</b> are Wayne County, <i>Michigan</i> companies
      joined to Wayne County, Ohio on the name alone; they move to the comparison set, where the
      same rows were missing. <b>${HO.regional_site_nonregional_company.n}</b> has a recorded address
      outside the region: ${HO.regional_site_nonregional_company.names.join(", ")}.
      <b>${HO.address_missing.n}</b> carry no address at all: ${HO.address_missing.names.map(n => n === "STERIS" ? "company STERIS" : n).join(", ")}.
      Assigning them a county would invent the missing address,
      so their regional membership remains unresolved. None of
      this says a company is incapable or absent from the region.`],
    ["The chain", `A company can sit at more than one stage, so the six stages hold
      <b>${N(tiers.reduce((a, t) => a + t.neo, 0))}</b> assignments on <b>${N(companies.filter(c => tiers.some(t => c.t.includes(t.key))).length)}</b> records. The fifth stage, finished-product OEM, is the original
      equipment manufacturer whose name goes on the object.`],
    ["The expected shape", `The dashed guide is <b>the rest of this register</b>: the
      <b>${N(meta.outside_total)}</b> records without a qualifying address in these fourteen counties,
      rescaled to the regional total. The residual is not filtered to any named market and must not be read
      as a set of selected peers. It compares <b>mix</b>, not size, and both sides share one collection
      method. What draws it is the <b>${N(tiers.reduce((a, t) => a + t.outside, 0))}</b> stage
      assignments those records carry, counted the same way as the stage numbers above. A record
      with no stage recorded never reaches the guide.`],
    ["Unclassified is not incapable", `<b>${N(meta.unclassified)}</b> of ${N(meta.neo_total)} records
      carry no value-chain role yet. They are absent from the ribbon and the classified-count map. Absence
      here is missing evidence, never a finding.`],
    ["Vocabulary", `The ${N(meta.neo_total)} regional records hold <b>${N(meta.raw_processes)}</b>
      distinct process strings and <b>${N(meta.raw_materials)}</b> material strings. A first
      normalization pass collapses these to ${N(meta.norm_processes)} and ${N(meta.norm_materials)}.
      The held source retains the raw vocabulary; cards retain the earlier display limits.`],
    ["What this is not", `A prototype over a mined convenience sample, as of ${meta.as_of}. Not a
      census, not a certification, and not a statement that any firm can or cannot do a job. PIC does
      not certify capability.`]
  ];
  document.getElementById("methods").innerHTML = cards
    .map(([h,p]) => `<div><h3>${h}</h3><p>${p}</p></div>`).join("");
}

/* --------------------------------------------------------------- results */
function drawCards(hits) {
  const shown = hits.slice(0, 48);
  const box = document.getElementById("cards");
  if (!hits.length) {
    box.innerHTML = `<div class="empty" style="grid-column:1/-1"><strong>Nothing classified matches that.</strong>
      That is a gap in PIC’s notes as often as a gap in the region. Try a broader term, or clear the
      filters.</div>`;
    return;
  }
  box.innerHTML = shown.map(c => {
    const member = !!c.member;
    const roles = c.r.slice(0,3).map(r => `<span class="role">${r}</span>`).join("");
    const hits2 = c._hits && c._hits.length
      ? `<p class="hits">matched: ${c._hits.join(" &middot; ")}</p>` : "";
    const name = c.w ? `<a href="${c.w}" target="_blank" rel="noopener">${c.n}</a>` : c.n;
    return `<article class="card">
      ${member ? '<div class="badge">PIC member</div>' : ""}
      <h3>${name}</h3>
      <p class="where">${c.y ? c.y + ", " : ""}${c.c ? c.c + " County" : "county not recorded"}</p>
      <div class="roles">${roles || '<span class="role">unclassified</span>'}</div>
      ${c.s ? `<p class="sum">${c.s}</p>` : ""}
      ${hits2}
    </article>`;
  }).join("");
}

/* ------------------------------------------------------------------ chips */
const CHIPS = ["injection molding", "extrusion", "compounding", "chemical recycling",
               "antidegradant", "medical", "packaging film", "polyurethane", "silicone"];
document.getElementById("chips").innerHTML = CHIPS
  .map(c => `<button class="chip" type="button" aria-pressed="false">${c}</button>`).join("");
document.querySelectorAll("#chips .chip").forEach(b => {
  b.addEventListener("click", () => {
    const v = b.textContent;
    state.q = (state.q === v) ? "" : v;
    document.getElementById("q").value = state.q;
    render();
  });
});

/* ----------------------------------------------------------------- render */
function headline(hits) {
  const t  = document.getElementById("takeaway");
  const sf = document.getElementById("standfirst");
  const q  = state.q.trim();
  const parts = [];
  if (q) parts.push(`&ldquo;${q}&rdquo;`);
  if (state.tier) parts.push(tiers.find(x => x.key === state.tier).label.toLowerCase());
  if (state.county) parts.push(`${state.county} County`);

  if (!parts.length) {
    t.innerHTML = DEK;
    /* THIS MUST SAY WHAT THE STATIC DEK SAYS, which is now structural: both read DEK.
       On 2026-09-01 the rendered version was rewritten to disclose the Michigan join and
       the static one was not, so a reader without JavaScript met the old universal
       ("Every company ... classified in the fourteen counties") while a reader with it met
       a bug report. Two deks, two findings, one page. */
    sf.innerHTML = `Those are August 2026 records with addresses in fourteen Northeast Ohio counties, <b>${N(meta.neo_total)}</b> in all, ${N(meta.unclassified)} with no value-chain role. They count the cluster’s register, not every company.`;
    return;
  }
  const cties = new Set(hits.map(h => h.c).filter(Boolean));
  const members = hits.filter(h => h.member).length;
  t.innerHTML = hits.length
    ? `<em>${N(hits.length)}</em> ${hits.length === 1 ? "company" : "companies"} for ${parts.join(", ")}.`
    : `Nothing classified for ${parts.join(", ")}.`;
  sf.innerHTML = hits.length
    ? `Across ${cties.size} ${cties.size === 1 ? "county" : "counties"}${members ?
        `, ${members} of them ${members === 1 ? "a PIC member" : "PIC members"}` : ""}.
       ${state.q.trim() || state.county   // the same test drawChain uses: a stage alone does not rescale
          ? "The ribbon shows where on the chain those with a stage sit, rescaled to this query; under each stage is how many of everything classified there this reaches."
          : "The ribbon still shows the whole register, with this stage marked."}${state.loose ? ` <b>No company matched
       every word</b>, so this is a broadened match on any of them.` : ""}`
    : `PIC’s notes hold no classified match. That is a gap in the notes as often as a gap in the
       region: ${N(meta.unclassified)} records here still carry no value-chain role.`;
}

/* A CONTROL THAT REDRAWS ITSELF KEEPS THE READER'S FOCUS. Pressing a stage or a county
   re-renders the ribbon, the bars and the map, which replaces the very node that had
   focus, and a keyboard reader was dropped onto <body> (review of 5 October 2026). The
   onFonts refocus every page uses finds the successor by aria-label; here the label
   carries the live count, which the press itself changes, so each control also carries a
   stable data-focuskey and that is the key looked up. tools/access.mjs presses a stage
   and a county from the keyboard and fails if focus does not land on the same control. */
function render() {
  const a = document.activeElement;
  const key = a && a.getAttribute && a.getAttribute("data-focuskey");
  renderAll();
  if (key && !a.isConnected) {
    const n = [...document.querySelectorAll("[data-focuskey]")]
      .find(e => e.getAttribute("data-focuskey") === key);
    if (n) n.focus({preventScroll: true});
  }
}

function renderAll() {
  const hits = search();
  headline(hits);
  drawChain(hits);
  drawMap(hits);
  drawCards(hits);
  document.getElementById("qclear").hidden = !(state.q || state.tier || state.county);
  document.querySelectorAll("#chips .chip").forEach(b =>
    b.setAttribute("aria-pressed", String(b.textContent === state.q)));
  const bits = [];
  if (state.tier) bits.push(tiers.find(x => x.key === state.tier).label);
  if (state.county) bits.push(state.county + " County");
  document.getElementById("ressub").innerHTML = bits.length || state.q
    ? `${N(hits.length)} of ${N(meta.neo_total)} records${
        bits.length ? " &middot; " + bits.join(" &middot; ") : ""}. Company records: first
        ${Math.min(48, hits.length)}.`
    : `All ${N(meta.neo_total)} records with a qualifying address in the fourteen counties,
       ${N(meta.unclassified)} of them not yet classified. Company records: first 48.`;
  document.getElementById("ressrc").innerHTML =
    `Source: GAC-PIC vault company notes, extracted ${meta.as_of}. Capability is inferred from those
     notes. PIC does not certify these firms and this page is not a supplier qualification.`;
  const h = [state.q && "q=" + encodeURIComponent(state.q),
             state.tier && "tier=" + state.tier,
             state.county && "county=" + encodeURIComponent(state.county)].filter(Boolean).join("&");
  history.replaceState(null, "", h ? "#" + h : location.pathname);
}

/* ------------------------------------------------------------------ wiring */
const qEl = document.getElementById("q");
let timer;
qEl.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(() => { state.q = qEl.value; render(); }, 120);
});
qEl.addEventListener("keydown", e => { if (e.key === "Escape") {
  qEl.value = ""; state.q = ""; render(); } });
document.getElementById("qclear").addEventListener("click", () => {
  qEl.value = ""; state.q = ""; state.tier = null; state.county = null; render(); qEl.focus();
});
["query", "chips", "covtable", "copycsv", "cardsbox", "methodsbox"].forEach(id => { document.getElementById(id).hidden = false; });
document.getElementById("copycsv").addEventListener("click", async e => {
  const hits = search();
  const q = v => `"${String(v ?? "").replaceAll('"','""')}"`;
  const csv = [["Company","City","County","Value chain roles","Processes","Membership","Website"]
    .map(q).join(",")].concat(hits.map(c => [c.n, c.y, c.c, c.r.join("; "),
    c.p.join("; "), c.member ? "member" : "", c.w].map(q).join(","))).join("\r\n");
  try { await navigator.clipboard.writeText(csv);
    e.target.textContent = `Copied ${N(hits.length)} rows`;
  } catch { e.target.textContent = "Clipboard blocked"; }
  setTimeout(() => e.target.textContent = "Copy these rows as CSV", 2200);
});

const hash = new URLSearchParams(location.hash.slice(1));
if (hash.get("q")) { state.q = hash.get("q"); qEl.value = state.q; }
if (hash.get("tier")) state.tier = hash.get("tier");
if (hash.get("county")) state.county = hash.get("county");


/* --------------------------------------- supply vs demand, one spine ------ */
const VIZ = await PV.data("viz-data.json");
{
  const {el, txt, ticks, frame, hoverable, tableView, SEQ, CAT} = PV;
  const rows = VIZ.spine;
  const W = 1100, H = 60 + rows.length*46 + 70, m = {t:44, b:66};
  /* -30 left the left axis's own '246' tick 6px past the edge below 1100px. 2026-09-01. */
  const mid = W/2, gap = 150, half = mid - gap/2 - 42;
  const h = H - m.t - m.b;
  const svg = document.getElementById("sd");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const maxS = Math.max(...rows.map(r=>r.supply));
  const maxD = Math.max(...rows.map(r=>r.demand));
  const xL = v => mid - gap/2 - (v/maxS)*half;
  const xR = v => mid + gap/2 + (v/maxD)*half;
  txt(svg,"Classified companies",{x:mid-gap/2,y:m.t-18,"text-anchor":"end",class:"pv-axlab"});
  txt(svg,"2026 applications",{x:mid+gap/2,y:m.t-18,class:"pv-axlab"});
  rows.forEach((r,i)=>{
    const y = m.t + i*46, bh = 22;
    txt(svg,r.label,{x:mid,y:y+bh-4,"text-anchor":"middle",class:"pv-lab"});
    el("rect",{x:xL(r.supply),y:y+bh+4,width:mid-gap/2-xL(r.supply),height:14,
      fill:"#188295",rx:4},svg);
    el("rect",{x:mid+gap/2,y:y+bh+4,width:(r.demand/maxD)*half,height:14,
      fill:"#C85F0C",rx:4},svg);
    txt(svg,r.supply,{x:xL(r.supply)-9,y:y+bh+16,"text-anchor":"end",class:"pv-lab"});
    txt(svg,r.demand,{x:xR(r.demand)+9,y:y+bh+16,class:"pv-lab"});
    const ratio = r.demand ? (r.supply/r.demand) : null;
    hoverable(el("rect",{x:0,y:y-4,width:W,height:46,fill:"transparent"},svg),
      `<b>${r.label}</b><br><span class="v">${r.supply}</span> classified companies<br>
       <span class="v">${r.demand}</span> applications${ratio!=null?
       `<br><span class="v">${ratio.toFixed(1)}</span> companies per application`:""}`,
      `${r.label}: ${r.supply} companies, ${r.demand} applications`);
  });

  document.getElementById("sdtable").innerHTML = tableView("sd",
    "Companies and applications at each stage",
    ["Stage","Classified companies","2026 applications","Companies per application","Requested"],
    rows.map(r=>[r.label, r.supply, r.demand,
      r.demand ? (r.supply/r.demand).toFixed(1) : "—",
      "$" + r.demand_usd.toLocaleString("en-US")]));
}

/* Beat: what the 710 records carry. Three counts the page already prints. */
{
  const stageN = VIZ.supply_meta.spine_classified, cls = meta.neo_total - meta.unclassified;
  const rows = [["Stage role", stageN, "#188295"],
    ["Supporting roles only", cls - stageN, "#BDB7AC"],
    ["No value-chain role", meta.unclassified, "#E4E0D8"]];
  const drawRoles = () => {
    const W = Math.max(300, Math.round(document.getElementById("roles").parentElement.clientWidth));
    const stack = W < 640, bh = stack ? 20 : 28, gap = stack ? 10 : 16, lh = stack ? 19 : 0, lw = stack ? 0 : 230, pad = 80, rh = bh + lh + gap;
    const {svg} = PV.chart("roles", {W, H: 12 + rows.length * rh, m: {t: 12, r: 8, b: 8, l: 8}});
    const mx = Math.max(...rows.map(r => r[1]));
    const x = v => lw + v / mx * (W - lw - pad);
    rows.forEach(([lab, v, c], i) => {
      const y = 12 + i * rh + lh;
      PV.txt(svg, lab, {x: 0, y: stack ? y - 5 : y + bh / 2 + 5, class: "pv-lab"});
      PV.el("rect", {x: lw, y, width: Math.max(x(v) - lw, 2), height: bh, fill: c}, svg);
      PV.txt(svg, N(v), {x: x(v) + 8, y: y + bh / 2 + 5, class: "pv-lab"}, svg);
    });
    svg.setAttribute("viewBox", `0 0 ${W} ${12 + rows.length * rh}`);
  };
  document.getElementById("rolestable").innerHTML = PV.tableView("rl", "Records by role",
    ["Records", "Count"], rows.map(([l, v]) => [l, N(v)]));
  drawRoles();
  addEventListener("resize", drawRoles);
}

drawCoverage();
drawMethods();
render();
addEventListener("resize", () => { drawChain(search()); }, {passive:true});

/* W4 scope chip for the register count, in its own host so the query-driven standfirst
   rewrite never removes it. */
PV.scopeChip(document.getElementById("chainfig"), "chain-neo-total");
const feedstock = companies.filter(c => c.t.includes("monomer")).length;
const converters = companies.filter(c => c.t.includes("fabricate")).length;
PV.figures([
  ["key", feedstock, `feedstock firms, ${converters} converters`,
   "", {scope: "chain-supply-demand"}],
]);

/* The page's own dated correction, in the house block (2026-10-04, DECISIONS.md D1). */
PV.whatWeGotWrong([{
  when: "Correction, 4 October 2026.",
  was: "The methods called this register&rsquo;s fourteen counties NEO-14.",
  is: "They are PIC-12+2: the twelve PIC-12 counties plus Columbiana and Tuscarawas. " +
    "NEO-14 now names only the different fourteen-county set that PIC&rsquo;s company vault " +
    "tags records against.",
  why: "Two county sets carried one name, so a reader could not tell which counties a " +
    "NEO-14 figure covered.",
}]);

/* Standard methodology + AI disclosure. Generated, not written — see picviz.js. */
/* chain-data.json carries counts but no limitation prose, so the disclosure is written
   here. Spread rather than replaced, so the file’s own meta still reaches the block. */
await PV.methodology({page: "chain", meta: {...DATA.meta,
  /* The dateline reads this, not the register's own date: the two Census responses behind
     the county comparison were retrieved on 2026-09-11 (_data/SOURCES.json, cbp), after the
     14 August extract. meta.as_of stays the extract date, which the methods print.
     shortcut: the date is typed here, not read from chain-data.json, which holds no Census
     date, so verify_consistency.py cannot see it; a newer extract or Census pull would hide
     behind it. Upgrade: record the Census retrieval date in the data file's meta by patch script. */
  as_of: "11 September 2026",
  not: "A capability map, not a supplier list. Presence here means the vault records a " +
    "company as doing this work. It is not a qualification, an endorsement, or evidence " +
    "of current capacity.",
  excludes: `${DATA.meta.unclassified} of ${DATA.meta.neo_total} regional records carry no ` +
    "usable classification and appear at no stage. Absence from a stage means the " +
    "vault does not record that capability, not that nobody in the region has it. A further " +
    `${DATA.meta.holdout_total} records are held out of every regional total and named in ` +
    "the data: 64 joined to an Ohio county from Michigan on the county name, one " +
    "carrying an address outside the region, and ten with no " +
    "address recorded at all.",
  caution: "Company descriptions are reproduced as the companies wrote them. They are " +
    "self-descriptions, not audited capability statements.",
  geography: "Register records use PIC-12+2, the register’s fourteen-county CODEBOOK set: " +
    "county in the fourteen AND state Ohio or blank. " +
    "PIC-12+2 contains all twelve PIC-12 counties plus Columbiana and Tuscarawas; figures here will not reconcile with the " +
    "cluster-health dashboard. The 2026 applications on this page carry no geographic " +
    "filter at all: all 59 are counted wherever the applicant sits, 38 of them in Ohio.",
}});
})();
