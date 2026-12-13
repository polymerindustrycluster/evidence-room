/* CHECK THAT A PAGE'S SELFTEST INJECTIONS STILL FIND THEIR MARK.
 *
 *   node tools/bundle.mjs <page>
 *   node tools/onetap-preflight.mjs <page> [--bundle <HTML copy>]
 *
 * Run from the checkout root. Each fixture edits its own in-memory copy.
 * Exit 0 passes, 1 means a stale fixture or failed read, and 2 means bad usage.
 */
import {readFileSync} from "node:fs";
import {resolve, normalize, isAbsolute} from "node:path";
import {compileFunction} from "node:vm";
import {pathToFileURL} from "node:url";

const usage = "Usage: node tools/onetap-preflight.mjs <page> [--bundle <HTML copy>]";
const isMain = !!process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

function check(page, bundle) {
  const read = file => readFileSync(file, "utf8");
  const source = read("tools/selftest.mjs");
  // shortcut: read fixture declarations until the suite exports them.
  const definitions = source.match(/^const turned = [\s\S]+?(?=^const only = process\.argv)/m)?.[0];
  const helper = source.match(/^const inBody = [^\n]+$/m)?.[0];
  if (!definitions?.includes("const CASES = [") || !helper) throw new Error("cannot locate selftest fixture declarations");
  const cases = compileFunction(definitions + "\n" + helper + "\nreturn CASES;", ["readFileSync"],
    {filename: "tools/selftest.mjs (fixture declarations)"})((file, encoding) => {
      if (isAbsolute(file) || normalize(file).startsWith("..")) throw new Error("fixture read outside checkout");
      return readFileSync(file, encoding);
    });
  const defaultFile = "dist/" + page + ".html";
  const applies = c => c.page === page || (c.file && (
    normalize(c.file).startsWith(page + "/") || normalize(c.file) === defaultFile));
  let checked = 0, failed = 0;
  for (const c of cases.filter(applies)) {
    const file = c.file ?? defaultFile;
    checked++;
    try {
      const original = read(bundle && resolve(file) === resolve(defaultFile) ? bundle : file);
      if (c.inject(original) === original) throw new Error("the fixture is stale (injection changed nothing)");
      console.log("OK " + c.gate + " " + file + " — " + c.defect);
    } catch (error) {
      failed++;
      console.log("FAIL " + c.gate + " " + file + " — " + error.message + " — " + c.defect);
    }
  }
  console.log(page + ": " + checked + " fixture(s), " + failed + " failed");
  return Number(failed > 0);
}

if (isMain) {
  const [page, flag, bundle, ...extra] = process.argv.slice(2);
  if (!/^[a-z0-9-]+$/.test(page || "") || (flag !== undefined && (flag !== "--bundle" || !bundle)) || extra.length) {
    console.error(usage);
    process.exitCode = 2;
  } else {
    try { process.exitCode = check(page, bundle); }
    catch (error) {
      console.error("UNINSPECTABLE " + error.message);
      process.exitCode = 1;
    }
  }
}
