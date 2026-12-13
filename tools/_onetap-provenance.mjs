import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {compileFunction} from "node:vm";
import {gotoReady} from "./_ready.mjs";

// shortcut: read the private tokenizer and rendering inputs until numbers.mjs exports them.
export function sourceReaders(file) {
  const source = readFileSync(file, "utf8");
  const body = source.match(/^function pageText\(\) \{[\s\S]+?^\}/m)?.[0];
  const parser = source.match(/^const UNITS = [\s\S]+?^export function numbers\(text\) \{[\s\S]+?^\}/m)?.[0];
  const join = '  return parts.join("\\n");';
  assert(body?.includes(join) && parser?.includes("    out.set(key,"), "numbers.mjs extraction boundaries changed");
  const evidence = body.replace(join, String.raw`
  const cells = [...document.querySelectorAll("main table td, main table th, footer table td, footer table th")]
    .filter(e => e.checkVisibility({visibilityProperty: true, opacityProperty: true}))
    .map(e => e.innerText.trim().replace(/\s+/g, " "));
  const graphics = [...document.querySelectorAll("main svg text, main svg title, main svg desc, footer svg text, body [alt]")]
    .map(e => {
      const chart = e.closest("svg");
      const label = e.getAttribute("alt") ?? e.textContent;
      const matrixMark = chart?.id === "matrix" && e.localName === "text" && /^\d+$/.test(label.trim())
        ? e.nextElementSibling?.getAttribute("aria-label") : null;
      return {label, chart: chart?.id || "", matrixMark, alt: e.hasAttribute("alt")};
    });
  return {text: parts.join("\n"), cells, graphics};`);
  return {
    pageText: compileFunction(evidence + "\nreturn pageText;")(),
    rawNumbers: compileFunction(parser.replace("export function numbers(text)", "function numbers(text, record)")
      .replace("    out.set(key,", "    record(key, Math.max(0, dec.length - 1), m.index + before.length); out.set(key,")
      + "\nreturn numbers;")()
  };
}

export async function printEvidence(browser, widths, url, readers) {
  const precision = {}, contexts = new Map(), tableText = new Set();
  const sha = createHash("sha256");
  const segmenter = new Intl.Segmenter("en", {granularity: "sentence"});
  for (const [width, height] of widths) {
    const tab = await browser.newPage({viewport: {width, height}});
    try {
      await gotoReady(tab, url);
      const {text, cells, graphics} = await tab.evaluate(readers.pageText);
      for (const cell of cells) {
        if (readers.rawNumbers(cell, () => {}).size) tableText.add(cell);
      }
      sha.update(text);
      const segments = [...segmenter.segment(text)];
      let current = 0;
      readers.rawNumbers(text, (key, places, offset) => {
        precision[key] = Math.max(precision[key] ?? 0, places);
        if (!contexts.has(key)) contexts.set(key, new Set());
        while (current + 1 < segments.length && segments[current + 1].index <= offset) current++;
        const sentence = segments[current].segment.trim().replace(/\s+/g, " ");
        if (sentence) contexts.get(key).add(sentence);
      });
      for (const {label, chart, matrixMark, alt} of graphics) {
        const clean = label.trim().replace(/\s+/g, " ");
        readers.rawNumbers(clean, key => {
          if (contexts.has(key)) contexts.get(key).add(
            (alt ? "Alt text" : chart ? "Chart #" + chart : "Chart") + " · " + clean +
            (matrixMark ? " (" + matrixMark + ")" : ""));
        });
      }
    } finally { await tab.close(); }
  }
  return {precision, contexts, tableText: [...tableText].sort(), textHash: sha.digest("hex")};
}

