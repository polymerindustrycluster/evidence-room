/* CAN A READER WITHOUT A MOUSE, OR WITHOUT SIGHT, GET THROUGH THE PAGE?
 *
 *   node tools/access.mjs [names...] [404]      default: every bundle in dist/, then 404.html
 *
 * Written 4 October 2026 from three findings of the multi-persona audit (ER-02, ER-07,
 * ER-10) and the usability review, none of which any gate here could see:
 *
 *   TAB STOPS PER CHART. Every mark on every chart was its own Tab stop: 198 on peers, 113
 *     on wages, 266 on reach, so a keyboard reader walked every dot to reach the table
 *     holding the same numbers. This presses Tab through the whole page, as a reader does,
 *     and fails any chart that takes more than ONE stop (picviz.js now gives each chart one,
 *     with arrow keys inside) or that is not preceded by its "Skip the chart" control. A
 *     chart is the nearest [data-pv-group], else the .chart box, else the outermost svg.
 *   THE TABLE UNDER A CHART HOLDS WHAT THE CHART PLOTS. The peers metro table held the top
 *     25 of the 155 metros drawn above it. A table view that declares data-pv-twin must
 *     carry exactly the data-pv-id set of the marks in that svg.
 *   A CHANGED RESULT IS ANNOUNCED. The peers metro search and the wages county buttons
 *     rewrote a verdict with no live region and no tie to the control. Each search box,
 *     select and button group is USED here (typed into, changed, pressed) and every piece
 *     of text it changes outside the chart's own furniture (the svg, its titles and source
 *     line, legends, tables) is collected; at least one must sit in a polite live region
 *     the control names through aria-describedby or aria-controls. A control that changes
 *     no such text (a series picker that only redraws a chart) owes nothing, and is listed.
 *   EVERY LINK HAS A NAME. No rendered link may have an empty accessible name. (The
 *     review's "blank" chart-area links on the hub turned out to sit in a closed disclosure,
 *     where nothing is rendered or announced; this keeps the rule anyway.)
 *   THE 404 PAGE LEADS BACK IN. The repository is served the way GitHub Pages serves it,
 *     a missing address is requested, and the page that comes back must render in the
 *     site's own styles and link to the index and its story list, with both targets real.
 *
 *   EACH POINT ONCE, EACH BYPASS PAST ITS CHART, THE LOGO ONCE (fresh-access review,
 *     1 November 2026). Drawn chart text left in the accessibility tree beside marks that
 *     carry their own aria-label, a "Skip the chart" that lands on another chart's bypass or
 *     inside its own chart, and a masthead logo announced beside the link that names it.
 *
 * WHAT IT CANNOT INSPECT IS A FAILURE, NOT A PASS: a Tab walk that never comes back round,
 * a twin table or chart with no ids, or a control that is rendered at neither 1440 nor
 * 390px. It does not run a screen reader. Whether VoiceOver or NVDA actually speaks a
 * region once, and only once, is a manual test this cannot replace.
 */
