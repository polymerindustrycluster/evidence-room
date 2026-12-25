/* PIC chart core — shared by every rebuilt prototype.
   Palette validated with dataviz/scripts/validate_palette.js:
     categorical #008BA8,#C85F0C,#A32A78 → 6/6 PASS light; dark WARN on plum,
     relieved by direct labels + table view (never dismissed).
     sequential = PIC teal ramp, monotonic light→dark.
   Rules enforced here: one axis per chart, solid hairline grid, thin marks,
   selective direct labels, hover on every mark, table-view twin. */
const PV = (() => {
  const NS = "http://www.w3.org/2000/svg";
  /* fill and stroke go on the STYLE, not as attributes, and that is not a preference.
     A presentation attribute sits BELOW every stylesheet rule in the cascade, so
     `fill="#fff"` on an element carrying class="pv-lab" loses to `.pv-lab{fill:...}` —
     silently, with no error and no console warning. That is how six charts came to print
     white-on-dark value labels in dark ink: the value sitting on the darkest cell of a
     heat matrix, which is exactly the number a reader most wants to read. Promoting the
     two color properties to inline style makes an explicit color win by construction. */
  const el = (t, a, p) => {
    const n = document.createElementNS(NS, t);
    for (const k in a) {
      if (a[k] == null) continue;
      if (k === "fill" || k === "stroke") n.style[k] = a[k];
      else n.setAttribute(k, a[k]);
    }
    if (p) p.appendChild(n);
    return n;
  };
  const txt = (p, s, a) => { const n = el("text", a, p); n.textContent = s; return n; };
  /* Negative numbers print with a true minus (U+2212), not the ASCII hyphen JS
     produces: the hyphen is a third the width of the digits beside it and reads as a
     stray dash. FT/Datawrapper practice; found 2026-08-31 when four axis ticks leaked
     hyphens while every hand-written negative on the same pages used the minus.
     Applied at the tick primitive so no caller can forget. */
  const mneg = v => String(v).replace(/(^|[\s(])-(?=\d)/g, "$1\u2212");

  const CAT = ["#008BA8", "#C85F0C", "#A32A78"];
  const SEQ = ["#CFE8EC", "#9FD2DA", "#6BB8C4", "#3D9CAC", "#1A8A9E", "#0C6473"];
  const GRAY = "#B9B3A9", INK = "#0C6473";
  const usd = n => "$" + Math.round(n).toLocaleString("en-US");
  const usdShort = n => n >= 1e6 ? "$" + (n / 1e6).toFixed(n % 1e6 ? 1 : 0) + "M"
                     : n >= 1e3 ? "$" + Math.round(n / 1e3) + "k" : "$" + n;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* nice round ticks */
  function ticks(lo, hi, n = 5) {
    const span = hi - lo || 1;
    const raw = span / n;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || mag * 10;
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  }

  /* one shared tooltip element per page */
  let tip;
  function tooltip() {
    if (tip) return tip;
    tip = document.createElement("div");
    tip.className = "pv-tip";
    tip.setAttribute("role", "status");
    document.body.appendChild(tip);
    return tip;
  }
  function showTip(html, ev) {
    const t = tooltip();
    t.innerHTML = html;
    t.classList.add("on");
    const r = t.getBoundingClientRect();
    let x = ev.clientX + 14, y = ev.clientY - r.height - 12;
    if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14;
    if (y < 8) y = ev.clientY + 18;
    /* Flipping left alone pushed a wide tip off a phone's left edge and cut its digits
       (68.5% read 8.5%): keep the whole box on screen. */
    const vw = document.documentElement.clientWidth || innerWidth;
    x = Math.max(8, Math.min(x, vw - r.width - 8));
    y = Math.max(8, Math.min(y, innerHeight - r.height - 8));
    t.style.left = x + "px"; t.style.top = y + "px";
  }
  const hideTip = () => tip && tip.classList.remove("on");

  /* Attach hover + keyboard focus to a mark. Tooltips enhance, never gate:
     every value is also in the table view. */
  function hoverable(node, html, label) {
    node.setAttribute("role", "img");
    if (label) node.setAttribute("aria-label", label);
    enlist(node);
    node.addEventListener("pointerenter", e => showTip(html, e));
    node.addEventListener("pointermove", e => showTip(html, e));
    node.addEventListener("pointerleave", hideTip);
    node.addEventListener("focus", () => {
      const r = node.getBoundingClientRect();
      showTip(html, {clientX: r.left + r.width / 2, clientY: r.top});
    });
    node.addEventListener("blur", hideTip);
    return node;
  }

  /* ONE TAB STOP PER CHART, THEN ARROW KEYS (roving tabindex).
     Every mark used to be its own Tab stop: 198 on peers, 113 on wages, 266 on reach, so a
     keyboard reader had to walk every dot to reach the table that holds the same numbers
     (review ER-02, 4 October 2026). Now each chart takes one stop, on the mark last
     visited, and the arrow keys walk its marks in drawing order; Home and End jump to the
     ends; Escape hides the tooltip and leaves focus where it was (ER-20). A "Skip the
     chart" control sits before each chart in the Tab order and lands on what follows it,
     usually the chart's own table.

     A mark is any element enlisted here: hoverable() enlists its own, and a page whose
     marks are buttons it drew itself calls rove(group, selector) after each draw. The
     group is the nearest [data-pv-group], else the .chart box, else the outermost svg,
     which is also what tools/access.mjs counts. The active mark is remembered by its
     aria-label on the group, which survives a redraw (the group outlives its marks), and a
     mark that takes focus any other way (a click, or the font-load refocus every page's
     onFonts helper performs by aria-label) becomes the group's stop. tools/fontfocus.mjs
     holds that path. */
  const pendingMarks = new Set();
  let roveQueued = false;
  function outerSvg(n) {
    let s = n.ownerSVGElement || (n.tagName === "svg" ? n : null);
    while (s && s.ownerSVGElement) s = s.ownerSVGElement;
    return s;
  }
  const groupOf = n => n.closest("[data-pv-group]") || n.closest(".chart") || outerSvg(n);
  const marksOf = g => [...g.querySelectorAll("[data-pv-mark]")].filter(m => groupOf(m) === g);
  const shown = m => m.getClientRects().length > 0 && getComputedStyle(m).visibility !== "hidden";
  function flush() {
    roveQueued = false;
    const groups = new Set();
    pendingMarks.forEach(m => { const g = m.isConnected && groupOf(m); if (g) groups.add(g); });
    pendingMarks.clear();
    groups.forEach(settle);
  }
  function schedule(nodes) {
    nodes.forEach(n => pendingMarks.add(n));
    if (!roveQueued) { roveQueued = true; queueMicrotask(flush); }
  }
  function enlist(node) {
    node.setAttribute("data-pv-mark", "");
    node.setAttribute("tabindex", "-1");
    schedule([node]);
  }
  function rove(group, selector) {
    const g = typeof group === "string" ? document.querySelector(group) : group;
    if (!g) return;
    g.setAttribute("data-pv-group", "");
    g.querySelectorAll(selector).forEach(enlist);
  }
  /* Exactly one mark per group is reachable by Tab: the remembered one if it is still
     drawn and showing, else the first showing mark. Re-run on resize, because a layout
     switch at 760px can hide the mark that held the stop. */
  function settle(g) {
    const marks = marksOf(g);
    if (!marks.length) return;
    const vis = marks.filter(shown);
    const want = g.getAttribute("data-pv-active");
    const stop = vis.find(m => m.getAttribute("aria-label") === want) || vis[0] || marks[0];
    marks.forEach(m => m.setAttribute("tabindex", m === stop ? "0" : "-1"));
    skipFor(g).hidden = !vis.length;     // a chart hidden at this width offers no bypass
    /* ONE ANNOUNCEMENT PER POINT (fresh-access review, 1 November 2026). The chart's svg
       exposes its children, so a reader arrowing through heard each point's drawn label and
       then its mark's aria-label, with axis ticks between. Where every mark carries its own
       description, drawn text that something else already says is visual only: an axis tick,
       or a label every word and number of which is in a mark's aria-label, the chart's own
       description or its table view. Anything else is a unique annotation (occupations'
       "Akron 6% under the nation (0.94×)") and stays exposed: hiding every drawn label took
       that out of the accessibility tree entirely (Codex, PR review). A drawn label that is
       itself a mark stays. tools/access.mjs holds both halves with the same rule. */
    if (marks.every(m => m.getAttribute("aria-label"))) {
      const said = saidBy(g, marks);
      g.querySelectorAll("svg text").forEach(t => {
        if (t.closest("[data-pv-mark]")) return;
        if (t.classList.contains("pv-tick") || saidAlready(t.textContent, said)) t.setAttribute("aria-hidden", "true");
        else t.removeAttribute("aria-hidden");
      });
    }
  }
  /* Words and numbers, as said aloud: "1,410" and "1410" are one token, "10.9%" is "10.9". */
  const sayTokens = s => (String(s).toLowerCase().replace(/(\d),(?=\d)/g, "$1").match(/[a-z]+|\d+(?:\.\d+)?/g) || []);
  /* Everything a chart already says without its drawn text: its marks' aria-labels, its
     own description (<title>, aria-label) and the table view that names it. */
  function saidBy(g, marks) {
    const svgs = [...g.querySelectorAll("svg")].concat(g.matches("svg") ? [g] : []);
    const parts = marks.map(m => m.getAttribute("aria-label"));
    svgs.forEach(v => {
      parts.push(v.getAttribute("aria-label") || "", ...[...v.querySelectorAll(":scope > title, :scope > desc")].map(e => e.textContent));
      if (v.id) document.querySelectorAll(`details.pv-table[data-pv-twin="${CSS.escape(v.id)}"], ` +
        `details.pv-table[data-pv-for="${CSS.escape(v.id)}"]`).forEach(d => parts.push(d.textContent));
    });
    return new Set(sayTokens(parts.join(" ")));
  }
  /* Every token is said already; a word cut short with an ellipsis ("Technol…") counts when
     a said word begins with it. */
  function saidAlready(text, said) {
    const toks = sayTokens(text);
    return toks.length > 0 && toks.every(k => said.has(k) ||
      (/^[a-z]{3,}$/.test(k) && [...said].some(w => w.startsWith(k))));
  }
  addEventListener("resize", () => schedule(document.querySelectorAll("[data-pv-mark]")),
    {passive: true});
  document.addEventListener("focusin", e => {
    const m = e.target.closest && e.target.closest("[data-pv-mark]");
    const g = m && groupOf(m);
    if (!g) return;
    marksOf(g).forEach(x => x.setAttribute("tabindex", x === m ? "0" : "-1"));
    if (m.getAttribute("aria-label")) g.setAttribute("data-pv-active", m.getAttribute("aria-label"));
  });
  document.addEventListener("keydown", e => {
    const m = e.target.closest && e.target.closest("[data-pv-mark]");
    const g = m && groupOf(m);
    if (!g || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape") { hideTip(); return; }
    const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
    if (!step && e.key !== "Home" && e.key !== "End") return;
    const vis = marksOf(g).filter(shown);
    const i = vis.indexOf(m);
    const to = e.key === "Home" ? vis[0] : e.key === "End" ? vis[vis.length - 1]
      : vis[Math.min(vis.length - 1, Math.max(0, i + step))];
    e.preventDefault();
    if (to && to !== m) to.focus();
  });
  /* The bypass. It is a button rather than a fragment link because its target is found
     when it is used: tables are often drawn after their charts, and a redraw can replace
     what came next. That is usually the chart's "Table view" drawer, whose name is read
     out on arrival. Visually hidden until focused, inside the chart box, so it moves no
     layout and breaks no `.fig-sub + .chart` sibling rule. */
  function skipFor(g) {
    const host = g.closest(".chart") || g;
    const prev = host.matches(".chart") ? host.firstElementChild : host.previousElementSibling;
    if (prev && prev.classList.contains("pv-skipchart")) return prev;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pv-skipchart";
    b.textContent = "Skip the chart";
    /* The chart's own table first, wherever it sits: atlas draws its map's directory below the
       next chart, so "whatever follows" was that chart's own skip button (fresh-access review,
       1 November 2026). Failing that, the next stop that is not another chart's bypass. */
    b.addEventListener("click", () => {
      const ids = [...host.querySelectorAll("svg[id]")].map(v => CSS.escape(v.id));
      const own = ids.length && [...document.querySelectorAll(ids.map(i =>
        `details.pv-table[data-pv-twin="${i}"] > summary, details.pv-table[data-pv-for="${i}"] > summary`).join(","))]
        .find(n => n.getClientRects().length);
      if (own) { own.focus(); return; }
      const all = document.querySelectorAll("a[href], button, input, select, textarea, summary, [tabindex]");
      const t = [...all].find(n => !host.contains(n) && n !== b && n.tabIndex >= 0 && !n.disabled &&
        !n.classList.contains("pv-skipchart") &&
        (host.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        n.getClientRects().length);
      if (t) t.focus();
    });
    if (host.matches(".chart")) host.prepend(b); else host.before(b);
    return b;
  }

  /* MEASURED TYPE METRICS, because a leading constant is a guess about a face that a
     stylesheet can change underneath it. The same defect shipped on four pages here: a
     label and its sub-line share an anchor 13 to 16 units apart while the sheet raises
     chart type below 760px to a face that paints an 18.75-unit line box, so every stacked
     pair overlapped at every width in the band. Shortening the strings cannot fix that;
     only measuring can.

     Units are VIEWBOX units, which is what the geometry is drawn in. The probe sits on
     the baseline at x=0 rather than parked off-canvas: getBBox reports in viewBox
     coordinates, so a probe at y=-999 returns an ascent of 1014 and a leading computed
     from it is nonsense. Memoised per class per svg, since a redraw asks repeatedly. */
  let faceCache = new WeakMap();
  /* A face measured while the fallback was painting is wrong once Lato arrives, so the memo
     is dropped on every font load. This listener registers before any page's own, so the
     redraw a page schedules on the same event reads fresh metrics. */
  if (document.fonts) document.fonts.addEventListener("loadingdone", () => { faceCache = new WeakMap(); });
  function face(svg, cls = "pv-lab") {
    let byCls = faceCache.get(svg);
    if (!byCls) faceCache.set(svg, byCls = {});
    /* KEYED BY THE FACE, NOT JUST THE CLASS. The sheet swaps chart type at 760px, so a
       cache keyed on class alone returns the desktop metrics to a phone redraw after a
       live resize — the exact staleness this helper exists to prevent. The probe is
       created first so its computed size can be part of the key. */
    const t = txt(svg, "Hxpg", {x: 0, y: 0, class: cls, opacity: 0});
    const key = cls + "@" + (getComputedStyle(t).fontSize || "");
    if (byCls[key]) { svg.removeChild(t); return byCls[key]; }
    let m;
    try {
      const bb = t.getBBox();
      m = {h: bb.height, ascent: -bb.y, descent: bb.height + bb.y};
    } catch {
      const fs = parseFloat(getComputedStyle(t).fontSize) || 14;
      m = {h: fs * 1.32, ascent: fs * 1.02, descent: fs * 0.3};
    }
    svg.removeChild(t);
    return (byCls[key] = m);
  }

  /* Baseline-to-baseline distance that clears both faces, plus air. Use this wherever a
     line sits under another line; never a typed number. */
  function lead(svg, upper = "pv-lab", lower = "pv-labq", air = 3) {
    return Math.ceil(face(svg, upper).descent + face(svg, lower).ascent + air);
  }

  /* AN AXIS LABEL THAT CANNOT FIT IS PULLED BACK, NOT PAINTED OFF THE PAGE.
     Charts that write their own axis label bypass frame(), so they bypassed the clamp
     added there: churn's ran 6px past a 390px viewport with overflow:visible. Same rule,
     callable. Measures the rendered string, because character count does not know the
     face. */
  function axlab(svg, s, a = {}) {
    const t = txt(svg, s, Object.assign({class: "pv-axlab"}, a));
    const vbW = svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width;
    if (vbW) {
      const len = t.getComputedTextLength();
      const x = +(a.x || 0);
      if (x + len > vbW - 2) t.setAttribute("x", Math.max(2, vbW - 2 - len));
    }
    return t;
  }

  /* frame: solid hairline grid, recessive axes, no dashes */
  function frame(svg, {x, y, w, h, xs, ys, xt, yt, xfmt, yfmt, xlab, ylab, band}) {
    const g = el("g", {}, svg);
    if (band) el("rect", {x: xs(band[0]), y, width: xs(band[1]) - xs(band[0]),
      height: h, fill: "rgba(12,100,115,.06)"}, g);
    (yt || []).forEach(v => {
      el("line", {x1: x, y1: ys(v), x2: x + w, y2: ys(v),
        stroke: "var(--pv-grid)", "stroke-width": 1}, g);
      txt(g, mneg(yfmt ? yfmt(v) : v), {x: x - 10, y: ys(v) + 4, "text-anchor": "end",
        class: "pv-tick"});
    });
    /* THE TICK ROW'S DROP IS MEASURED, NOT TYPED. It was 20 units below the plot floor
       while the bottom y-tick's baseline sits 4 below it, leaving 16 between two
       baselines whose face paints a 16.84-unit box on the DESKTOP and 18.2 on a phone.
       So the y-axis's lowest label and the x-axis's first one touched in the corner at
       every width, on every chart that draws both. It surfaced as "0" against "2015" on
       four pages; two of them worked around it locally by passing xt: [] and placing the
       row themselves, which is the tell that the core was wrong. Below the collision
       gate's 3px floor on desktop, which is why it survived so long.

       Only the drop moves; the caller's bottom margin is unchanged, so a chart that was
       already tight stays tight and the sweep says whether that is true. */
    if ((xt || []).length) {
      const drop = Math.max(20, 4 + lead(svg, "pv-tick", "pv-tick", 3));
      (xt || []).forEach(v => {
        txt(g, mneg(xfmt ? xfmt(v) : v), {x: xs(v), y: y + h + drop, "text-anchor": "middle",
          class: "pv-tick"});
      });
    }
    /* TAGGED, so a checker does not have to guess which line is the axis. collide.mjs
       picked "the widest short horizontal line" and kept the FIRST at that width; frame()
       draws gridlines before the axis and they span the same plot width, so the check had
       always been measuring against the topmost GRIDLINE. It reported a label plate
       overlapping a gridline as "a bar crosses the axis", which sent one diagnosis down
       the wrong path entirely. */
    el("line", {x1: x, y1: y + h, x2: x + w, y2: y + h, "data-pv-axis": "1",
      stroke: "var(--pv-axis)", "stroke-width": 1}, g);
    /* The x-axis label is centred on the PLOT, which sits right of the box centre whenever
       the left margin exceeds the right — a 42/12 split offsets it by 15 units. That was
       invisible while charts were drawn in more units than they were rendered in and the
       whole thing shrank. Once a chart is drawn at its true size, a label as wide as the
       plot overhangs the viewBox, and with overflow:visible it paints off the page: churn
       pushed 6px past a 390px viewport. Clamp it into the box, measuring the rendered
       string rather than guessing from character count. */
    if (xlab) {
      const t = txt(g, xlab, {x: x + w / 2, y: y + h + 46, "text-anchor": "middle",
        class: "pv-axlab"});
      const vbW = svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width;
      if (vbW) {
        const half = t.getComputedTextLength() / 2;
        if (half * 2 < vbW - 4)
          t.setAttribute("x", Math.min(Math.max(x + w / 2, half + 2), vbW - half - 2));
      }
    }
    /* The y-axis label sits ABOVE the plot, anchored at the left margin, so a long one
       runs off the right of a narrow chart: churn's "Share starting or ending" started at
       x=42 and ran 334 units wide inside a 350-unit box, 6px past a 390px viewport. Pull
       it back to the left edge rather than let it paint outside, and measure the rendered
       string to decide, since character count does not know the face. */
    if (ylab) {
      const t = txt(g, ylab, {x, y: y - 16, "text-anchor": "start", class: "pv-axlab"});
      const vbW = svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width;
      if (vbW) {
        const len = t.getComputedTextLength();
        if (x + len > vbW - 2) t.setAttribute("x", Math.max(2, vbW - 2 - len));
      }
    }
    return g;
  }

  /* build the table-view twin from rows [{cells:[], head:bool}]
     opts.twin names the svg this table stands in for and opts.ids gives each row the id its
     mark carries as data-pv-id; tools/access.mjs then holds the table to every plotted mark.
     The peers metro table held the top 25 of the 155 dots it sat under (review ER-07). */
  function tableView(id, caption, head, rows, opts = {}) {
    // Keep the explanation in the table caption when a chart needs a longer key.
    const label = opts.label || caption.split(/\.\s/)[0];
    return `<details class="pv-table" data-pv-for="${id}"${opts.twin ? ` data-pv-twin="${opts.twin}"` : ""}><summary>Table view: ${label}</summary>
      <div class="pv-tablewrap"><table>
        <caption>${caption}</caption>
        <thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead>
        <tbody>${rows.map((r, j) => `<tr${opts.ids ? ` data-pv-id="${opts.ids[j]}"` : ""}>${r.map((c, i) =>
          i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`).join("")}</tr>`).join("")}
        </tbody></table></div></details>`;
  }

  /* A LONG TABLE OPENS SHORT (UI review, 11 December 2026): opening a 155-row table added
     ten thousand pixels between the chart and the rest of the story. When a table of more
     than a dozen rows is first opened, it shows its first ten rows and a button shows every
     row, then hides them again. Whole rows are hidden by their place in the body, so a sort
     shows the new first ten and no hidden link takes a Tab stop (PR review, 12 December
     2026). A filter shows every match and hides the button; clearing it restores the
     reader's choice. Every row stays in the page. */
  const SHORT = 10;
  function shortTable(wrap) {
    const table = wrap.querySelector("table"), body = table && table.tBodies[0];
    if (!body || body.rows.length <= SHORT + 2 || wrap.dataset.pvShort) return null;
    wrap.dataset.pvShort = "1";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pv-more-rows";
    const set = short => {
      wrap.classList.toggle("pv-short", short);
      btn.textContent = short ? "Show every row" : "Show fewer rows";
      btn.setAttribute("aria-expanded", String(!short));
    };
    btn.addEventListener("click", () => {
      const short = !wrap.classList.contains("pv-short");
      set(short);
      if (short) wrap.scrollIntoView({block: "nearest"});
    });
    wrap.after(btn);
    set(true);
    return btn;
  }
  document.addEventListener("toggle", e => {
    if (e.target.open) e.target.querySelectorAll?.(".pv-tablewrap").forEach(shortTable);
  }, true);

  /* ---------------------------------------------------------------- ceremony

     Three helpers for the parts every page repeats verbatim. They exist because the
     repetition was measured — 40 identical chart preambles, 14 identical stat rows,
     6 identical footprint banners — not because abstraction is a virtue. Nothing that
     differs between pages is hidden in here: chart bodies stay explicit and local,
     because that is where the editorial thinking lives and it should be readable in
     the file it belongs to. */

  const N = n => Math.round(n).toLocaleString("en-US");

  /* The hero stat row. rows = [[cls, value, key, detail], ...]; the first is usually
     "key", which paints its rule in the accent. */
  /* A row's optional fifth field is the W4 furniture under that figure (see "reader
     furniture" below): {scope: "<claim id>"} prints the claim's scope chip, {differs: true}
     the link to the hub's job-count table. */
  function figures(rows, id = "figs") {
    const host = document.getElementById(id);
    if (!host) return null;
    host.innerHTML = rows.map(([c, n, k, d, o = {}]) =>
      `<div class="figv ${c || ""}"><div class="n">${n}</div><div class="k">${k}</div>
       <div class="d">${d || ""}</div>${o.scope ? `<p class="pv-scope" data-claim="${o.scope}"></p>` : ""}${
       o.differs ? differsLink() : ""}</div>`).join("");
    /* HEARD AS A SENTENCE, THEN THE SCOPE (fresh-access review, 1 November 2026). Read aloud,
       a tile ran into its own badge and the grey scope line: "10.9% of the industry's jobs
       United States are molding-machine setters … NAICS 326". A badge opening the detail
       (occupations' "United States") is read once, in brackets after the label, and the
       tile ends on a full stop the eye does not need, so the scope line is its own item. */
    host.querySelectorAll(".figv").forEach(f => {
      const k = f.querySelector(".k"), d = f.querySelector(".d"), badge = d && d.querySelector(":scope > .scope");
      if (k && badge && !badge.hasAttribute("aria-hidden")) {
        badge.setAttribute("aria-hidden", "true");
        k.insertAdjacentHTML("beforeend", `<span class="pv-sr"> (${badge.textContent.trim()})</span>`);
      }
      const last = d && d.textContent.trim() ? d : k;
      if (last && !/[.!?:]$/.test(last.textContent.trim())) last.insertAdjacentHTML("beforeend", '<span class="pv-sr">.</span>');
    });
    if (host.querySelector(".pv-scope"))
      claimsNow().then(spec => fillScopes(spec, host),
        e => console.error(`PV.figures: claims.json unavailable for the scope chip: ${e.message}`));
    return host;
  }

  /* Chart scaffold. Replaces the five lines every chart opens with, and returns the
     geometry the body needs. Margins are merged over a sane default so a caller only
     states the ones it actually cares about — usually a right gutter wide enough for
     its own direct labels. */
  function chart(id, opts = {}) {
    const svg = document.getElementById(id);
    if (!svg) throw new Error(`chart("${id}"): no such element`);
    const m = Object.assign({t: 44, r: 60, b: 60, l: 78}, opts.m);
    const W = opts.W || 1100;
    /* ROW CHARTS DECLARE THEIR ROWS, NOT THEIR HEIGHT.
       Ten charts hand-computed `H = pad + rows * rowHeight`, and seven picked a pad
       smaller than their own top+bottom margins — so the last rows were drawn into the
       axis and painted over the tick labels. Passing {rows, rowH} makes that arithmetic
       the core's job and the mistake unrepresentable. A caller may still pass H directly
       for a chart that is not a stack of rows. */
    const H = opts.rows != null
      ? m.t + opts.rows * (opts.rowH || 32) + m.b
      : (opts.H || 400);
    if (opts.rows != null && opts.H != null)
      throw new Error(`chart("${id}"): pass rows+rowH OR H, never both`);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    /* A CHART IS AS WIDE AS ITS DATA NEEDS. One figure width for a 51-row dot plot AND an
       11-point line was the tell that these pages were assembled from a template rather
       than composed: the line chart stretched 0.12 of premium across 980px and read as a
       wobble. `narrow:true` puts the containing .chart at --figure-narrow (640px), which is
       where an editorial desk sets a short time series. The svg still fills whatever box
       it is given via viewBox, so the caller changes nothing else. */
    if (opts.narrow) svg.closest(".chart")?.classList.add("narrow");
    /* Keep the first N ELEMENT children, not the first N childNodes. Written as a
       childNodes count, this silently ate the <title> on every chart whose markup was
       indented (`<svg ...>\n  <title>`): childNodes[0] is then the whitespace text node,
       so the kept slot held whitespace and the title was removed on first draw. Every
       such chart shipped role="img" aria-labelledby pointing at an element that no
       longer existed — a screen reader got no alternative at all, while the source
       markup looked correct and every gate passed. Found 2026-08-28. */
    const keep = opts.keep ?? 1;
    let kept = 0;
    for (const node of [...svg.childNodes]) {
      if (node.nodeType === 1 && kept < keep) { kept++; continue; }
      svg.removeChild(node);
    }

  return {svg, W, H, m, w: W - m.l - m.r, h: H - m.t - m.b};
  }

  /* Complete the final row of a card grid.
     The grids here draw their 1px rules by showing a line-colored container through
     the gaps. That is fine until the last row is short, at which point the leftover
     cells render as a large gray slab and the layout reads as broken. Inert fillers
     finish the row. Recomputed on resize because the column count is fluid, and hidden
     from assistive tech because they carry nothing. */
  function padGrid(gridSel, cardClass = "card") {
    const run = () => document.querySelectorAll(gridSel).forEach(g => {
      g.querySelectorAll(".pv-filler").forEach(f => f.remove());
      const cols = getComputedStyle(g).gridTemplateColumns.split(" ").filter(Boolean).length;
      const n = g.querySelectorAll(`.${cardClass}`).length;
      const short = cols > 1 ? (cols - (n % cols)) % cols : 0;
      for (let i = 0; i < short; i++) {
        const d = document.createElement("div");
        d.className = `${cardClass} pv-filler`;
        d.setAttribute("aria-hidden", "true");
        g.appendChild(d);
      }
    });
    run();
    addEventListener("resize", run, {passive: true});
  }

  /* Which county set this page was built from, stated on the page rather than left to
     the reader. PIC-12 and NEO-14 share ten counties and never reconcile. */
  function footprintBanner(FP, extra) {
    const b = document.createElement("div");
    b.className = "pv-footprint";
    // .wrap or it renders full-bleed at x=0, flush against the window edge, while every
    // other element on the page sits inside the centered column
    b.innerHTML = `<div class="wrap"><b>${FP.label}</b>: ${FP.words} counties.
      ${FP.note || ""}
      ${extra ? `<span class="d">${extra}</span>` : ""}
      ${FP.differs ? `<span class="d">${FP.differs}</span>` : ""}</div>`;
    // After the opening, not above the headline: a page starts with its question (DESIGN.md).
    const at = document.querySelector(".hero") || document.querySelector(".mast");
    if (at) at.after(b);
    return b;
  }


  /* Draw now, again when the svg's width changes, and once the web fonts are in. The redraw
     waits for the next frame and only follows a width change: a draw sets the svg's height, so
     drawing inside the observer's callback resizes the element it watches, which browsers
     report as a "ResizeObserver loop" error and the width sweeps fail on. */
  function onWidth(svg, draw) {
    let drawn;
    const run = () => { drawn = svg.clientWidth; draw(); };
    run();
    new ResizeObserver(() => requestAnimationFrame(() => { if (svg.clientWidth !== drawn) run(); })).observe(svg);
    document.fonts.ready.then(run);
  }

  /* ------------------------------------------------------------------- mark

     The official PIC molecule mark, white variant, inlined verbatim from
     PIC-brand-assets/logos/polymer-industry-cluster/svg/PIC Logo 2025_Mark-White.svg.
     Geometry is untouched — never re-trace or re-typeset a real mark, and never
     recolour one; the white variant is used because these mastheads are dark, which
     is what that variant exists for.

     The isolated mark is the right lockup here because the masthead already sets
     "Polymer Industry Cluster" in type beside it; the full wordmark would say it twice.

     NOTE: it sits next to a PROTOTYPE flag on purpose. A registered mark on a draft
     implies clearance, so the flag has to stay louder than the logo. */
  const MARK = `<svg class="pv-mark" viewBox="-30 -30 289.182 294.048" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"> <g id="pic-mark"> <path id="path2" d="m 1557.61,1759.91 -467.12,216.88 203.23,498.07 40.16,-16.38 -187.6,-459.77 429.59,-199.44 -18.26,-39.36" style="fill:#ffffff;fill-opacity:1;fill-rule:nonzero;stroke:none" transform="matrix(0.13333333,0,0,-0.13333333,0,349.17333)" /> <path id="path3" d="m 1313.8,2618.78 c -83.89,0 -152.13,-68.24 -152.13,-152.11 0,-83.89 68.24,-152.13 152.13,-152.13 83.87,0 152.12,68.24 152.12,152.13 0,83.87 -68.25,152.11 -152.12,152.11" style="fill:#ffffff;fill-opacity:1;fill-rule:nonzero;stroke:none" transform="matrix(0.13333333,0,0,-0.13333333,0,349.17333)" /> <path id="path4" d="m 256.441,1089.67 -35.511,24.91 389.636,555.58 495.664,335.55 24.31,-35.92 -489.044,-331.08 -385.055,-549.04" style="fill:#ffffff;fill-opacity:1;fill-rule:nonzero;stroke:none" transform="matrix(0.13333333,0,0,-0.13333333,0,349.17333)" /> <path id="path5" d="m 611.324,1638.49 -409.047,377.31 29.418,31.89 409.043,-377.31 -29.414,-31.89" style="fill:#ffffff;fill-opacity:1;fill-rule:nonzero;stroke:none" transform="matrix(0.13333333,0,0,-0.13333333,0,349.17333)" /> <path id="path6" d="m 626.031,1842.59 c -103.742,0 -188.148,-84.41 -188.148,-188.16 0,-103.74 84.406,-188.15 188.148,-188.15 103.75,0 188.157,84.41 188.157,188.15 0,103.75 -84.407,188.16 -188.157,188.16" style="fill:#ffffff;fill-opacity:1;fill-rule:nonzero;stroke:none" transform="matrix(0.13333333,0,0,-0.13333333,0,349.17333)" /> <path id="path7" d="m 1118.38,2139.88 c -83.88,0 -152.126,-68.24 -152.126,-152.13 0,-83.87 68.246,-152.11 152.126,-152.11 83.88,0 152.12,68.24 152.12,152.11 0,83.89 -68.24,152.13 -152.12,152.13" style="fill:#ffffff;fill-opacity:1;fill-rule:nonzero;stroke:none" transform="matrix(0.13333333,0,0,-0.13333333,0,349.17333)" /> <path id="path8" d="m 1566.74,1931.72 c -83.89,0 -152.13,-68.24 -152.13,-152.13 0,-83.87 68.24,-152.11 152.13,-152.11 83.88,0 152.12,68.24 152.12,152.11 0,83.89 -68.24,152.13 -152.12,152.13" style="fill:#ffffff;fill-opacity:1;fill-rule:nonzero;stroke:none" transform="matrix(0.13333333,0,0,-0.13333333,0,349.17333)" /> <path id="path9" d="m 216.984,2183.88 c -83.875,0 -152.1207,-68.25 -152.1207,-152.13 0,-83.89 68.2457,-152.13 152.1207,-152.13 83.887,0 152.129,68.24 152.129,152.13 0,83.88 -68.242,152.13 -152.129,152.13" style="fill:#ffffff;fill-opacity:1;fill-rule:nonzero;stroke:none" transform="matrix(0.13333333,0,0,-0.13333333,0,349.17333)" /> <path id="path10" d="M 238.684,1340.83 C 107.074,1340.83 0,1233.74 0,1102.13 0,970.512 107.074,863.441 238.684,863.441 c 131.613,0 238.695,107.071 238.695,238.689 0,131.61 -107.082,238.7 -238.695,238.7" style="fill:#ffffff;fill-opacity:1;fill-rule:nonzero;stroke:none" transform="matrix(0.13333333,0,0,-0.13333333,0,349.17333)" /> </g> </svg>`;

  /* The tab mark. The masthead MARK is white-filled for a dark strip, so used bare as a
     favicon it disappears on a light tab. This wraps the same paths on the masthead's own
     ground (--deeper) so the tab reads as the page's own header at 16px, and it is injected
     here rather than written into fifteen <head>s so a new page inherits it by existing.
     Data URI, so it survives bundling into a single self-contained file. */
  function favicon() {
    if (document.querySelector('link[rel="icon"]')) return;
    const paths = MARK.slice(MARK.indexOf("<g"), MARK.lastIndexOf("</svg>"));
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -60 349 354">' +
      '<rect x="-60" y="-60" width="349" height="354" rx="52" fill="#052E36"/>' +
      paths + "</svg>";
    const link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/svg+xml";
    link.href = "data:image/svg+xml," + encodeURIComponent(svg);
    document.head.appendChild(link);
  }

  /* The mark and the name are one link home (UI review, 11 December 2026): a mark beside
     the link did nothing when clicked. The SVG is aria-hidden, so the link keeps the
     site's name as its own. */
  function mark() {
    const host = document.querySelector(".mast .wrap");
    if (!host || host.querySelector(".pv-mark")) return null;
    const span = document.createElement("span");
    span.className = "pv-markwrap";
    span.innerHTML = MARK;
    const home = host.querySelector(".mast-home");
    if (home) home.prepend(span); else host.prepend(span);
    return span;
  }

  /* THE WAY AROUND. Inside a story the wordmark went home but nothing said where the other
     stories were (review, 4 October 2026), and nothing above the fold said a scorecard
     existed (UI review, 11 December 2026). Every masthead carries "All stories" and "Key
     figures", built from the wordmark's link so they resolve wherever the page is served
     from, the 404 page included. The hub, which holds the list, gets no "All stories";
     Key figures gets no link to itself. */
  function allStories() {
    const home = document.querySelector(".mast .mast-home");
    if (!home || home.parentNode.querySelector(".mast-nav")) return null;
    const nav = document.createElement("nav");
    nav.className = "mast-nav";
    nav.setAttribute("aria-label", "Site");
    const links = [];
    if (!document.getElementById("alltitle")) links.push(["mast-all", new URL("#alltitle", home.href), "All stories"]);
    const kf = new URL("../key-figures/", home.href);
    if (kf.pathname !== location.pathname) links.push(["mast-kf", kf, "Key figures"]);
    for (const [cls, url, text] of links) {
      const a = document.createElement("a");
      a.className = cls;
      a.href = url.href;
      a.textContent = text;
      nav.append(a);
    }
    if (!links.length) return null;
    const sub = home.nextElementSibling;
    (sub && sub.tagName === "SPAN" ? sub : home).after(nav);
    return nav;
  }

  /* Load a data file. Served from the folder it fetches; bundled into dist/ it reads
     the inlined <script type="application/json" data-pv-file> tag instead. One call
     site, both modes — the artifact and the source tree never diverge. */
  /* Where a file lives when the page is served as a folder rather than as a bundle.
     The bundler inlines everything as <script data-pv-file> tags, so for months the
     fetch path below only ever ran in local development — and it fetched EVERY file from
     data/, which is right for the artifact's own JSON and wrong for the two shared files.
     Deployed as raw folders (GitHub Pages), that meant SOURCES.json and claims.json both
     404ed and no page rendered its methodology block. Found 2026-08-17 by serving the
     staged public tree and looking. */
  const WHERE = {
    "SOURCES.json": "../_data/SOURCES.json",   // one registry for the whole site
    "claims.json": "claims.json",              // sits beside index.html, not in data/
    "cite.json": "../_data/cite.json",         // every page's title, URL and revision date
    "corrections_by_page.json": "../_data/corrections_by_page.json",  // PV.correctionsSummary()
    "glossary.json": "../_data/glossary.json",     // PV.wordsOnPage(), shared definitions
    "jobcounts.json": "../_data/jobcounts.json",   // PV.jobCounts(), the hub's job-count totals
  };
  async function data(file) {
    const tag = document.querySelector(`script[data-pv-file="${file}"]`);
    if (tag) return JSON.parse(tag.textContent);
    const url = WHERE[file] || `data/${file}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${file}: ${res.status} at ${url} — serve the folder over HTTP`);
    return res.json();
  }

  /* Footprint label. PIC-12 and NEO-14 share only 10 counties and never reconcile, so
     no page may hard-code "fourteen" — it reads what its own data was built from. */
  function footprint(meta) {
    const f = meta && meta.footprint;
    if (!f) return {label: "an unstated footprint", n: null, words: "these counties",
                    note: ""};
    const words = {12: "twelve", 14: "fourteen", 18: "eighteen"}[f.n] || String(f.n);
    return {label: f.label, n: f.n, words, note: f.note || "", differs: f.differs || "",
            counties: f.counties || []};
  }

  /* ------------------------------------------------------- footprint pending
     PIC-18 (owner ruling 2026-11-03, DECISIONS.md) replaces PIC-12 for federal-data pages.
     Pages are re-derived one at a time; until a page is, it says so in its methodology box, in words,
     rather than leaving the reader to notice.

     ONE LIST, TWO READERS. PIC18_PENDING names every page that still carries a PIC-12
     figure and what that figure is, as the start of the notice's sentence (verb included). The methodology-box notice reads it, and so does the hub, which
     marks each pending card and prints how many have switched. A page whose own data says
     meta.footprint.key === "pic12" gets the notice even if it is missing here, so a page
     cannot be dropped from the list while its data is still PIC-12. When a page is
     re-derived: rebuild its data on PIC-18, log the correction, move its line from
     PIC18_PENDING to PIC18_SWITCHED with the date. */
  const PIC18_PENDING = {
    "patents": "the four cities are anchors, not",
  };
  const PIC18_SWITCHED = {"location-quotient": "2026-12-24", "wages": "2026-12-24", "occupations": "2026-12-24", "laborshed": "2026-12-24", "peers": "2026-12-24", "federal-money": "2026-12-24", "churn": "2026-12-24", "cluster-health": "2026-12-24", "scorecard": "2026-12-24", "accountability": "2026-12-24"};   // slug: "YYYY-MM-DD" the page's data was rebuilt on PIC-18
  /* WHERE IT RENDERS. In the methodology box, under "Data sources", not in the masthead. A
     masthead line was tried first (2026-11-03) and failed three house gates: `disclosure`
     reserves the masthead banner for PROTOTYPE and INTERNAL pages, `coldopen` found six
     pages with no headroom above their first chart, and `measure` put it off the rail. The
     hub lists every pending page above its county picker, so a reader choosing a page sees
     the status before opening it; the page itself states it where its sources are named. */
  function footprintPending(fp, page) {
    const what = PIC18_PENDING[page] || (fp && fp.key === "pic12" ? "the figures on this page use" : null);
    if (!what) return "";
    return `<p class="pv-method-note pv-pending"><b>Footprint update in progress:</b> ${what}
      PIC-12, the earlier twelve-county footprint. On 2026-11-03 PIC adopted PIC-18, the
      NEO-SMART eighteen-county region; this page will be re-derived on it and the change
      logged as a correction.</p>`;
  }

  /* ------------------------------------------------------------ status banner

     ONE STATUS VOCABULARY, DECLARED IN DATA (DECISIONS.md, 2026-10-04). Every page's
     masthead meta carries `status`: PUBLISHED, PROTOTYPE or INTERNAL. The hub card, the
     masthead flag and this banner say the same word, and tools/disclosure.mjs fails a page
     where they disagree or where a banner is missing. A PUBLISHED page shows nothing. The
     other two say what the status means at the top and again in the footer, because a
     reader who arrives from a search lands mid-page and leaves from the bottom. A missing
     or unknown status is a console error, which tools/verify.mjs fails. */
  const STATUS = {
    PROTOTYPE: ["Prototype:", "a public draft. Figures may change; check with PIC before citing."],
    INTERNAL: ["Internal working view:", "deliberately unlisted and not for citation."],
  };
  function statusBanner(status, page) {
    if (status !== "PUBLISHED" && !STATUS[status]) {
      console.error(`PV.methodology: page "${page || "index"}" declares no known meta.status ` +
        `(${status}); use PUBLISHED, PROTOTYPE or INTERNAL.`);
      return;
    }
    document.body.dataset.status = status;
    if (status === "PUBLISHED" || document.querySelector(".pv-status")) return;
    const banner = where => {
      const p = document.createElement("p");
      p.className = `pv-status pv-status-${where}`;
      p.dataset.status = status;
      p.innerHTML = `<b>${STATUS[status][0]}</b> ${STATUS[status][1]}`;
      return p;
    };
    document.querySelector("header.mast .wrap")?.appendChild(banner("head"));
    const corrections = document.getElementById("footcorr");
    if (corrections) corrections.after(banner("foot"));
    else document.querySelector("footer .wrap")?.prepend(banner("foot"));
  }

  /* ------------------------------------------------------------ made-and-checked box

     HOW THIS WAS MADE AND CHECKED, AND HOW TO CITE IT (DECISIONS.md, 5 October 2026). A
     reader quoting a page in a board packet needs a title, a version and a URL, and needs
     to know in one breath who wrote it and what the checks can establish. So a toggle at
     the end of the byline opens about sixty words under it: the authorship, one sentence
     on the checks with the link to sources/#sec-checks, and a "Cite as" line. Collapsed,
     it costs the byline one phrase rather than the cold open a line. It is not the
     methodology box and must not grow into it: the 2026-09-01 rule above still holds.

     Every date in it is the page's REVISION date, which _data/build/stamp_cite.py writes
     from git into _data/cite.json at build time (tools/bundle.mjs, and CI before the Pages
     upload), and the byline's "Revised" is the same date. tools/disclosure.mjs fails
     a page whose box is missing, whose dates or cite URL differ from that file, or whose
     model credits or their roles differ from its byline's. A page with
     manual claims says how many rest on a person reading a document, because "every
     numbered sentence is re-run" would not be true of it. */
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
                  "September", "October", "November", "December"];
  /* "2026-09-11" or "11 September 2026" -> "11 September 2026" */
  function longDate(v) {
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v));
    return iso ? `${+iso[3]} ${MONTHS[+iso[2] - 1]} ${iso[1]}` : String(v);
  }
  /* "2026-10-05" -> "5 Oct 2026": the byline's short form, which keeps the byline row from
     wrapping a line on Linux (CI, PR #46); the cite line keeps the long form */
  const shortDate = iso => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1].slice(0, 3)} ${iso.slice(0, 4)}`;
  function manualReviewNote(n) {
    return n ? ` The automated check skips ${n === 1 ? "one claim" : n + " claims"} marked for manual review.` : "";
  }
  async function madeAndChecked(page, nManual, spec) {
    const by = document.querySelector(".byline");
    if (!by || document.querySelector(".pv-made")) return;
    let rec = null;
    try { rec = (await data("cite.json")).pages[page]; } catch (e) { rec = null; }
    if (!rec) {
      console.error(`PV.methodology: page "${page}" has no record in _data/cite.json; run _data/build/stamp_cite.py.`);
      return;
    }
    const when = longDate(rec.revised), year = rec.revised.slice(0, 4);
    /* The model credits are the byline's own clauses, copied verbatim and read before
       anything is appended to it, so each model keeps the role the byline gives it: a
       byline that credits Codex only for updating the federal context must not become a
       box that credits Codex with the analysis (PR #46 review). tools/disclosure.mjs
       compares the role-and-model pairs. */
    const MODEL = /\b[A-Z][A-Za-z]+ \((?:Anthropic|OpenAI|Google|xAI|MiniMax|Meta|Mistral)\)/;
    const credit = by.textContent.replace(/\s+/g, " ").split("\u00b7").map(c => c.trim())
      .filter(c => MODEL.test(c)).join("; ");
    const checks = page === "sources" ? "#sec-checks" : "../sources/#sec-checks";
    const id = "pv-made-" + page;
    /* The date and the control start their own line, so the credit wraps between roles and
       never strands the control after a dot (UI review, 11 December 2026). */
    by.insertAdjacentHTML("beforeend", ` <span class="pv-credit-when"><span class="pv-revised">Revised
      <time datetime="${rec.revised}">${shortDate(rec.revised)}</time></span> &middot; <button type="button"
      class="pv-made-toggle" aria-expanded="false" aria-controls="${id}">Checks and citation</button></span>`);
    const box = document.createElement("div");
    box.className = "pv-made";
    box.id = id;
    box.hidden = true;
    const isInternal = document.body.dataset.status === "INTERNAL";
    box.innerHTML = `<p><b>How this was made and checked.</b> Written and edited by John
      Swanson, who is responsible for it. <span class="pv-made-credit">${credit}</span>.
      The site tests registered assertions against its data files.${manualReviewNote(nManual)}
      This is a consistency check, not a check against the world (<a href="${checks}">what the checks catch and miss</a>).</p>${
      /* QUOTE THIS (W4): one board-safe sentence, scope built in, bound to the claims it
         names by verify_consistency.py [quote]; above the cite line, so the box reads
         "what to say, then how to cite it". */
      spec && spec.quote && spec.quote.text ? `
      <p class="pv-quote"><b>Quote this:</b> \u201c<span class="pv-quote-text">${spec.quote.text}</span>\u201d</p>` : ""}${
      isInternal
        ? `<p class="pv-nocite">Internal working view for the Polymer Industry Cluster (PIC); deliberately unlisted and not for citation.</p>`
        : `<p class="pv-cite"><b>Cite as:</b> Swanson, J., Polymer Industry Cluster (${year}). <cite>${rec.title}</cite>${/[?!.]$/.test(rec.title) ? "" : "."}
      ${page === "index" ? "Polymer Industry Cluster (PIC). Version"
        : "Polymer Industry Cluster (PIC) Evidence Room, version"}
      <time datetime="${rec.revised}">${when}</time>. <a class="pv-cite-url"
      href="${rec.url}">${rec.url}</a>. Creative Commons Attribution 4.0 (CC BY 4.0).</p>`}`;
    if (by.dataset.dateline) box.insertAdjacentHTML("afterbegin", `<p class="dateline">${by.dataset.dateline}</p>`);
    by.after(box);
    const t = by.querySelector(".pv-made-toggle");
    t.addEventListener("click", () => {
      const open = t.getAttribute("aria-expanded") !== "true";
      t.setAttribute("aria-expanded", String(open));
      box.hidden = !open;
    });
  }

  /* ------------------------------------------------------- corrections summary

     A LINE IN THE HOW-WE-CHECKED BOX SAYING WHETHER THIS PAGE HAS BEEN CORRECTED
     (DECISIONS.md, 2026-10-04, D3; moved there from the byline by John, 2026-10-06). Dated correction notes used to open four pages, above the headline
     they qualified; they now sit below it, beside what they correct, and this line says at
     the top how many corrections the page has had and whether the headline
     moved. It is generated from _data/corrections_by_page.json, which
     _data/build/derive_corrections.py writes from CORRECTIONS.md, so it cannot disagree
     with the log it links to. It counts entries and says whether the headline changed; an
     automatic wording/figure split was dropped as wrong both ways (John, 2026-10-05). Corrections made before a page was first published are in
     the log but not in this count. A page with none prints nothing. */
  /* The fuller sentence, also printed by the log's own page view. */
  /* headlines: the dates the page's H1 text changed after first publication, read from git
     by the derive script, not from the entries (a hand list missed three pages). Most of
     those changes are rewrites, not corrections, so the line says when the wording last
     changed and cites the repository, not the log: "Headline changed on 28 August" beside
     "N corrections" sent readers to log entries that do not exist (fresh-eyes read,
     1 November 2026). Returns HTML. */
  function correctionsSentence(list, headlines, page) {
    const pub = list.filter(e => !e.before_publication);
    const moved = [...new Set(headlines || [])].sort();
    const hist = `https://github.com/polymerindustrycluster/evidence-room/commits/main/${page}/index.html`;
    return `${pub.length} correction${pub.length === 1 ? "" : "s"} since publication. ` +
      (moved.length ? `Headline wording last changed ${longDate(moved.at(-1))} ` +
        `(<a href="${hist}">repository history</a>).` : "Headline unchanged.");
  }
  /* A FOOTER WITH NO CORRECTION OF ITS OWN STILL SHOWS THE LOG'S (Astra review of Freight,
     11 December 2026): a page counted three corrections in its byline box and showed none in
     its footer. When #footcorr holds no correction paragraph, the page's log entries go there,
     newest first, each with its date and first sentence, saying when the note is shared with
     other pages; foldEarlierCorrections() then folds all but the newest. */
  /* The note's first sentence is quoted from CORRECTIONS.md as written (data-verbatim):
     an old entry predates rules the style gate holds page prose to. */
  /* The newest date a footer's own notes carry, as YYYY-MM-DD, or "" when none can be read.
     Only each note's heading counts: "Correction, 5 October 2026", "September 28, 2026", a
     <time> in its bold lead, or an entry's .when. A date later in a note's text, such as a
     commitment due 30 September 2029 on Accountability, is not when the note was written
     (Astra refute of PR #101, round 2). */
  function newestFooterDate(sec) {
    const M = "January|February|March|April|May|June|July|August|September|October|November|December";
    const iso = (y, m, d) => `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const fold = sec.querySelector(":scope > details.pv-earlier");
    const notes = [...sec.children, ...(fold ? fold.children : [])].filter(e => e.matches("p, .entry"));
    const dates = [];
    for (const n of notes) {
      const t = n.querySelector(":scope > b:first-child time[datetime], :scope > time[datetime]");
      if (t) { dates.push(t.getAttribute("datetime").slice(0, 10)); continue; }
      const head = (n.querySelector(".when") || n).textContent.replace(/\s+/g, " ").trim().slice(0, 48);
      const m = head.match(new RegExp(`\\b(\\d{1,2}) (${M}) (\\d{4})`)) || head.match(new RegExp(`\\b(${M}) (\\d{1,2}), (\\d{4})`));
      if (m) dates.push(/^\d/.test(m[1]) ? iso(m[3], m[2], m[1]) : iso(m[3], m[1], m[2]));
    }
    return dates.sort().pop() || "";
  }
  /* The footer's corrections from the log: every note on a footer with none, and on a footer
     with its own notes, each log note dated after the newest of them and not already quoted
     there (Astra refute of PR #101: 28 of 31 new notes never reached a footer). Newest first,
     after the heading; the newest stays in view and the rest fold under "Earlier corrections". */
  function footerFromLog(list, page) {
    const sec = document.getElementById("footcorr");
    if (!sec || !list.length) return null;
    const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const own = sec.querySelector("p, .entry") ? newestFooterDate(sec) : "";
    const said = sec.textContent.replace(/\s+/g, " ");
    const add = list.filter(e => e.date > own && !(e.first && said.includes(e.first.replace(/\s+/g, " ").slice(0, 80))))
      .sort((a, b) => b.date.localeCompare(a.date));
    if (!add.length) return null;
    let h = sec.querySelector(":scope > h2");
    if (!h) { sec.insertAdjacentHTML("afterbegin", "<h2>Corrections</h2>"); h = sec.querySelector(":scope > h2"); }
    /* A note about another page says which one, and is quoted, because its own words say
       "this page" (derive_corrections.py, source_page). */
    const fmt = (e, label) => {
      const shared = e.pages > 1 ? " This note is shared with other pages." : "";
      const about = e.about ? `, about the <a href="../${e.about.page}/">${esc(e.about.label)}</a> page` : "";
      const q = e.about ? ["\u201c", "\u201d"] : ["", ""];
      return `<p data-note="${e.id}"><b>${label}, <time datetime="${e.date}">${longDate(e.date)}</time>${about}:</b> ${q[0]}<span data-verbatim>${esc(e.first || e.title || "")}</span>${q[1]}${shared} ` +
        `<a href="../corrections/?page=${page}">Read it in the corrections log</a>.</p>`;
    };
    const dataAdd = add.filter(e => e.kind !== "note");
    const noteAdd = add.filter(e => e.kind === "note");
    if (dataAdd.length) h.insertAdjacentHTML("afterend", dataAdd.map(e => fmt(e, "Correction")).join(""));
    /* A hand-written fold names the log entry it belongs to (data-note) and sits under that
       entry's note, not under whichever note landed last (25 December 2026). */
    for (const fold of sec.querySelectorAll(":scope > details[data-note]"))
      sec.querySelector(`:scope > p[data-note="${fold.dataset.note}"]`)?.after(fold);
    foldEarlierCorrections();
    if (noteAdd.length) {
      let nfold = sec.querySelector(":scope > details.pv-notes");
      if (!nfold) {
        nfold = document.createElement("details");
        nfold.className = "pv-notes";
        nfold.innerHTML = `<summary>Method and copy notes (${noteAdd.length})</summary>`;
        sec.append(nfold);
      }
      nfold.insertAdjacentHTML("beforeend", noteAdd.map(e => fmt(e, "Correction")).join(""));
    }
    return sec;
  }
  async function correctionsSummary(page) {
    if (document.querySelector(".pv-corr-sum")) return null;
    const file = "corrections_by_page.json";
    if (!document.querySelector(`script[data-pv-file="${file}"]`) &&
        !location.protocol.startsWith("http")) return null;
    let all;
    try { all = await data(file); }
    catch (e) { console.error(`PV.correctionsSummary: ${e.message}`); return null; }
    const list = ((all && all.pages) || {})[page] || [];
    const n = list.filter(e => !e.before_publication).length;
    footerFromLog(list.filter(e => !e.before_publication), page);
    const box = document.querySelector(".pv-made");
    if (!n || !box) return null;
    /* Inside the how-we-checked box, before the cite line (John, 2026-10-06): in the byline
       row the link wrapped the row on Linux and cost two pages their cold open. */
    const p = document.createElement("p");
    p.className = "pv-corr-sum";
    p.innerHTML = `${correctionsSentence(list, (all.headlines || {})[page], page)} See them in the ` +
      `<a href="../corrections/?page=${page}">corrections log</a>.`;
    box.insertBefore(p, box.querySelector(".pv-quote") || box.querySelector(".pv-cite"));
    return p;
  }

  /* ------------------------------------------------- reader furniture (W4, 7 October 2026)

     FOUR SHARED PIECES THAT LET A READER QUOTE A NUMBER WITHOUT LOSING ITS SCOPE (DECISIONS.md,
     W4). Each is declared in data and rendered here, and each is opt-in per page; once a page
     opts in, verify_consistency.py and tools/disclosure.mjs fail it when the piece is missing
     or disagrees with what it was rendered from.

       scope chip   a claim's `scope` {industry, place, period, source}, printed as one grey
                    line under the headline figure that carries it (PV.figures, 5th field
                    {scope: claim id}): "NAICS 326 · Ohio · 2024 annual avg · BLS QCEW".
       quote this   claims.json `quote` {text, claims}: one board-safe sentence, scope built
                    in, inside the how-we-checked box above the cite line. Every number in it
                    must appear in one of the claims it names, so a changed figure fails.
       differs link a story whose total is a row of _data/jobcounts.json prints a one-line link
                    to the hub's table of the job-count totals (PV.figures {differs: true}).
       words block  claims.json `glossary` {terms, notes}: a collapsed "Words on this page"
                    listing only the declared terms, defined once in _data/glossary.json.

     The fifth, the kicker, is static markup: a story's eyebrow carries the hub's question for
     it, and verify_consistency.py [kicker] holds the two equal. */
  const scopeLine = s => [s.industry, s.place, s.period, s.source].join(" · ");
  /* The claims file without waiting where it is inlined, so a chip lands in the same frame
     as its figure and never moves the page after first paint. */
  function claimsNow() {
    const tag = document.querySelector('script[data-pv-file="claims.json"]');
    if (tag) return Promise.resolve(JSON.parse(tag.textContent));
    return location.protocol.startsWith("http") ? data("claims.json") : Promise.resolve(null);
  }
  function fillScopes(spec, root = document) {
    const byId = Object.fromEntries(((spec && spec.claims) || []).map(c => [c.id, c]));
    root.querySelectorAll(".pv-scope[data-claim]").forEach(el => {
      const c = byId[el.dataset.claim];
      if (!c || !c.scope) {
        console.error(`PV.figures: scope chip names claim "${el.dataset.claim}", which carries no scope in claims.json.`);
        return;
      }
      el.textContent = scopeLine(c.scope);
    });
  }
  /* A chip where the headline number is not a PV.figures card (chain's ribbon): appended to
     `host`, which the page marks data-hero-figure so the gates count it as a headline figure. */
  function scopeChip(host, id) {
    if (!host) return null;
    const p = document.createElement("p");
    p.className = "pv-scope";
    p.dataset.claim = id;
    host.appendChild(p);
    claimsNow().then(spec => fillScopes(spec, host),
      e => console.error(`PV.scopeChip: claims.json unavailable for the scope chip: ${e.message}`));
    return p;
  }
  const JOBCOUNTS = "job-counts";
  function differsLink() {
    return `<p class="pv-differs"><a href="../index/#${JOBCOUNTS}">Why this total differs from others on the site</a></p>`;
  }
  /* The hub's table, from _data/jobcounts.json. Rendered into `mount`, which carries the
     anchor id the story links point at. */
  /* The page normally ships this table as static markup written by
     _data/build/render_static.py (so it survives without scripting); then there is nothing
     to do. The script draws it only into an empty mount, the same markup either way. */
  async function jobCounts(mount) {
    if (!mount) return null;
    if (mount.querySelector("table.pv-jobcounts")) return mount;
    const J = await data("jobcounts.json");
    mount.id = JOBCOUNTS;
    mount.innerHTML = `<div class="pv-jobcounts-scroll"><table class="pv-jobcounts">
      <caption>Why the job counts differ: ${["zero", "one", "two", "three", "four", "five", "six", "seven",
        "eight", "nine", "ten"][J.rows.length] || J.rows.length} totals, all from the eighteen PIC-18 counties</caption>
      <thead><tr>${["Total", "Industry", "Year", "Source", "Story"].map(h =>
        `<th scope="col">${h}</th>`).join("")}</tr></thead>
      <tbody>${J.rows.map(r => `<tr><th scope="row">${r.total}</th><td>${r.industry}</td>
        <td>${r.year}</td><td>${r.source}</td><td><a href="../${r.story}/">${r.label}</a></td></tr>`).join("")}
      </tbody></table></div>`;
    return mount;
  }
  /* "Words on this page". Bolds the term where its own definition names it. A page normally
     ships the block as static markup (_data/build/render_static.py); then it returns at once. */
  async function wordsOnPage(spec, method) {
    const g = spec && spec.glossary;
    if (!g || !(g.terms || []).length || document.querySelector(".pv-words")) return null;
    let G;
    try { G = await data("glossary.json"); }
    catch (e) { console.error(`PV.wordsOnPage: ${e.message}`); return null; }
    const def = Object.fromEntries(G.terms.map(t => [t.term, t]));
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const items = g.terms.map(term => {
      const t = def[term];
      if (!t) {
        console.error(`PV.wordsOnPage: "${term}" is declared in claims.json and defined nowhere in _data/glossary.json.`);
        return "";
      }
      const short = t.short.replace(new RegExp(`\\b(${esc(term)}\\w*)`, "i"), "<b>$1</b>");
      const note = (g.notes || {})[term];
      return `<li data-term="${term}">${[short, t.long, note].filter(Boolean).join(" ")}</li>`;
    }).join("");
    const box = document.createElement("details");
    box.className = "pv-words";
    box.innerHTML = `<summary>Words on this page</summary><ul>${items}</ul>`;
    const mount = document.querySelector(".pv-words-mount");
    if (mount) mount.replaceWith(box);
    else {
      /* No mount: its own band just before the methodology box. */
      const sec = document.createElement("section");
      sec.className = "band pv-words-band";
      sec.innerHTML = `<div class="wrap"></div>`;
      sec.firstChild.appendChild(box);
      if (method) method.parentNode.insertBefore(sec, method);
      else (document.querySelector("main") || document.body).appendChild(sec);
    }
    return box;
  }

  /* "If you run a plant here" (W4, John, 7 October 2026): up to three plain sentences, each
     a practical implication of a claim the page already checks, from claims.json `plant`
     [{text, claims}]. A small box after the closer, never above the first chart.
     verify_consistency.py [plant] binds each sentence to the claims it names and every
     figure in it to one of them; tools/disclosure.mjs holds the rendered box to the file. */
  function plantBox(spec) {
    const items = spec && spec.plant;
    if (!Array.isArray(items) || !items.length || document.querySelector(".pv-plant")) return null;
    const sec = document.createElement("section");
    sec.className = "pv-plant-band";
    sec.innerHTML = `<div class="wrap"><aside class="pv-plant" aria-labelledby="pv-plant-h">
      <h2 id="pv-plant-h">If you run a plant here</h2>
      <ul>${items.map(i => `<li data-claims="${(i.claims || []).join(" ")}">${i.text}</li>`).join("")}</ul>
      </aside></div>`;
    const closer = document.querySelector(".closer");
    if (closer) closer.after(sec);
    else (document.querySelector("main") || document.body).appendChild(sec);
    return sec;
  }

  function scriptCredit(source) {
    const names = source.script.split(",").map(name => name.trim());
    const labels = {fetch: "Fetched by", local: "Local script", check: "Checked by"};
    const groups = new Map();
    names.forEach((name, i) => {
      const role = source.script_roles[i];
      if (!labels[role]) throw new Error(`Missing script role for ${name}`);
      if (!groups.has(role)) groups.set(role, []);
      groups.get(role).push(name);
    });
    return [...groups].map(([role, scripts]) =>
      `${labels[role]} <span class="mono">${scripts.join(", ")}</span>`).join(" &middot; ");
  }

  /* ------------------------------------------------------------ methodology box

     Data journalism's standard "How we did this" disclosure, generated rather than
     hand-written, so it cannot drift from the data and no page can ship without one.
     It reads the page's own data meta and its claims file, so a page that adds a
     limitation to its meta gets it published here automatically.

     The AI credit is not optional and not boilerplate: every page in this project was
     built by a language model, and a reader is entitled to know that on every page.
     tools/disclosure.mjs asserts it here and in the byline.

     WHAT THIS BLOCK SAYS ABOUT THE CHECKS WAS RENAMED 2026-09-01. It used to promise
     that every numbered sentence "carries a written condition that would prove it
     wrong", which reads as verification and is not: the conditions run against the
     SHIPPED DATA, so they prove a sentence still matches its own file and nothing more.
     One page said institutions had "closed" while its claim passed, because the claim
     counted rows and the sentence asserted a meaning. The wording here now says
     consistency check and says what it cannot catch.

     THE APPARATUS ESSAY LIVES ON ONE PAGE, NOT TWENTY-THREE. This block used to inject
     ~200 identical words into every page, including a 95-word account of a transposed
     CIP code that erased a university's degree program and survived a passing assertion
     suite. Repeated verbatim 23 times it was 12% of the corpus, and Layer 5 of the house
     skill says state it once on a methods page. It now lives in sources/#sec-checks,
     which every page links to from here. Keep it that way: a paragraph added here is a
     paragraph added to every page in the tree. */
  async function methodology(opts = {}) {
    const o = Object.assign({claims: "claims.json"}, opts);
    /* A page that supplies noClaimsNote is TELLING us it has no claims file, so do not go
       looking for one. The catch below made the miss harmless, but it still left a 404 in
       the network log of the front page of a site whose entire argument is that it checks
       its own work — the first thing a sceptical reader opens is devtools. */
    if (o.noClaimsNote) o.claims = null;
    let claims = null;
    const inlined = o.claims && document.querySelector(`script[data-pv-file="${o.claims}"]`);
    if (o.claims && (inlined || location.protocol.startsWith("http"))) {
      try { claims = await data(o.claims); } catch (e) { /* page may carry none */ }
    }
    /* The registry is loaded here rather than passed in, so a page cannot forget it and
       silently publish without provenance. */
    let registry = o.registry || null;
    if (!registry) {
      try { registry = await data("SOURCES.json"); } catch (e) { registry = null; }
    }
    o.registry = registry;      // o is a const object; mutate, never reassign
    const m = o.meta || {};
    const list = claims && claims.claims ? claims.claims : [];
    const manual = list.filter(c => c.verify === "manual");
    const auto = list.filter(c => c.verify !== "manual");
    const li = a => a.filter(Boolean).map(x => `<li>${x}</li>`).join("");

    const sources = [m.source, m.sources, m.url && `<span class="mono">${m.url}</span>`]
      .filter(Boolean);
    // `excludes` names what a filter CANNOT see — the defect class that reads as an
    // absence rather than an error, so it belongs in Limitations, not a footnote.
    /* EVERY META KEY IS CLASSIFIED. NOTHING SHIPS BY DEFAULT.

       Three sets, and a key in none of them is a BUILD ERROR (verify_consistency.py
       enforces it) — not silently dropped, and not silently published.

       History, because both mistakes are instructive. This began as an eight-name
       allowlist and an audit on 2026-08-17 found 28 prose keys outside it being silently
       DISCARDED — real disclosure, correctly written, that never reached a reader:
       `laborshed`'s not_a_commute and no_industry, `reach`'s quarantine, `credit`'s
       two_footprints_never_compared. The first fix inverted it to a denylist, so unknown
       keys published automatically. Two independent model families rejected that for a
       public artifact on the same grounds: unclassified keys are where drafts live —
       `todo`, `editor_note`, half-written caveats, occasionally a raw vendor warning —
       and a typo like `limtations` would ship an unreviewed sentence. Publication should
       be opt-in; validation should be loud.

       So: fail-closed publication, fail-loud validation. Adding a meta key is now a
       deliberate act with one line of classification attached.

       LIMITS   — caveats that change how a reader should read the number.
       METHOD   — how it was computed. True, useful, and NOT a limitation; filing these
                  under "Limitations" was diluting the section with definitions.
       STRUCTURAL — provenance and scaffolding, rendered elsewhere or not at all. */
    const LIMITS = new Set([
      "not", "caution", "excludes", "suppression", "base_month_bias", "not_margin",
      "geography", "award_level_note", "what_a_null_would_mean", "window_is_legal",
      "two_footprints_never_compared", "uncertain", "scope", "not_the_cluster",
      "no_industry", "not_a_commute", "split_is_judgment", "impact_is_separate",
      "no_raw_trends", "quarantine", "nominal", "no_deflator", "small_numbers",
      "publicOnly", "note", "peer_rule", "size_control", "basis", "comparator", "limitations",
      /* patents: the three caveats a reader needs, published as limits */
      "unit", "lag", "address_is_not_a_lab",
      /* churn: the retirement figure is modelled from an age band, not counted */
      "estimate",
    ]);
    const METHOD = new Set([
      "definition", "bases", "stages", "baseline", "why", "why_corresponding", "method",
      "rebasing", "composite_note", "derived_note", "membership_note",
      /* churn: which QWI parameter actually controls seasonal adjustment */
      "seasonadj",
    ]);
    const STRUCTURAL = new Set([
      "source", "sources", "url", "docs", "row", "fetched", "as_of", "years", "year",
      "span", "footprint", "title", "question", "home", "bounds", "basemap", "subfield", "status",
      "subfield_alt", "cip", "cip_groups", "groups", "neo", "measure", "industries",
      "benchmark", "demographics", "control", "polymer_bound", "baseline_year",
      "two_measures", "led_joined", "naics",
      /* patents: mechanics of the pull, and the completeness cutoff */
      "cpc", "geography", "last_complete_year", "producer",
    ]);
    const prose = ([, v]) => typeof v === "string" && v.trim().length >= 25;
    const limits = Object.entries(m).filter(e => prose(e) && LIMITS.has(e[0])).map(([, v]) => v);
    const method = Object.entries(m).filter(e => prose(e) && METHOD.has(e[0])).map(([, v]) => v);

    /* THE DATELINE. Every editorial data piece says who and when at the top; these pages
       said it at the bottom in 13px, on a site whose whole argument is "check our work."
       The date is meta.fetched — when the source was pulled — because that is the honest
       "as of" for an analysis that rebuilds from live federal series. It is written into
       the masthead from the data, so it can neither be forgotten nor go stale. Byline is
       the organisation, deliberately: this is desk work, and the reviewer of record is
       named in "How we checked it" below. */
    /* THE DATE IS THE PAGE'S OWN, NEVER A SHARED ONE: the newest input date among the
       data files the page reads, written into that page's meta as `as_of` where it is not the
       page's own pull date (a vintage, a register, or the newest of the pages a derive step
       joins: chain, revisions, the hub, accountability, patents, sources), else `fetched`.
       tools/../_data/build/masthead.py names the files and verify_consistency.py holds the
       rule. A page that supplies neither gets no dateline, so it logs an error, and
       tools/verify.mjs fails the gate on any console error. Before 2026-09-30 it skipped
       the dateline silently and seven pages went without one. */
    /* Moved from the masthead to the byline (DESIGN.md, December 2026): the date belongs with
       the other dates, and the masthead keeps only the mark and the status flag. Written before
       madeAndChecked, so it sits ahead of "Revised" and the toggle. */
    const by = document.querySelector(".byline");
    const asOf = m.as_of || m.fetched;
    if (!by?.querySelector(".dateline") && !by?.dataset.dateline) {
      if (asOf && by) {
        by.dataset.dateline = `Newest data retrieved ${longDate(asOf)}.`;   // madeAndChecked puts it in the box
      } else {
        console.error(`PV.methodology: page "${o.page || "index"}" ${by ? "supplied no meta.fetched or meta.as_of" : "has no .byline"}, so it shows no data date.`);
      }
    }
    statusBanner(m.status, o.page);
    await madeAndChecked(o.page || "index", manual.length, claims);
    await correctionsSummary(o.page || "index");

    const sec = document.createElement("section");
    sec.className = "band pv-method";
    /* CLOSED BY DEFAULT (DESIGN.md, December 2026). The heading is the fold's summary, so
       the box costs a phone reader one line; a native <details> opens without scripting and
       its text stays in the page and in search. Two things stay shown under it: one line on
       what is inside and how to report an error, and any credit a licence obliges us to
       print, which is not reference matter (tools/disclosure.mjs). */
    const R = o.registry, keys = (R && R.by_artifact && R.by_artifact[o.page]) || [];
    const contact = o.contact || "jswanson@greaterakronchamber.org";
    const issue = "https://github.com/polymerindustrycluster/evidence-room/issues/new?template=data-error.yml";
    const attrib = (() => {
      /* LICENCE ATTRIBUTION IS AN OBLIGATION, NOT A COURTESY, and it belongs on
         every page that USES the data rather than only on the one that describes
         it. A hostile review on 2026-08-29 found IPEDS reaching this site through
         the Urban Institute's portal under ODC-By 1.0, which requires attribution,
         with none printed anywhere; and the O*NET credit rendered without the
         registered-trademark symbol and with no link to CC BY 4.0, both of which
         that licence explicitly requires ("The trademark symbol must be properly
         displayed"). The compliant strings and the licence URLs were already in the
         registry. Nothing rendered them. Emitted here, from the same by-artifact
         list the reproduce block uses, so a page cannot use a licensed source and omit
         its credit. */
      const cred = keys.map(k => R.sources[k])
        .filter(src => src && src.attribution);
      return !cred.length ? "" : `<div class="pv-src pv-attrib"><h4>Required attribution</h4>` +
        [...new Set(cred.map(src => `<p class="pv-method-note">${src.attribution}` +
          (src.licence_url
            ? ` <a href="${src.licence_url}" rel="license">Licence</a>.` : "") +
          `</p>`))].join("") + `</div>`;
    })();
    sec.innerHTML = `<div class="wrap">
      <details class="pv-method-fold">
      <summary><h2>Methodology, limits, and who to argue with</h2></summary>
      <div class="pv-method-grid">
        ${(() => {
          /* REPRODUCE THIS. An audit on 2026-08-17 found only three of twenty datasets
             published a source URL and none published its industry or programme codes — so
             every page asserted reproducibility it did not provide. Naming "BLS QCEW"
             without naming NAICS 3252 tells a reader where to start, not what was done.
             The registry is _data/SOURCES.json, extracted from the fetch scripts rather
             than written from memory, and rendered here so it cannot drift from them. */
          if (!keys.length) return "";
          return `<details class="pv-repro">
            <summary><h3>Reproduce this</h3></summary>
            <p class="pv-method-note">The desk draws on these records. Selections and source notes span the site.${o.page === "funding-map" && keys.includes("usaspending_award_lookup")
              ? " Here the USAspending award lookup cross-checks the signed federal notices." : ""}</p>
            ${keys.map(k => {
              const src = R.sources[k]; if (!src) return "";
              const f = Object.entries(src.filters || {})
                .map(([kk, vv]) => `<dt>${kk}</dt><dd>${vv}</dd>`).join("");
              return `<div class="pv-src">
                <h4>${src.name}</h4>
                ${src.role ? `<p class="pv-method-note"><b>${src.role}</b></p>` : ""}
                <p class="pv-method-note">${src.agency}${src.key_required
                  ? " &middot; free API key required" : ""}</p>
                ${src.url ? `<p class="mono pv-endpoint">${src.url}</p>` : ""}
                ${src.docs ? `<p class="pv-method-note"><a href="${src.docs}">Documentation</a></p>` : ""}
                ${f ? `<dl class="pv-filters">${f}</dl>` : ""}
                ${src.script ? `<p class="pv-method-note">${scriptCredit(src)}</p>` : ""}
              </div>`;
            }).join("")}
          </details>`;
        })()}
        <div>
          <h3>Data sources</h3>
          ${footprintPending(m.footprint, o.page)}
          ${sources.length ? `<ul>${li(sources)}</ul>`
            : `<p>${o.sourcesNote || "Named on each page this one links to."}</p>`}
          ${m.fetched ? `<p class="pv-method-note">Retrieved ${m.fetched}.</p>` : ""}
        </div>
        ${m.row || o.definitions || method.length ? `<div>
          <h3>What one row is, and how it was computed</h3>
          ${m.row ? `<p>${m.row}</p>` : ""}
          ${o.definitions ? `<p>${o.definitions}</p>` : ""}
          ${method.length ? `<ul>${li(method)}</ul>` : ""}
        </div>` : ""}
        ${limits.length ? `<div>
          <h3>Limitations</h3>
          <ul>${li(limits)}</ul>
        </div>` : ""}
        <div>
          <h3>How we checked it</h3>
          <p>${list.length
            ? `The checks run <b>${auto.length}</b> registered assertions against the shipped
               files. This is a consistency check, not a check against the world.${manualReviewNote(manual.length)}`
            : (o.noClaimsNote || "This page makes no numeric claim of its own: every " +
               "figure on it is carried by the page it links to, and is checked there.")}
            What the checks have missed is dated in <a href="../corrections/">the
            corrections log</a>.</p>
          <p>Analysis and graphics by <b>Claude (Anthropic)</b>; <b>John Swanson</b> is
            responsible for what this page says. The method page sets out
            <a href="${o.page === "sources" ? "#sec-checks" : "../sources/#sec-checks"}">what
            these checks catch and what they miss</a>.</p>
        </div>
        <div>
          <h3>Corrections</h3>
          <p>The most useful error report names the sentence and what you think it fails
            against.</p>
          <p><b>Nobody named on this site was contacted before it was published.</b>
            Organisations and the people named here are described from public records and from records the cluster holds. Each page’s source list says which. None has been offered a right of reply. That is a real
            limitation of this work rather than an oversight of wording: a filing describes
            what an organisation reported, never what it knows about itself. If a page names
            yours and has it wrong, use either link below to reach the desk. We date and publish corrections.</p>
        </div>
      </div>
      </details>
      <p class="pv-method-line">To report an error, write to <a href="mailto:${contact}"><b>${contact}</b></a> or <a
        href="${issue}">open a data-error issue</a>.</p>
      ${attrib}
    </div>`;
    const closer = document.querySelector(".closer");
    if (closer) closer.parentNode.insertBefore(sec, closer);
    else (document.querySelector("main") || document.body).appendChild(sec);
    breaksIf(claims, sec);
    await wordsOnPage(claims, document.querySelector(".pv-breaks-all") || sec);
    plantBox(claims);
    return sec;
  }

  /* ------------------------------------------- what would prove this page wrong

     The hub promises that each story "states what would contradict its claims"
     (DECISIONS.md, 2026-10-04). `falsified_if` is the checker's precise condition, full of
     code names, tolerances and the claim's own history, so it stays in claims.json. What a
     reader gets is `breaks_if`: one plain sentence naming a change in the data that would
     make the finding wrong, beside `guards`, the sentence as the page prints it. The
     claims file names its `hero`; that claim's sentence sits directly under the page's
     FIRST chart, after the chart's table twin, legend and source lines, so the first
     screen and every cold-open measurement are unchanged (John, 2026-10-05: under the
     hero it pushed four first charts past their ceilings). "First chart" is the
     coldopen gate's definition. Every claim that has a breaks_if is listed, closed by
     default, just before the methodology box. tools/breaksif.mjs fails a listed story
     that lacks either, or whose line is anywhere but there. */
  /* A source line written into its own wrapper (a div holding only p.src) is a source line
     too, so "This finding breaks if" follows it rather than splitting the chart from it. */
  /* THE SOURCE STAYS AGAINST THE CHART (UI review, 11 December 2026): a table opened between
     the chart and "This finding breaks if" pushed the condition a screen or more down, and a
     table written before the source put the source below every row. So the chart's tail is
     reordered once: legends and source lines first, then the line, then tables and folds. */
  const SOURCE_TAIL = e => e.matches("p.src, [class*='legend']") ||
    (e.localName === "div" && e.children.length === 1 && e.firstElementChild.matches("p.src"));
  const CHART_TAIL = e => SOURCE_TAIL(e) || e.matches("details, [id$='table']") ||
    !!e.querySelector(":scope > .pv-table");
  function breaksIf(spec, method) {
    const list = ((spec && spec.claims) || []).filter(c => c.breaks_if && c.guards);
    const hero = list.find(c => c.id === spec.hero);
    if (!list.length) return null;
    /* WHICH CHART IS FIRST DEPENDS ON THE WIDTH. Chain shows its county map first on a
       narrow screen and its chain diagram first on a wide one, so a line placed once at
       load sat under the wrong chart after a resize (Codex, PR #47). It is re-anchored
       after every resize, once the page's own redraw has run. */
    if (hero && !document.querySelector(".pv-breaks")) {
      const p = document.createElement("p");
      p.className = "pv-breaks";
      p.innerHTML = `<b>This finding breaks if:</b> ${hero.breaks_if}`;
      const place = () => {
        const svg = [...document.querySelectorAll("svg")].find(s => {
          const b = s.getBoundingClientRect();
          return b.width > 200 && b.height > 80 && !s.closest(".mast");
        });
        if (!svg) return;
        const at = svg.closest(".wrap > *") || svg;
        const tail = [];
        for (let n = at.nextElementSibling; n; n = n.nextElementSibling)
          if (n !== p) { if (!CHART_TAIL(n)) break; tail.push(n); }
        const want = [...tail.filter(SOURCE_TAIL), p, ...tail.filter(e => !SOURCE_TAIL(e))];
        let prev = at;
        for (const e of want) { if (prev.nextElementSibling !== e) prev.after(e); prev = e; }
      };
      place();
      let t;
      addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => requestAnimationFrame(place), 150); });
    }
    const sec = document.createElement("section");
    sec.className = "band pv-breaks-all";
    sec.innerHTML = `<div class="wrap"><details>
      <summary>What would prove this page wrong</summary>
      <ul>${[...list.filter(c => c !== hero), hero].filter(Boolean).map(c =>
        `<li><p class="said">${c.guards}</p><p><b>Breaks if:</b> ${c.breaks_if}</p></li>`).join("")}
      </ul></details></div>`;
    method.parentNode.insertBefore(sec, method);
    return sec;
  }


      /* ------------------------------------------- sortable, filterable table views

     The table twin is usually a fallback for the chart. For a directory — 147 institutions,
     one row each — it is the primary interface, and a reader who wants "the Ohio ones,
     largest first" should not have to read 147 rows to find eight. Sorting and filtering
     are attached to the DOM `tableView` already rendered, so no page changes its markup or
     describes its schema twice, and a table with the tools removed is still the same table.

     Numeric columns are DETECTED, not declared: a column whose cells all parse as numbers
     once punctuation is stripped sorts numerically. Declaring them per page would be a
     second description of the data, which is a second thing to get out of step.

     One trap, learned elsewhere in this house and easy to reintroduce: blanks go last in
     BOTH directions, so the null branch must not be multiplied by the direction — do that
     and every empty cell floats to the top the moment a reader reverses the sort. */
  function tableTools(host, opts = {}) {
    const root = typeof host === "string" ? document.querySelector(host) : host;
    const table = root && root.querySelector("table");
    if (!table || !table.tHead || !table.tBodies[0]) return null;
    const tbody = table.tBodies[0];
    const rows = [...tbody.rows];
    const heads = [...table.tHead.rows[0].cells];
    const cellText = (row, i) => (row.cells[i] ? row.cells[i].textContent : "").trim();
    const num = s => {
      const v = parseFloat(String(s).replace(/[^0-9.\-]/g, ""));
      return Number.isNaN(v) ? null : v;
    };
    const isNumeric = i => rows.some(r => num(cellText(r, i)) !== null) &&
      rows.every(r => { const t = cellText(r, i); return !t || t === "—" || num(t) !== null; });

    const tools = document.createElement("div");
    tools.className = "pv-tools";
    const id = "pvf" + Math.random().toString(36).slice(2, 8);
    tools.innerHTML = `<label for="${id}">Filter</label>
      <input id="${id}" type="search" autocomplete="off" spellcheck="false"
             aria-describedby="${id}-n"
             placeholder="${opts.placeholder || "type to narrow these rows"}">
      <span class="pv-count" id="${id}-n" role="status" aria-live="polite"></span>
      <span class="pv-hint">click a column to sort</span>`;
    /* The scroll wrap is a DESCENDANT of the host (host > details > wrap > table), not a
       child of it, so the reference node has to be resolved against its own parent —
       insertBefore against the wrong parent throws NotFoundError and takes the rest of the
       page's script with it. */
    const wrap = root.querySelector(".pv-tablewrap") || table;
    wrap.parentNode.insertBefore(tools, wrap);
    const input = tools.querySelector("input"), count = tools.querySelector(".pv-count");
    /* a typed straight apostrophe finds a name printed with the typographic one */
    const norm = s => s.toLowerCase().replace(/[\u2018\u2019]/g, "'");
    const applyFilter = () => {
      const q = norm(input.value.trim());
      let shown = 0;
      rows.forEach(r => {
        const hit = !q || norm(r.textContent).includes(q);
        r.hidden = !hit;
        if (hit) shown++;
      });
      count.textContent = q ? `${shown} of ${rows.length} rows` : `${rows.length} rows`;
      root.querySelector(".pv-tablewrap")?.classList.toggle("pv-filtered", !!q);
    };
    input.addEventListener("input", applyFilter);
    applyFilter();

    let sortCol = -1, dir = 1;
    heads.forEach((th, i) => {
      th.classList.add("pv-sortable");
      th.tabIndex = 0;
      const doSort = () => {
        dir = sortCol === i ? -dir : 1;
        sortCol = i;
        const numeric = isNumeric(i);
        [...rows].sort((a, b) => {
          const A = cellText(a, i), B = cellText(b, i);
          if (numeric) {
            const x = num(A), y = num(B);
            if (x === null) return 1;            // blanks last, in both directions
            if (y === null) return -1;
            return (x - y) * dir;
          }
          if (!A) return 1;
          if (!B) return -1;
          return A.localeCompare(B, "en", {numeric: true}) * dir;
        }).forEach(r => tbody.appendChild(r));
        heads.forEach(h => h.removeAttribute("aria-sort"));
        th.setAttribute("aria-sort", dir === 1 ? "ascending" : "descending");
      };
      th.addEventListener("click", doSort);
      th.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); doSort(); }
      });
    });
    return {table, filter: input};
  }


  /* Text ON a colored mark: the label color is not a style choice. A hand-picked ink per
     step reads at 2.5:1, white on a pale bar at 1.7:1. Neither renders wrong, neither
     collides, and no gate saw them until one measured contrast.

     So derive it. Given the fill a mark is painted with, return whichever of the two text
     colors actually contrasts better. The dark option is near-black rather than --pv-ink
     because mid-ramp teals need more separation than the body ink can give, and PIC brand
     law forbids white on #1A8A9E — a measured pick honors that rule by arithmetic instead
     of by remembering it. */
  const _rgb = c => {
    if (!c) return null;
    let s = String(c).trim();
    const v = s.match(/^var\(\s*(--[\w-]+)\s*\)$/);
    if (v) s = getComputedStyle(document.documentElement).getPropertyValue(v[1]).trim();
    if (s.startsWith("#")) {
      const h = s.slice(1);
      const n = h.length === 3 ? h.split("").map(x => x + x).join("") : h;
      if (n.length < 6) return null;
      return {r: parseInt(n.slice(0, 2), 16), g: parseInt(n.slice(2, 4), 16),
              b: parseInt(n.slice(4, 6), 16)};
    }
    const m = s.match(/rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
    return m ? {r: +m[1], g: +m[2], b: +m[3]} : null;
  };
  const _lum = ({r, g, b}) => {
    const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
    return .2126 * f(r) + .7152 * f(g) + .0722 * f(b);
  };
  const _ratio = (a, b) => {
    const [x, y] = [_lum(a), _lum(b)].sort((p, q) => q - p);
    return (x + .05) / (y + .05);
  };
  const INK_ON = "#0F1618", LIGHT_ON = "#fff";
  function onFill(fill, dark = INK_ON, light = LIGHT_ON) {
    const bg = _rgb(fill);
    if (!bg) return dark;
    return _ratio(_rgb(dark), bg) >= _ratio(_rgb(light), bg) ? dark : light;
  }

  /* ------------------------------------------------------- what we got wrong

     Editorial standard rule 6 (2026-08-21). A page that has corrected itself says so in
     ONE standing block, not in asides scattered through source lines — scattered, a
     correction reads as hedging; standing and dated, it is the thing no comparison
     outlet publishes. Generated, not written, like the methodology block: the page hands
     over its entries and cannot restyle or soften them. Entries mirror CORRECTIONS.md
     ({when, was, is, why}) — same events, standing where a reader can find them. */
  /* THE FOOTER: the newest correction shown, every earlier one under one link. A correction
     is a paragraph (or a generated .entry) with the "What changed" folds that follow it. The
     list is in the page's own order, newest first. Runs again after whatWeGotWrong() adds
     entries. */
  function foldEarlierCorrections() {
    const sec = document.getElementById("footcorr");
    if (!sec) return null;
    let fold = sec.querySelector(":scope > details.pv-earlier");
    const notesFold = sec.querySelector(":scope > details.pv-notes");
    const items = [...sec.children].filter(e => e !== fold && e !== notesFold && !e.matches("h2, h3"));
    if (fold) items.push(...[...fold.children].filter(e => e.localName !== "summary"));
    const first = items.findIndex(e => e.matches("p, .entry"));
    let shown = first + 1;
    while (items[shown] && items[shown].matches("details")) shown++;
    const rest = items.slice(shown);
    if (!rest.length) { if (notesFold) sec.append(notesFold); return fold; }
    if (!fold) {
      fold = document.createElement("details");
      fold.className = "pv-earlier";
      fold.innerHTML = "<summary>Earlier corrections</summary>";
    }
    sec.append(fold);
    fold.append(...rest);
    if (notesFold) sec.append(notesFold);
    return fold;
  }

  function whatWeGotWrong(entries) {
    if (!entries || !entries.length) return null;
    const sec = document.getElementById("footcorr");
    for (const e of entries) {
      const body = [`<p><b>Was:</b> ${e.was}</p>`, `<p><b>Is:</b> ${e.is}</p>`];
      if (e.why) body.push(`<p><b>Why it happened:</b> ${e.why}</p>`);
      sec.insertAdjacentHTML("beforeend", `<div class="entry"><p class="when">${e.when}</p>
        <details class="pv-more"><summary>What changed</summary>${body.join("")}</details></div>`);
    }
    foldEarlierCorrections();
    return sec;
  }

  /* A CHART'S CLAIM, DRAWN ON THE CHART. The house rule is that no chart ships naked:
     every figure carries its takeaway on the figure, not only in the prose around it.
     This existed twice, as a local copy in atlas/app.js and another in programs/app.js,
     and nowhere in _shared — so the two pages that follow the rule were the only two that
     could, and 21 pages could not without copying it a third time.

     The two copies had already drifted apart in a way a reader pays for: atlas passed
     x=1 because at 360px several type sizes put a pixel of the first glyph left of the
     viewBox edge, and programs still passed x=0, so the one other page with claim titles
     clipped them on a phone. Divergence between two copies of eleven lines is the
     cheapest possible demonstration of why this belongs in one place. */
  function chartTitle(svg, claim, unit) {
    txt(svg, claim, {x: 1, y: 13, class: "pv-lab", fill: "var(--text)"});
    if (unit) txt(svg, unit, {x: 0, y: 31, class: "pv-tick", fill: "var(--caption)"});
  }

  return {foldEarlierCorrections, PIC18_PENDING, PIC18_SWITCHED, jobCounts, differsLink, wordsOnPage, plantBox, scopeChip, scopeLine, tableTools, onFill, whatWeGotWrong, correctionsSummary, correctionsSentence, el, txt, axlab, face, lead, ticks, frame, hoverable, rove, showTip, hideTip, tableView, data, footprint,
          scriptCredit, methodology, figures, chart, chartTitle, onWidth, footprintBanner, padGrid, mark, allStories, favicon, N,
          CAT, SEQ, GRAY, INK, usd, usdShort, reduced};
})();
PV.mark();
PV.foldEarlierCorrections();
PV.allStories();
PV.favicon();
