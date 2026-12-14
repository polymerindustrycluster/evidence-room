/* ONE-TAP REVIEW GATE
 *
 *   node tools/onetap.mjs <page> --base <git-ref> [--head <checkout>] [--out <dir>]
 *   node tools/onetap.mjs --selftest
 *
 * Run before fact-check from a clean, committed checkout with Node, Python and
 * Playwright Chromium installed. The tool builds both revisions in scratch
 * checkouts. Reports go in dist/onetap/ unless --out names another directory.
 * The default withdrawal list is _data/withdrawn/<page>.tsv in the tool's
 * checkout. Each row cites a dated heading in the head revision's DECISIONS.md.
 * Use --withdrawn <TSV> to supply a different list.
 *
 * By default the report lists controls and graphics the baseline dump cannot read
 * as UNREAD. To audit against a reviewed list, pass --unread <TSV> with columns
 * selector and reason. An unknown selector then fails the gate.
 * Weak matches need a reader to check the claim. The gate proves no number left
 * the page within what it reads. It cannot see a wrong cell a rewrite adds.
 * Exit 0 passes, 1 fails or could not inspect, and 2 means bad usage.
 */
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync} from "node:fs";
import {delimiter, dirname, join, resolve} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {tmpdir} from "node:os";
import {parseArgs} from "node:util";
import {launch} from "./_browser.mjs";
import {isMain} from "./_page-runner.mjs";
import {serveFolder} from "./_serve-folder.mjs";
import {inspectPage, printEvidence, sourceReaders} from "./_onetap-provenance.mjs";

const tools = dirname(fileURLToPath(import.meta.url));
const read = path => readFileSync(path, "utf8");
const json = path => JSON.parse(read(path));
const write = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
const hash = text => createHash("sha256").update(text).digest("hex");
const safePage = page => /^[a-z0-9-]+$/.test(page || "");
const usage = "Usage: node tools/onetap.mjs <page> --base <ref> [--head <checkout>] " +
  "[--withdrawn <TSV>] [--unread <TSV>] [--out <dir>]";

function run(cwd, command, args, env = process.env) {
  const r = spawnSync(command, args, {cwd, env, encoding: "utf8"});
  if (r.error || r.status !== 0) throw new Error([command, ...args].join(" ") + ": " +
    (r.error ?? ((r.stderr || "") + (r.stdout || "")).trim()));
  return r.stdout.trim();
}

function dump(dir, page) {
  const manifest = json(join(dir, "MANIFEST.json"));
  const body = read(join(dir, page + ".json"));
  const data = JSON.parse(body);
  assert.equal(hash(body), manifest.pages[page]?.sha256, "number dump SHA-256 for " + page);
  assert.equal(data.commit, manifest.commit);
  assert.equal(data.page, page);
  assert.equal(Object.keys(data.numbers).length, manifest.pages[page].numbers);
  return data;
}

function tsv(path, headings) {
  const [header, ...lines] = read(path).trimEnd().split(/\r?\n/);
  assert.equal(header, headings.join("\t"), path + " header");
  return lines.map(line => {
    const fields = line.split("\t");
    assert(fields.length === headings.length && fields.every(v => v.trim()), path + " invalid row: " + line);
    return fields;
  });
}