import {createServer} from "node:http";
import {readFile, stat} from "node:fs/promises";
import {readdirSync, existsSync} from "node:fs";
import {extname, join, resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {launch} from "./_browser.mjs";

const ROOT = process.cwd();
const args = process.argv.slice(2).filter(a => !a.startsWith("--"));
const pages = args.length ? args.filter(a => a !== "404")
  : readdirSync("dist").filter(f => f.endsWith(".html")).map(f => f.slice(0, -5));
const want404 = !args.length || args.includes("404");

const LIVE = "[role=status],[role=log],[role=alert],[aria-live=polite],[aria-live=assertive]";
/* Text that belongs to the chart itself. A redraw rewrites it, and the chart's own
   alternative (title, table view) carries it, so it is not a "result" to announce. */
const FURNITURE = "svg, .chart, table, summary, .pv-tip, .tip, [role=tooltip], " +
  ".fig-title, .fig-sub, .src, .legend, .tnote, button, select, input, [aria-hidden=true]";

const b = await launch();
let bad = 0;

async function open(name, width) {
  const p = await b.newPage({viewport: {width, height: 1000}});
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  await p.goto(pathToFileURL(`${ROOT}/dist/${name}.html`).href);
  await p.waitForTimeout(1200);
  return {p, errors};
}

/* 1. Tab through the page and attribute each stop to a chart. */
async function tabWalk(p) {
  await p.evaluate(() => {
    window.__stops = [];
    const outer = n => { let s = n.ownerSVGElement; while (s && s.ownerSVGElement) s = s.ownerSVGElement; return s; };
    document.addEventListener("focusin", e => {
      const t = e.target;
      const g = t.closest("[data-pv-group]") || t.closest(".chart") || outer(t);
      if (g && !g.dataset.accessKey) g.dataset.accessKey = g.id ||
        (g.querySelector("svg[id]") || g.querySelector("[id]") || {}).id ||
        `chart${window.__stops.length}`;
      /* A toggle in a labelled button group (funding-map's "Arrange" buttons sit inside its
         chart box) is a control, one stop each by design, not a chart mark. Roved marks
         never count as controls, whatever group they sit in. */
      const set = t.closest("[role=group],[role=toolbar],[role=radiogroup]");
      const control = !!set && !set.hasAttribute("data-pv-group") && !t.hasAttribute("data-pv-mark") &&
        t.matches("button[aria-pressed], [role=button][aria-pressed]");
      const skip = t.classList.contains("pv-skipchart");
      /* Below 760px a .chart is a sideways scroller, and Chromium gives a scroller with
         nothing focusable inside a Tab stop of its own so the keyboard can scroll it (reach's
         #impact at 390). That stop is the chart box itself, one stop, and needs no bypass. */
      window.__stops.push({skip, control, self: t === g,
        chart: g && !skip && !control ? g.dataset.accessKey : null});
    }, true);
  });
  for (let i = 0; i < 3000; i++) {
    await p.keyboard.press("Tab");
    const done = await p.evaluate(() => window.__stops.length > 1 && document.activeElement === document.body);
    if (done) return {stops: await p.evaluate(() => window.__stops), complete: true};
  }
  return {stops: await p.evaluate(() => window.__stops), complete: false};
}

for (const name of pages) {
  const probs = [], notes = [];
  if (!existsSync(`dist/${name}.html`)) { console.log(`${name.padEnd(18)} FAIL  no dist/${name}.html; run bundle`); bad++; continue; }
  /* At a desktop and a phone width: several pages draw a different chart below 760px
     (funding-map swaps its diagram for recipient cards), and the first version of this
     gate walked 1440 only and passed 27 card stops with no bypass (PR #44 review). */
  for (const width of [390, 1440]) {
    const {p: w} = await open(name, width);
    const walk = await tabWalk(w);
    await w.close();
    const per = {};
    walk.stops.forEach((s, i) => {
      if (!s.chart) return;
      (per[s.chart] ||= {n: 0, first: i, self: s.self}).n++;
    });
    if (!walk.complete) probs.push(`${width}: could not inspect: Tab never came back round in 3,000 presses`);
    for (const [chart, {n, first, self}] of Object.entries(per)) {
      if (n > 1) probs.push(`${width}: chart #${chart} takes ${n} Tab stops; one, then arrow keys`);
      if (n === 1 && self) continue;
      let j = first - 1;
      while (walk.stops[j] && walk.stops[j].control) j--;     // its own toggles may come first
      if (!(walk.stops[j] || {}).skip) probs.push(`${width}: chart #${chart} has no "Skip the chart" control before it`);
    }
    notes.push(`${width}: ${walk.stops.length} Tab stops, ${Object.keys(per).length} chart(s) at one each`);
  }
  const {p, errors} = await open(name, 1440);

  /* 2. twin tables against their plotted marks */
  const twins = await p.evaluate(() => [...document.querySelectorAll("details.pv-table[data-pv-twin]")].map(d => {
    const svg = document.getElementById(d.dataset.pvTwin);
    const rows = [...d.querySelectorAll("tr[data-pv-id]")].map(r => r.dataset.pvId);
    const marks = svg ? [...new Set([...svg.querySelectorAll("[data-pv-id]")].map(m => m.dataset.pvId))] : [];
    const R = new Set(rows), M = new Set(marks);
    return {twin: d.dataset.pvTwin, rows: rows.length, marks: marks.length,
      missing: marks.filter(x => !R.has(x)).slice(0, 3), extra: rows.filter(x => !M.has(x)).slice(0, 3)};
  }));
  for (const t of twins) {
    if (!t.rows || !t.marks) probs.push(`could not inspect the #${t.twin} table: ${t.rows} row id(s), ${t.marks} mark id(s)`);
    else if (t.missing.length || t.extra.length || t.rows !== t.marks)
      probs.push(`the #${t.twin} twin table holds ${t.rows} rows for ${t.marks} plotted marks` +
        (t.missing.length ? `; missing ${t.missing.join(", ")}` : "") +
        (t.extra.length ? `; not plotted ${t.extra.join(", ")}` : ""));
  }
  if (twins.length) notes.push(`${twins.length} twin table(s) match their marks`);

  /* 6. EACH POINT ONCE, AND NO ANNOTATION LOST (fresh-access review and Codex, 1 November
     2026). A chart's svg exposes its children, so where every mark carries its own
     aria-label, drawn text that only repeats what is said already (an axis tick, or a label
     every word and number of which is in a mark's aria-label, the chart's description or
     its table view) is the same point read twice and must be aria-hidden. Drawn text that
     says something nothing else does ("Akron 6% under the nation (0.94×)") must NOT be
     hidden, or the annotation is gone for a screen-reader user. The rule is written out
     here, not imported from picviz.js, so the gate does not take the renderer's word. This
     reads structure, not a screen reader. A chart whose marks are not all labelled is
     listed, since there the drawn text may be the only name a point has. */
  const twice = await p.evaluate(() => {
    const outer = n => { let s = n.ownerSVGElement; while (s && s.ownerSVGElement) s = s.ownerSVGElement; return s; };
    const toks = s => String(s).toLowerCase().replace(/(\d),(?=\d)/g, "$1").match(/[a-z]+|\d+(?:\.\d+)?/g) || [];
    const groups = new Set([...document.querySelectorAll("[data-pv-mark]")]
      .map(m => m.closest("[data-pv-group]") || m.closest(".chart") || outer(m)).filter(Boolean));
    const out = {loud: [], lost: [], unlabelled: [], kept: 0};
    for (const g of groups) {
      const id = g.id || (g.querySelector("svg[id]") || {}).id || "(unnamed)";
      const marks = [...g.querySelectorAll("[data-pv-mark]")];
      if (!marks.every(m => m.getAttribute("aria-label"))) { out.unlabelled.push(id); continue; }
      const svgs = [...g.querySelectorAll("svg")].concat(g.matches("svg") ? [g] : []);
      const parts = marks.map(m => m.getAttribute("aria-label"));
      for (const v of svgs) {
        parts.push(v.getAttribute("aria-label") || "", ...[...v.children].filter(e => /^(title|desc)$/i.test(e.tagName)).map(e => e.textContent));
        if (v.id) document.querySelectorAll("details.pv-table").forEach(d => {
          if (d.dataset.pvTwin === v.id || d.dataset.pvFor === v.id) parts.push(d.textContent); });
      }
      const said = new Set(toks(parts.join(" ")));
      const known = k => said.has(k) || (/^[a-z]{3,}$/.test(k) && [...said].some(w => w.startsWith(k)));
      const loud = [], lost = [];
      for (const t of g.querySelectorAll("svg text")) {
        const words = toks(t.textContent);
        if (!words.length || t.closest("[data-pv-mark]")) continue;
        const repeat = t.classList.contains("pv-tick") || words.every(known);
        const hidden = !!t.closest("[aria-hidden=true]");
        if (repeat && !hidden) loud.push(t.textContent.trim());
        if (!repeat && hidden && t.getClientRects().length) lost.push(t.textContent.trim());
        if (!repeat && !hidden) out.kept++;
      }
      if (loud.length) out.loud.push(`chart #${id} announces ${loud.length} drawn label(s) beside its marks' own ` +
        `descriptions ("${loud[0].slice(0, 30)}")`);
      if (lost.length) out.lost.push(`chart #${id} hides ${lost.length} drawn annotation(s) that no mark, description ` +
        `or table carries ("${lost[0].slice(0, 40)}")`);
    }
    return out;
  });
  probs.push(...twice.loud, ...twice.lost);
  notes.push(`${twice.kept} unique chart annotation(s) left audible`);
  if (twice.unlabelled.length) notes.push(`drawn labels kept on ${twice.unlabelled.length} chart(s) with unlabelled marks (#${twice.unlabelled.join(", #")})`);

  /* 7. "SKIP THE CHART" LANDS PAST THE CHART. On atlas the map's bypass landed on the next
     chart's own bypass, so the reader heard "Skip the chart" twice (fresh-access review,
     1 November 2026). Each shown bypass is pressed; it must land on a stop that is outside
     its chart and is not another bypass. */
  const skips = await p.evaluate(() => {
    const out = [];
    [...document.querySelectorAll(".pv-skipchart")].filter(b => !b.hidden).forEach(b => {
      const host = b.parentElement.matches(".chart") ? b.parentElement : b.nextElementSibling;
      const name = (host && (host.id || (host.querySelector("svg[id]") || {}).id)) || "(unnamed)";
      b.focus(); b.click();
      const a = document.activeElement;
      if (a === b || a === document.body) out.push(`the "Skip the chart" before #${name} moves focus nowhere`);
      else if (a.classList.contains("pv-skipchart")) out.push(`the "Skip the chart" before #${name} lands on another chart's "Skip the chart"`);
      else if (host && host.contains(a)) out.push(`the "Skip the chart" before #${name} lands inside its own chart`);
    });
    return out;
  });
  probs.push(...skips);

  /* 8. THE HOUSE MARK BESIDE ITS OWN NAME. The masthead logo carried aria-label "Polymer
     Industry Cluster" next to a link reading the same, so every banner announced it twice. */
  if (await p.evaluate(() => [...document.querySelectorAll(".mast .pv-mark")].some(m => m.getAttribute("aria-hidden") !== "true")))
    probs.push("the masthead logo is announced beside the link that names it");

  /* 3. links with no accessible name */
  const links = await p.evaluate(() => {
    const out = {n: 0, blank: []};
    document.querySelectorAll("a[href]").forEach(a => {
      /* rendered: not inside a closed disclosure, which is laid out but neither drawn nor
         read out (checkVisibility knows that; getClientRects does not) */
      if (!a.checkVisibility() || a.closest("[aria-hidden=true]")) return;
      out.n++;
      const by = (a.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean)
        .map(i => (document.getElementById(i) || {}).textContent || "").join(" ");
      const name = by.trim() || (a.getAttribute("aria-label") || "").trim() || a.innerText.trim() ||
        [...a.querySelectorAll("img[alt], svg title")].map(x => x.alt || x.textContent).join(" ").trim() ||
        (a.getAttribute("title") || "").trim();
      if (!name) out.blank.push(a.getAttribute("href").slice(0, 60));
    });
    return out;
  });
  if (links.blank.length) probs.push(`${links.blank.length} link(s) with no accessible name: ${links.blank.slice(0, 3).join(", ")}`);
  notes.push(`${links.n} links named`);

  /* 4. controls whose result is not announced */
  const ctls = await p.evaluate(() => {
    const all = [...document.querySelectorAll(
      "input:not([type=hidden]), select, [role=group], [role=radiogroup], [role=toolbar]")];
    return all.map((c, i) => ({i, tag: c.tagName, type: c.type || c.getAttribute("role"),
      label: c.id || c.getAttribute("aria-label") || c.className || c.tagName,
      buttons: c.matches("input, select") ? 0 : c.querySelectorAll("button, [role=button]").length}))
      .filter(c => c.tag === "INPUT" || c.tag === "SELECT" || c.buttons);
  });
  await p.close();
  let quiet = 0, announced = 0;
  for (const c of ctls) {
    let r = null;
    for (const width of [1440, 390]) {
      const {p: q} = await open(name, width);
      const sel = await q.evaluate(i => {
        document.querySelectorAll("details").forEach(d => { d.open = true; });
        const c = [...document.querySelectorAll(
          "input:not([type=hidden]), select, [role=group], [role=radiogroup], [role=toolbar]")][i];
        if (!c || !c.getClientRects().length) return null;
        c.setAttribute("data-access", "1");
        return "[data-access]";
      }, c.i);
      if (!sel) { await q.close(); continue; }
      await q.waitForTimeout(150);
      await q.evaluate(FURN => {
        window.__changed = new Set();
        new MutationObserver(ms => ms.forEach(m => {
          const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
          if (!t || t.closest(FURN) || t.closest("[data-access]")) return;
          const added = m.type === "characterData" ? [m.target] : [...m.addedNodes];
          /* a table view redrawn whole is furniture too; the filter count inside one is not */
          if (added.some(n => (n.nodeType === 3 || !n.matches(FURN + ", details.pv-table")) &&
              n.textContent.trim()))
            window.__changed.add(t);
        })).observe(document.body, {subtree: true, childList: true, characterData: true});
      }, FURNITURE);
      try {
        if (c.tag === "SELECT") {
          const v = await q.$eval(sel, s => ([...s.options].find((o, i) => i > 0 && o.value) || {}).value);
          if (v) await q.selectOption(sel, v);
        } else if (c.tag === "INPUT") {
          if (c.type === "number") await q.fill(sel, "40");
          else { await q.focus(sel); await q.keyboard.type("yo", {delay: 40}); }
        } else {
          const btn = q.locator(`${sel} button, ${sel} [role=button]`).nth(c.buttons > 1 ? 1 : 0);
          try { await btn.click({timeout: 3000}); } catch { await btn.evaluate(n => n.click()); }
        }
        await q.waitForTimeout(500);
        r = await q.evaluate(([sel, LIVE]) => {
          const c = document.querySelector(sel);
          const refs = n => ["aria-describedby", "aria-controls"]
            .flatMap(a => (n.getAttribute(a) || "").split(/\s+/)).filter(Boolean)
            .map(id => document.getElementById(id)).filter(Boolean);
          const named = [c, ...c.querySelectorAll("button, [role=button], input")].flatMap(refs);
          const changed = [...window.__changed].filter(e => e.isConnected && e.getClientRects().length);
          const ok = changed.some(e => {
            const L = e.closest(LIVE);
            return L && !L.closest("[aria-hidden=true]") && named.some(R => R.contains(L) || L.contains(R));
          });
          return {changed: changed.map(e => "#" + (e.id || e.className || e.tagName)).slice(0, 3), ok};
        }, [sel, LIVE]);
        /* WHAT IT SAID MUST NOT OUTLIVE WHAT IT OPENED. funding-map's finder kept describing a
           closed panel as open after Escape (PR #44 review). Where Escape closes a dialog the
           control opened, the regions it names must not still hold the same words. */
        const dialogs = () => q.evaluate(() => [...document.querySelectorAll("[role=dialog]")]
          .filter(d => d.checkVisibility()).length);
        const said = () => q.evaluate(sel => {
          const c = document.querySelector(sel);
          return [c, ...c.querySelectorAll("button, [role=button], input")]
            .flatMap(n => (n.getAttribute("aria-describedby") || "").split(/\s+/)).filter(Boolean)
            .map(id => (document.getElementById(id) || {}).textContent || "").join(" ").trim();
        }, sel);
        const d0 = await dialogs(), s0 = await said();
        if (d0) {
          await q.keyboard.press("Escape");
          await q.waitForTimeout(400);
          if (await dialogs() < d0 && s0 && await said() === s0) r.stale = s0.slice(0, 60);
        }
      } catch (e) {
        r = {error: e.message.split("\n")[0]};
      }
      await q.close();
      /* A READER WHO TYPES AND TABS ON KEEPS THEIR PLACE. Peers settles its search for a beat
         before redrawing the scatter; a quick reader had already Tabbed onto a dot, and the
         redraw dropped them on <body> (PR #44 review). Type, Tab twice at once, wait. */
      if (r && !r.error && c.tag === "INPUT" && c.type !== "number") {
        const {p: f} = await open(name, width);
        const fsel = await f.evaluate(i => {
          document.querySelectorAll("details").forEach(d => { d.open = true; });
          const c = [...document.querySelectorAll(
            "input:not([type=hidden]), select, [role=group], [role=radiogroup], [role=toolbar]")][i];
          c.setAttribute("data-access", "1");
          return "[data-access]";
        }, c.i);
        await f.waitForTimeout(150);
        await f.focus(fsel);
        await f.keyboard.type("yo", {delay: 40});
        await f.keyboard.press("Tab");
        await f.keyboard.press("Tab");
        await f.waitForTimeout(700);
        r.dropped = await f.evaluate(() => document.activeElement === document.body);
        await f.close();
      }
      break;
    }
    if (!r) probs.push(`could not inspect control ${c.label}: rendered at neither 1440 nor 390px`);
    else if (r.error) probs.push(`could not inspect control ${c.label}: ${r.error}`);
    else if (r.stale) probs.push(`control ${c.label} still says "${r.stale}" after Escape closed what it opened`);
    else if (r.dropped) probs.push(`typing in ${c.label} and Tabbing on drops focus to <body> when the result redraws`);
    else if (!r.changed.length) quiet++;
    else if (!r.ok) probs.push(`control ${c.label} rewrites ${r.changed.join(", ")} and no live region it names says so`);
    else announced++;
  }
  if (ctls.length) notes.push(`${announced} control(s) announce their result, ${quiet} change only their chart`);

  /* 5. A PRESSED TOGGLE AND A CLOSED PANEL HAND FOCUS BACK. Added 5 October 2026: on
     chain, pressing a stage or a county redrew the ribbon and the map, which replaced the
     node that had focus and dropped a keyboard reader on <body>; on timeline, closing an
     event's detail panel hid the close button that held focus and left the reader on
     <body>. Every rendered toggle ([aria-pressed]), the first of each group at each width,
     is pressed with Enter and must still hold focus afterwards (the same control where it
     carries a data-focuskey). Every chart's Tab stop is pressed with Enter; where that
     opens a visible [role=dialog], it is closed once with Escape and once with its own
     close button, and focus must come back to a mark with the opener's aria-label. */
  let toggles = 0, dialogs = 0;
  for (const width of [1440, 390]) {
    /* one fresh page per toggle: a press redraws other groups too (a stage press redraws
       chain's map), so a node marked before the first press may be gone by the second */
    const mark = () => {
      const seen = new Set(); let i = 0;
      document.querySelectorAll("[aria-pressed]").forEach(t => {
        if (!t.checkVisibility() || t.closest("[aria-hidden=true]")) return;
        const g = t.closest("[data-pv-group], svg, [role=group], [role=toolbar]") || t.parentElement;
        if (seen.has(g)) return;
        seen.add(g); t.setAttribute("data-access-t", String(i++));
      });
      return i;
    };
    const {p: k0} = await open(name, width);
    const n = await k0.evaluate(mark);
    await k0.close();
    for (let i = 0; i < n; i++) {
      const {p: k} = await open(name, width);
      const sel = `[data-access-t="${i}"]`;
      try {
        const before = await k.evaluate(([mark, sel]) => {
          eval(mark)();
          const t = document.querySelector(sel);
          if (!t) return null;
          t.focus();
          return {key: t.getAttribute("data-focuskey"),
            label: t.getAttribute("aria-label") || t.textContent.trim().slice(0, 40)};
        }, [mark.toString(), sel]);
        if (!before) throw new Error("the toggle was not rendered on reload");
        await k.keyboard.press("Enter");
        await k.waitForTimeout(400);
        const after = await k.evaluate(() => {
          const a = document.activeElement;
          return {body: !a || a === document.body, key: a && a.getAttribute && a.getAttribute("data-focuskey")};
        });
        toggles++;
        if (after.body) probs.push(`${width}: pressing ${before.label} drops focus to <body>`);
        else if (before.key && after.key !== before.key)
          probs.push(`${width}: pressing ${before.label} moves focus to ${after.key || "another element"}`);
      } catch (e) {
        probs.push(`${width}: could not inspect toggle ${i + 1} of ${n}: ${e.message.split("\n")[0]}`);
      }
      await k.close();
    }

    /* Only a page that renders a [role=dialog] at all is walked, one fresh page per chart
       stop and closing method, since pressing a stop that toggles a filter redraws it. */
    const {p: d0} = await open(name, width);
    const markStops = () => {
      let i = 0;
      document.querySelectorAll("[data-pv-group], .chart").forEach(g => {
        const m = g.querySelector("[data-pv-mark][tabindex='0'], [tabindex='0'][aria-label]");
        if (m && !m.hasAttribute("data-access-d") && m.checkVisibility() && !m.closest("[aria-hidden=true]"))
          m.setAttribute("data-access-d", String(i++));
      });
      return i;
    };
    const stops = await d0.evaluate(() => document.querySelector("[role=dialog]")) === null ? 0
      : await d0.evaluate(markStops);
    await d0.close();
    for (let i = 0; i < stops; i++) for (const how of ["Escape", "close button"]) {
      const {p: d} = await open(name, width);
      const sel = `[data-access-d="${i}"]`;
      const open1 = () => d.evaluate(() => [...document.querySelectorAll("[role=dialog]")].some(x => x.checkVisibility()));
      try {
        /* mark, read and focus in one step: funding-map redraws its chart once more after
           load, so a node marked in one call can be gone by the next */
        const label = await d.evaluate(([mark, sel]) => {
          eval(mark)();
          const m = document.querySelector(sel);
          if (!m) return null;
          m.focus();
          return m.getAttribute("aria-label");
        }, [markStops.toString(), sel]);
        if (label === null) throw new Error("the chart stop was not rendered on reload");
        await d.keyboard.press("Enter");
        await d.waitForTimeout(400);
        if (await open1()) {
          dialogs++;
          let closed = true;
          if (how === "Escape") await d.keyboard.press("Escape");
          else {
            closed = await d.evaluate(() => {
              const dlg = [...document.querySelectorAll("[role=dialog]")].find(x => x.checkVisibility());
              const c = dlg && dlg.querySelector("button[aria-label^=Close]");
              if (c) c.focus();
              return !!c;
            });
            if (!closed) probs.push(`${width}: the panel "${label}" opens has no close button to press`);
            else await d.keyboard.press("Enter");
          }
          if (closed) {
            await d.waitForTimeout(400);
            const back = await d.evaluate(() => {
              const a = document.activeElement;
              return a && a !== document.body ? a.getAttribute("aria-label") : null;
            });
            if (await open1()) probs.push(`${width}: ${how} did not close the panel "${label}" opened`);
            else if (back !== label)
              probs.push(`${width}: closing the panel with ${how} leaves focus on ${back ? `"${back.slice(0, 40)}"` : "<body>"}, not the mark that opened it`);
          }
        }
      } catch (e) {
        probs.push(`${width}: could not inspect chart stop ${i + 1} of ${stops}: ${e.message.split("\n")[0]}`);
      }
      await d.close();
    }
  }
  notes.push(`${toggles} toggle press(es) and ${dialogs} panel close(s) keep focus`);
  if (errors.length) probs.push(`page error: ${errors[0]}`);

  if (probs.length) bad++;
  console.log(`${name.padEnd(18)} ${probs.length ? "FAIL  " + probs.join("; ") : "PASS  " + notes.join(", ")}`);
}

/* 5. the 404 page, served as GitHub Pages serves it: from the repository root, under the
   project path, with 404.html as the body of any address that has no file. */
if (want404) {
  const BASE = "/evidence-room";
  const MIME = {".html": "text/html", ".css": "text/css", ".js": "text/javascript",
    ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml"};
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    try {
      if (!path.startsWith(BASE + "/")) throw new Error("outside the site");
      let file = resolve(ROOT, "." + path.slice(BASE.length));
      if (!file.startsWith(ROOT + "/")) throw new Error("outside the repo");
      if ((await stat(file)).isDirectory()) file = join(file, "index.html");
      const body = await readFile(file);
      res.writeHead(200, {"Content-Type": MIME[extname(file)] || "application/octet-stream"});
      res.end(body);
    } catch {
      res.writeHead(404, {"Content-Type": "text/html"});
      res.end(existsSync(join(ROOT, "404.html")) ? await readFile(join(ROOT, "404.html")) : "");
    }
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const probs = [];
  try {
    const p = await b.newPage({viewport: {width: 1440, height: 900}});
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    p.on("console", m => m.type() === "error" && !/404/.test(m.text()) && errors.push(m.text()));
    const resp = await p.goto(`${origin}${BASE}/no/such/page/`);
    await p.waitForTimeout(600);
    const r = await p.evaluate(() => ({
      mast: getComputedStyle(document.querySelector(".mast") || document.body).backgroundColor,
      sheet: [...document.styleSheets].some(x => /\/_shared\/pic-viz\.css$/.test(x.href || "") && x.cssRules.length > 0),
      mark: !!document.querySelector(".pv-mark"),
      links: [...document.querySelectorAll("a[href]")].map(a => a.href),
      here: location.href.split("#")[0],
      ids: [...document.querySelectorAll("[id]")].map(e => e.id)}));
    if (resp.status() !== 404) probs.push(`a missing address answered ${resp.status()}, not 404`);
    /* The shared sheet itself must load, and the masthead must be the template's white one
       (DECISIONS.md, 9 December 2026): an inline fallback colour, or a dark ground under
       the template's dark ink, passed a test that only asked for an opaque masthead. */
    if (!r.sheet) probs.push("the site stylesheet did not load (_shared/pic-viz.css has no rules)");
    if (r.mast !== "rgb(255, 255, 255)") probs.push(`the masthead is not the template's white one (${r.mast})`);
    if (!r.mark) probs.push("the shared script did not load (no masthead mark)");
    const home = `${origin}${BASE}/index/`;
    if (!r.links.includes(home)) probs.push("no link to the index");
    if (!r.links.includes(home + "#alltitle")) probs.push("no link to the story list (#alltitle)");
    for (const href of new Set(r.links.filter(h => h.startsWith(origin)))) {
      const [url, frag] = href.split("#");
      if (url === r.here) {                       // the skip link: a fragment of this page
        if (frag && !r.ids.includes(frag)) probs.push(`#${frag}: no such element on the 404 page`);
        continue;
      }
      const got = await fetch(url);
      if (got.status !== 200) { probs.push(`${href.slice(origin.length)} answers ${got.status}`); continue; }
      if (frag && !(await got.text()).includes(`id="${frag}"`))
        probs.push(`${href.slice(origin.length)}: no element with id "${frag}" there`);
    }
    if (errors.length) probs.push(`page error: ${errors[0]}`);
    await p.close();
  } catch (e) {
    probs.push(`could not inspect: ${e.message.split("\n")[0]}`);
  } finally {
    server.close();
  }
  if (probs.length) bad++;
  console.log(`${"404".padEnd(18)} ${probs.length ? "FAIL  " + probs.join("; ")
    : "PASS  a missing address renders the site 404, linked to the index and its story list"}`);
}

await b.close();
const n = pages.length + (want404 ? 1 : 0);
console.log(bad ? `\n${bad} of ${n} page(s) put a keyboard or screen-reader reader in the way`
  : `\nall ${n} page(s): one Tab stop per chart, complete twin tables, named links, announced results`);
process.exit(bad ? 1 : 0);