// Run in Chromium, after the same readiness check and opening the same folds as numbers.mjs.
function snapshot({base, page}) {
  const id = e => e.id && !e.closest(".pv-tools") ? "#" + CSS.escape(e.id) : "";
  const selector = e => {
    if (id(e)) return id(e);
    const parent = e.parentElement;
    const peers = parent ? [...parent.children].filter(n => n.localName === e.localName) : [e];
    const step = e.localName + (peers.length === 1 ? "" : ":nth-of-type(" + (peers.indexOf(e) + 1) + ")");
    return parent ? selector(parent) + " > " + step : step;
  };
  const shown = e => e.checkVisibility({visibilityProperty: true, opacityProperty: true});
  const figure = "figure,svg,canvas,map,iframe,object,embed,[role=figure],main img,[data-map],[role=img]";
  const control = "select,button,input,textarea,[role=tab],[role=tablist],[role=slider],[role=switch]," +
    "[role=checkbox],[role=radio],[role=combobox],[role=spinbutton],[role=button],[aria-pressed],[aria-controls],.pv-sortable";
  const download = "a[download],a[href],button,input[type=button],[role=button]";
  const items = [], tables = [], downloads = [], issues = [];
  for (const e of document.querySelectorAll(figure + "," + control)) {
    if (e.closest("svg") && e.localName !== "svg" && !e.matches(control)) continue;
    if (e.localName === "input" && e.type === "hidden") continue;
    const node = selector(e);
    const map = e.localName === "map" || e.hasAttribute("data-map") || e.localName === "svg" &&
      /\bmap\b/i.test([e.id, e.getAttribute("aria-label"), e.querySelector("title")?.textContent].join(" "));
    if (map && !base && !shown(e)) continue;
    const kind = map ? "map" : e.matches(control) ? "control" : e.localName === "canvas" ? "canvas" : "figure";
    const reason = {
      map: "Geography, marks and interactive states are outside the number dump.",
      control: "The number dump reads the initial state only.",
      figure: "The number dump reads text labels, not marks, graphics or tooltips.",
      canvas: "The number dump cannot read canvas pixels."
    }[kind];
    const item = {selector: node, kind, reason};
    if (base && page === "atlas" && node === "#map") {
      item.rawRecords = [...e.querySelectorAll("circle[aria-label], path[aria-label]")].map(mark => {
        mark.dispatchEvent(new FocusEvent("focus"));
        const tip = document.querySelector(".pv-tip.on");
        const record = tip ? [...tip.childNodes].reduce((lines, n) => {
          if (n.nodeName === "BR") lines.push("");
          else lines[lines.length - 1] += n.textContent;
          return lines;
        }, [""]) : [];
        mark.dispatchEvent(new FocusEvent("blur"));
        return record.map(s => s.trim());
      });
    }
    items.push(item);
  }
  if (!base) {
    for (const table of document.querySelectorAll("main table, footer table")) {
      if (!shown(table)) continue;
      const file = selector(table);
      const headers = table.tHead ? [...table.tHead.rows].flatMap(tr => [...tr.cells].flatMap(
        th => Array(th.colSpan).fill(th.innerText.trim()))) : [];
      const rows = [...table.rows].filter(tr => !tr.closest("thead"));
      if (table.closest(".pv-short") || rows.some(row => !shown(row)))
        issues.push(file + ": visible table has rows that were not exposed");
      for (const [index, row] of rows.entries()) {
        if (!shown(row)) continue;
        tables.push({file, row: index + 1, headers, values: [...row.cells].map(cell => shown(cell) ? cell.innerText.trim() : "")});
      }
    }
    for (const e of document.querySelectorAll(download)) {
      const label = [e.innerText, e.value, e.getAttribute("aria-label"), e.title].filter(Boolean).join(" ");
      const href = e.getAttribute("href") || "";
      if (shown(e) && (e.hasAttribute("download") || /\.csv(?:$|[?#])/i.test(href) ||
          /\bcsv\b|\bdownload\b/i.test(label))) downloads.push(selector(e));
    }
  }
  return {items, tables, downloads, issues};
}

function mapRecords(raw, selector) {
  if (!raw?.length) throw new Error(selector + ": no rendered map tooltips");
  return raw.map(([name, place, programs, awards, status]) => {
    if (!name || !place || !programs) throw new Error(selector + ": a mark did not yield a tooltip");
    if (/absent from this selected census/.test(programs)) return {name, outside: true};
    const [, city, state] = place.match(/^(.*), ([A-Z]{2})$/) || [];
    const [, count] = programs.match(/^(\d+) programs?/) || [];
    const [, total, years] = awards?.match(/^([\d,]+) completions,\s*(.+)$/) || [];
    const active = status?.match(/^(\d+) still conferring/)?.[1] || "";
    if (!city || !count || !years || (!active && !/^no polymer-coded award/.test(status || "")))
      throw new Error(selector + ": unrecognized map tooltip for " + name);
    return {name, city, state, programs: count, awards: total.replaceAll(",", ""),
      years: years.match(/\d{4}/g), active};
  });
}

async function openFolds(tab) {
  await tab.evaluate(() => {
    document.querySelectorAll("details").forEach(d => { d.open = true; });
    document.querySelectorAll(".pv-made[hidden]").forEach(e => { e.hidden = false; });
  });
  await tab.evaluate(() => window.__evidenceReady.wait(10000));
  // Keep the locator stable when each click changes aria-expanded.
  for (const e of await tab.locator("button.pv-more-rows").all()) {
    if (await e.isVisible() && await e.getAttribute("aria-expanded") === "false")
      await e.click({timeout: 3000});
  }
}

export async function inspectPage(browser, widths, url, page, {base}) {
  const view = {items: [], tables: [], downloads: [], issues: []};
  const items = new Map();
  for (const [width, height] of widths) {
    const tab = await browser.newPage({viewport: {width, height}, acceptDownloads: true});
    try {
      await gotoReady(tab, url);
      await openFolds(tab);
      const current = await tab.evaluate(snapshot, {base, page});
      for (const {rawRecords, ...item} of current.items) {
        if (!items.has(item.selector)) items.set(item.selector, {...item, widths: []});
        const seen = items.get(item.selector);
        seen.widths.push(width);
        if (rawRecords) {
          const records = mapRecords(rawRecords, item.selector);
          if (seen.records && JSON.stringify(records) !== JSON.stringify(seen.records))
            view.issues.push(item.selector + ": map records differ by viewport");
          seen.records = records;
        }
      }
      view.tables.push(...current.tables.map(r => ({...r, width})));
      view.issues.push(...current.issues.map(issue => width + " px " + issue));
      for (const selector of current.downloads) {
        try {
          const [download] = await Promise.all([
            tab.waitForEvent("download", {timeout: 3500}), tab.locator(selector).click({timeout: 3000})
          ]);
          const file = download.suggestedFilename();
          const text = /\.csv$/i.test(file) ? await readFile(await download.path(), "utf8") : "";
          view.downloads.push({selector, width, file, text});
        } catch (error) {
          view.issues.push(width + " px " + selector + ": no readable download (" + error.message.split("\n")[0] + ")");
        }
        if (tab.url() !== url) {
          await gotoReady(tab, url);
          await openFolds(tab);
        }
      }
    } finally { await tab.close(); }
  }
  view.items = [...items.values()];
  return view;
}