// A listed number must be on the base's page or on the recorded page the list was written against.
function withdrawals(page, path, decisionsFile, base, recorded = () => []) {
  const allowed = new Map();
  let seen;
  const known = token => Object.hasOwn(base.numbers, token) || (seen ??= new Set(recorded())).has(token);
  const defaultList = join(tools, "..", "_data", "withdrawn", page + ".tsv");
  const list = path ?? (existsSync(defaultList) ? defaultList : undefined);
  if (!list) return allowed;
  const decisions = read(decisionsFile);
  const headings = new Set(decisions.split(/\r?\n/).filter(l => /^## \d{4}-\d{2}-\d{2}\s/.test(l)));
  for (const [token, reason, heading] of tsv(list, ["token", "reason", "decision"])) {
    assert(tokenPattern.test(token) && !allowed.has(token) && known(token),
      "bad withdrawn token: " + token);
    const exact = heading.startsWith("## ") ? heading : "## " + heading;
    assert(headings.has(exact), "withdrawal heading missing in head DECISIONS.md: " + exact);
    allowed.set(token, reason + " (" + exact.slice(3) + ")");
  }
  return allowed;
}

// CSV records retain physical line numbers, including notes and quoted newlines.
function csv(text, file) {
  const records = [];
  let fields = [], field = "", state = "start", line = 1, start = 1;
  for (const char of text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")) {
    if (state === "quoted") {
      if (char === '"') state = "closed";
      else field += char;
    } else if (char === '"' && state === "closed") {
      field += '"';
      state = "quoted";
    } else if (char === '"' && state === "start") {
      state = "quoted";
    } else if (char === "," || char === "\n") {
      fields.push(field);
      field = "";
      state = "start";
      if (char === "\n") {
        records.push({line: start, fields});
        fields = [];
        start = line + 1;
      }
    } else {
      assert(char !== '"' && state !== "closed", file + ": invalid CSV quoting at line " + line);
      field += char;
      state = "unquoted";
    }
    if (char === "\n") line++;
  }
  assert(state !== "quoted", file + ": unterminated quote");
  if (fields.length || state !== "start") records.push({line: start, fields: [...fields, field]});
  const nonempty = records.filter(r => r.fields.some(v => v.trim()));
  while (nonempty[0]?.fields[0].trimStart().startsWith("#")) nonempty.shift();
  const headers = nonempty.shift()?.fields;
  assert(headers?.length && headers.every(v => v.trim()), file + ": missing CSV headers");
  assert(nonempty.length, file + ": no CSV data rows");
  return nonempty.map(r => {
    assert.equal(r.fields.length, headers.length, file + ": wrong field count at line " + r.line);
    return {row: r.line, values: r.fields, headers};
  });
}

const tokenPattern = /^(−?)(\$?)(\d+)(?:\.(\d+))?(%|pt|bn|m|k|x)?$/;
const amountPattern = /^[+−–-]?\$?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:\s?(?:%|percent|per cent|percentage points?|points?|pts?|billion|bn|million|m|thousand|k|x|×))?$/i;
const scales = {bn: 1e9, m: 1e6, k: 1e3};
function amount(token) {
  const [, sign, currency, int, decimals = "", unit = ""] = token.match(tokenPattern) || [];
  if (!int) return null;
  return {value: Number(sign ? "-" + int + "." + decimals : int + "." + decimals), currency, unit, places: decimals.length};
}
function unitOf(label) {
  if (/percentage points?|\bpoints?\b|\bpts?\b/i.test(label)) return "pt";
  if (/%|\bpercent\b|\bper cent\b/i.test(label)) return "%";
  if (/\bbillions?\b|\bbn\b/i.test(label)) return "bn";
  if (/\bmillions?\b/i.test(label)) return "m";
  if (/\bthousands?\b/i.test(label)) return "k";
  return "";
}

function candidates(rows, numbers, isCsv, baseCells = new Set()) {
  return rows.flatMap(({file, width, row, values, headers}) => values.flatMap((value, i) => {
    const column = headers[i] || "column " + (i + 1);
    const context = column + (/^(value|amount|figure)$/i.test(column.trim()) ? " " + values[0] : "");
    const inferred = unitOf(context);
    const cell = value.trim().replace(/^\+/, "");
    const verbatim = isCsv && !amountPattern.test(cell);
    if (verbatim && !baseCells.has(value.trim().replace(/\s+/g, " "))) return [];
    const keys = [...numbers(cell).keys()];
    return keys.map(key => {
      const n = amount(key);
      if (!n) return null;
      if (!n.unit) n.unit = inferred;
      if (!n.currency && /\$|\bdollars?\b|\bUSD\b/i.test(context)) n.currency = "$";
      return {n, key, file, width, row, column, index: i + 1, cell: value, verbatim};
    }).filter(Boolean);
  }));
}

function matches(token, location, isCsv, places) {
  if (location.verbatim) return token === location.key;
  const wanted = amount(token), found = location.n;
  wanted.places = places ?? wanted.places;
  if (!isCsv && token === location.key) return true;
  if (!isCsv && ((wanted.currency !== found.currency) ||
      (wanted.unit !== found.unit && !(scales[wanted.unit] && !found.unit)))) return false;
  if (found.currency && found.currency !== wanted.currency) return false;
  if (found.unit && found.unit !== wanted.unit && !(scales[found.unit] && scales[wanted.unit])) return false;
  let value = found.value;
  if (wanted.unit !== found.unit) value *= (scales[found.unit] || 1) / (scales[wanted.unit] || 1);
  // Compare both natural-unit cells and unlabeled cells already in the displayed scale.
  const equal = v => wanted.places || wanted.unit || wanted.currency
    ? (v < 0) === (wanted.value < 0) &&
      Number(Math.abs(v).toFixed(wanted.places)) === Math.abs(wanted.value)
    : v === wanted.value;
  return equal(value) || (isCsv && !found.unit && Boolean(scales[wanted.unit]) && equal(found.value));
}

export function result(base, head, observed, approved, accepted, view, numbers, evidence) {
  const unread = observed.items.map(item => {
    const reason = approved.get(item.selector);
    return {...item, reason: reason || item.reason, status: reason ? "UNREAD" : "UNLISTED"};
  });
  const tables = candidates(view.tables, numbers, false);
  const issues = [...view.issues];
  const csvRows = view.downloads.filter(d => /\.csv$/i.test(d.file)).flatMap(d => {
    try { return csv(d.text, d.file).map(r => ({...r, file: d.file, width: d.width})); }
    catch (error) { issues.push(d.width + " px " + d.selector + ": " + error.message); return []; }
  });
  const downloads = candidates(csvRows, numbers, true, new Set(evidence.tableText));
  const dropped = Object.keys(base.numbers).filter(token => !Object.hasOwn(head.numbers, token)).map(token => {
    let hits = tables.filter(location => matches(token, location, false, observed.precision[token]));
    let status = "TABLE";
    if (!hits.length) {
      hits = downloads.filter(location => matches(token, location, true, observed.precision[token]));
      status = "CSV";
    }
    if (hits.length) {
      const weak = /^−?(?:\d{1,2}|\d\.\d)$/.test(token);
      return {token, status: weak ? "WEAK" : status, hits, medium: status, context: weak ? evidence.contexts[token] : []};
    }
    if (accepted.has(token)) return {token, status: "WITHDRAWN", note: accepted.get(token)};
    return {token, status: "MISSING", context: evidence.contexts[token]};
  });
  for (const d of dropped) {
    if ((d.status === "MISSING" || d.status === "WEAK") && !d.context?.length)
      issues.push("No baseline text for " + d.token);
  }
  const maps = observed.items.filter(item => item.kind === "map").map(map => {
    const present = view.items.find(item => item.kind === "map" && item.selector === map.selector);
    if (present && map.widths.every(w => present.widths.includes(w)))
      return {selector: map.selector, note: "Map still renders at " + present.widths.join(", ") + " px."};
    if (!map.records?.length) return {selector: map.selector, note: "Map removed; no readable baseline records. Coverage unverified.", fail: true};
    const absent = map.widths.filter(w => !present?.widths.includes(w));
    const counts = {table: 0, csv: 0};
    const missing = [];
    for (const width of absent) {
      for (const record of map.records) {
        const sameRecord = row => row.width === width && recordMatches(record, row.headers, row.values, numbers);
        if (view.tables.some(sameRecord)) counts.table++;
        else if (csvRows.some(sameRecord)) counts.csv++;
        else missing.push({...record, width});
      }
    }
    return {selector: map.selector, note: "Map absent at " + absent.join(", ") + " px; " + counts.table +
      " matches in tables, " + counts.csv + " in CSV, " + missing.length + " missing across " +
      map.records.length + " map records checked at each absent width.", fail: missing.length > 0, missing};
  });
  const counts = Object.fromEntries(["TABLE", "CSV", "WITHDRAWN", "MISSING", "WEAK"].map(s =>
    [s, dropped.filter(d => d.status === s).length]));
  const gone = [...accepted.keys()].filter(token => !Object.hasOwn(base.numbers, token)).length;
  return {dropped, unread, maps, issues, counts, listed: accepted.size, gone,
    failed: Boolean(counts.MISSING || issues.length || unread.some(r => r.status === "UNLISTED") || maps.some(m => m.fail))};
}

function recordMatches(record, headers, values, numbers) {
  const fold = s => s.toLowerCase().trim().normalize("NFKC");
  const field = pattern => values.filter((_, i) => pattern.test(headers[i] || ""));
  const byName = field(/institution|school|^name$/i).some(v => fold(v) === fold(record.name));
  if (!byName) return false;
  const has = (pattern, token) => field(pattern).some(v => numbers(v).has(token));
  const hasText = (pattern, expected) => field(pattern).some(v => fold(v).includes(fold(expected)));
  if (record.outside) return hasText(/status|note|coverage/i, "absent from this");
  const status = field(/2023|status|active/i);
  const active = record.active ? status.some(v => /\byes\b|still conferring/i.test(v) && numbers(v).has(record.active))
    || has(/active.programs|programs.*2023/i, record.active) : status.some(v => /\bno\b|not conferring/i.test(v));
  return has(/^programs$|program count|number of programs/i, record.programs) &&
    has(/completions|total.awards/i, record.awards) &&
    record.years.every(t => has(/years|first.year|last.year/i, t)) &&
    hasText(/city/i, record.city) && field(/state/i).some(v =>
      new RegExp("^(?:" + record.state + ")(?:\\s|$)|\\(" + record.state + "\\)", "i").test(v.trim())) && active;
}

function report(dir, {base, head, observed, seconds, view}, r) {
  mkdirSync(dir, {recursive: true});
  const esc = value => String(value ?? "").replace(/[\r\n\t]+/g, " ");
  const line = values => values.map(esc).join("\t");
  const mdText = value => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/[\[\]*_`]/g, char => "\\" + char);
  const contexts = d => (d.context || []).map(text => "  - " + mdText(text));
  const baseText = d => d.context?.join(" | ") || "";
  const md = [
    "# One-tap check for " + base.page, "",
    "Base " + base.commit + " · Head " + head.commit + " · " + seconds + " s", "",
    "**" + (r.failed ? "FAIL" : "PASS") + "** · " + r.dropped.length + " dropped = " +
      Object.entries(r.counts).map(([key, n]) => n + " " + key).join(" + "), "",
    "Inspected " + view.tables.length + " rendered table rows across both widths and captured " +
      view.downloads.length + " downloads (" + view.downloads.filter(d => /\.csv$/i.test(d.file)).length + " CSV captures).", "",
    "Baseline print precision recovered for " + Object.keys(observed.precision).length + "/" +
      Object.keys(base.numbers).length + " tokens. " + (observed.exactText ? "The rendered baseline text hash matched." :
        "The rendered baseline text hash differed. Tokens absent from the rerender use the dump's normalized precision."), "",
    ...(r.listed ? [r.listed + " withdrawal entries; " + r.gone + " name a number this base no longer holds.", ""] : []),
    "## Missing", "", r.counts.MISSING ? r.dropped.filter(d => d.status === "MISSING").flatMap(d => ["- " + d.token, ...contexts(d)]).join("\n") : "None.", "",
    "## Weak matches", "", "Each match below needs a human to check what the number refers to. The TSV lists every location.", "",
    ...r.dropped.filter(d => d.status === "WEAK").flatMap(d => ["- " + d.token + " · " + d.hits.length +
      " " + d.medium + " match(es)", ...contexts(d)]), "",
    "## Unread at baseline", "", ...r.unread.map(r => "- " + r.status + " · " + r.selector + " · " + r.widths.join(", ") + " px · " + r.reason), "",
    "## Maps", "", ...(r.maps.length ? r.maps.flatMap(r => ["- " + r.selector + " · " + r.note,
      ...(r.missing || []).map(record => "  - " + record.name + " · " + record.width + " px")]) : ["No rendered map found on the baseline page."]), "",
    "## Inspection failures", "", ...(r.issues.length ? r.issues.map(s => "- " + s) : ["None."]), "",
    "The TSV lists the table or CSV locations and dated withdrawals. A numeric match does not check the surrounding claim.", ""
  ];
  const rows = [line(["page", "kind", "token", "status", "source", "selector_or_file", "width_px",
    "row", "column", "column_index", "cell", "note", "base_text"])];
  for (const d of r.dropped) {
    if (d.hits) for (const h of d.hits) rows.push(line([base.page, "number", d.token, d.status, d.medium,
      h.file, h.width, h.row, h.column, h.index, h.cell, h.verbatim ? "Verbatim baseline table cell" : "", baseText(d)]));
    else rows.push(line([base.page, "number", d.token, d.status, "", "", "", "", "", "", "", d.note, baseText(d)]));
  }
  for (const u of r.unread) rows.push(line([base.page, u.kind, "", u.status, "BASE", u.selector, u.widths.join(","), "", "", "", "", u.reason, ""]));
  for (const m of r.maps) {
    rows.push(line([base.page, "map_coverage", "", m.fail ? "FAIL" : "OK", "HEAD", m.selector, "", "", "", "", "", m.note, ""]));
    for (const record of m.missing || [])
      rows.push(line([base.page, "map_record", "", "MISSING", "HEAD", m.selector, record.width, "", "", "", record.name, "", JSON.stringify(record)]));
  }
  for (const i of r.issues) rows.push(line([base.page, "inspection", "", "FAIL", "HEAD", "", "", "", "", "", "", i, ""]));
  writeFileSync(join(dir, "report.md"), md.join("\n"));
  writeFileSync(join(dir, "report.tsv"), rows.join("\n") + "\n");
  console.log(md[4] + " · " + seconds + " s · " + join(dir, "report.md"));
  if (r.counts.MISSING) console.log("MISSING: " + r.dropped.filter(d => d.status === "MISSING").map(d => d.token).join(" "));
}

function build(checkout, commit, temp, name, page, env) {
  const stage = join(temp, name);
  run(checkout, "git", ["clone", "--quiet", "--shared", "--no-checkout", ".", stage]);
  run(stage, "git", ["checkout", "--quiet", "--detach", commit]);
  run(stage, process.execPath, ["tools/bundle.mjs", page], env);
  const localNumbers = join(stage, "tools", "numbers.mjs");
  // Revisions before the number gate still use their own page and bundler.
  const numbersFile = existsSync(localNumbers) ? localNumbers : join(tools, "numbers.mjs");
  const out = join(temp, name + "-numbers");
  run(stage, process.execPath, [numbersFile, "dump", "--out=" + out, page], env);
  const data = dump(out, page);
  assert.equal(data.commit, commit);
  const widths = json(join(out, "MANIFEST.json")).widths.map(w => w.split("x").map(Number));
  return {stage, data, widths, numbersFile};
}

async function inspect(browser, built, page, base) {
  const server = await serveFolder(join(built.stage, "dist"));
  try {
    const url = "http://127.0.0.1:" + server.address().port + "/" + page + ".html";
    const view = await inspectPage(browser, built.widths, url, page, {base});
    if (!base) return view;
    assert.equal(view.issues.length, 0, view.issues.join("\n"));
    const evidence = await printEvidence(browser, built.widths, url, sourceReaders(built.numbersFile));
    const tokens = Object.keys(built.data.numbers);
    const precision = Object.fromEntries(tokens.filter(k => evidence.precision[k] !== undefined)
      .map(k => [k, evidence.precision[k]]));
    const contexts = Object.fromEntries(tokens.map(k => [k, [...(evidence.contexts.get(k) || [])]]));
    const missingContext = tokens.filter(k => !contexts[k].length);
    assert.equal(missingContext.length, 0, page + ": no baseline text for " + missingContext.join(", "));
    return {
      observed: {page, commit: built.data.commit, items: view.items, precision, textHash: evidence.textHash,
        exactText: evidence.textHash === built.data.text_sha256},
      evidence: {page, commit: built.data.commit, contexts, tableText: evidence.tableText},
    };
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

async function check(page, options) {
  const start = performance.now();
  const checkout = resolve(options.head || ".");
  const headCommit = run(checkout, "git", ["rev-parse", "HEAD"]);
  const baseCommit = run(checkout, "git", ["rev-parse", "--verify", "--end-of-options", options.base + "^{commit}"]);
  assert(!run(checkout, "git", ["status", "--porcelain", "--untracked-files=no"]),
    "head has tracked changes; commit them before running the number dump");
  const env = {...process.env, NODE_PATH: [join(checkout, "node_modules"), join(tools, "..", "node_modules"),
    process.env.NODE_PATH].filter(Boolean).join(delimiter)};
  const temp = realpathSync(mkdtempSync(join(tmpdir(), "onetap-")));
  try {
    const before = build(checkout, baseCommit, temp, "base", page, env);
    const after = build(checkout, headCommit, temp, "head", page, env);
    const base = before.data, head = after.data;
    const frozen = join(after.stage, "_data", "numbers-frozen");
    const accepted = withdrawals(page, options.withdrawn, join(after.stage, "DECISIONS.md"), base,
      () => existsSync(join(frozen, page + ".json")) ? Object.keys(dump(frozen, page).numbers) : []);
    const {numbers} = await import(pathToFileURL(after.numbersFile).href);
    const browser = await launch();
    try {
      const {observed, evidence} = await inspect(browser, before, page, true);
      const approved = new Map(options.unread ? tsv(options.unread, ["selector", "reason"])
        : observed.items.map(i => [i.selector, i.reason]));
      const view = await inspect(browser, after, page, false);
      const data = {base, head, observed, evidence, approved: [...approved], accepted: [...accepted], view,
        seconds: ((performance.now() - start) / 1000).toFixed(2)};
      const dir = resolve(options.out ?? join(checkout, "dist", "onetap",
        page + "-" + headCommit.slice(0, 7) + "-from-" + baseCommit.slice(0, 7)));
      const r = result(base, head, observed, approved, accepted, view, numbers, evidence);
      report(dir, data, r);
      write(join(dir, "capture.json"), data);
      return Number(r.failed);
    } finally { await browser.close(); }
  } finally {
    rmSync(temp, {recursive: true, force: true});
  }
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  let command;
  try {
    if (args.length === 1 && args[0] === "--selftest") {
      command = async () => (await import("./_onetap-selftest.mjs")).selftest(result, withdrawals, report);
    } else {
      const {values, positionals} = parseArgs({args, allowPositionals: true, options: {
        base: {type: "string"}, head: {type: "string"}, withdrawn: {type: "string"},
        unread: {type: "string"}, out: {type: "string"},
      }});
      assert(positionals.length === 1 && safePage(positionals[0]) && values.base && Object.values(values).every(Boolean));
      command = () => check(positionals[0], values);
    }
  } catch {
    console.error(usage);
    process.exitCode = 2;
  }
  if (command) {
    try { process.exitCode = (await command()) ?? 0; }
    catch (error) {
      console.error("UNINSPECTABLE " + error.message);
      process.exitCode = 1;
    }
  }
}
