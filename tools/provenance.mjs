/* DOES THE REGISTRY MATCH THE PAGE, or only the page match the registry?
 *
 *   node tools/provenance.mjs [names...]
 *
 * Every other check here runs one way: it confirms a page renders what _data/SOURCES.json
 * says. None asked the reverse, and on 2026-08-30 that let TWO phantom sources ship. The
 * revisions page credited the BLS employment census in its methodology box while being
 * built from three FRED price series; cost-scissors did the same. In both cases the box
 * was printing the registry faithfully and the registry was wrong, so a reader was told a
 * federal source stood behind a page that had never touched it. One entry made QCEW look
 * like it fed eleven pages when it fed nine, and made this site look better diversified
 * than it is. Both were found by outside reviewers reading the rendered page.
 *
 * The check: for every source a page CLAIMS in by_artifact, is there any trace of that
 * source in the page's own shipped data or claims? A source genuinely used leaves
 * fingerprints, its field names, its code vocabulary, its identifiers.
 *
 * FINGERPRINTS ARE GENEROUS ON PURPOSE. An ad-hoc version of this check, written in the
 * same hour, flagged three pages and two were its own false positives: occupations and
 * cluster-health genuinely use the Ohio projections and simply never write the string
 * "odjfs". A gate that cries wolf twice for every real catch will be switched off. So a
 * miss here is reported as SUSPECT and fails, but every fingerprint set below was checked
 * against a page known to use that source.
 *
 * 2026-12-04: Each page with credits must have at least one inspected pair. The
 * Questions page is a reading list. Its own test checks the sources its entries name.
 */
import {readFileSync, readdirSync, existsSync, statSync} from "fs";

const REG = JSON.parse(readFileSync("_data/SOURCES.json", "utf8"));

/* What each source leaves behind. Verified against a page known to use it. */
const PRINTS = {
  census_state_hs_exports: ["intltrade/exports/statehs"],
  patentsview_grants: ["g_patent.tsv.zip"],
  patentsview_current_cpc: ["g_cpc_current.tsv.zip"],
  patentsview_locations: ["g_location_disambiguated.tsv.zip"],
  patentsview_inventor_links: ["g_inventor_disambiguated.tsv.zip"],
  bea_sagdp2: ["sagdp2_ohio.csv"],
  ohio_polymers: ["odsa_b403_ohio-polymers-industry_2019-06"],
  cluster_framework: ["2022-03_gac_polymer-industry"],
  sbir: ["award_data.csv", "sbir"],
  sbir_directory: ["awards-facets.html"],
  qcew:            ["agglvl", "own_code", "annual_avg", "emplvl", "lq_", "qcew"],
  qwi:             ["qwi", "hira", "earnbeg", "sep", "quarter"],
  lodes:           ["lodes", "jt00", "home", "work", "commut", "resident"],
  ipeds:           ["ipeds", "cip", "completion", "unitid", "degree"],
  bea_rpp:         ["rpp", "parit", "price_level", "adjusted"],
  eia_prices: ["henry hub natural gas spot", "ohio industrial electricity price"],
  eia_gas_coverage: ["n3035oh4", "n3035us4", "n3035oh2", "na1562_soh_2"],
  fred:            ["fred", "alfred", "wpu", "pcu", "series", "vintage", "index"],
  oews:            ["oews", "soc", "occ", "wage", "metro"],
  oews_national:   ["oews", "soc", "occ", "national"],
  /* The category pull, by fiscal year and industry code. Its old set ("award", "fy",
     "obligat", ...) matched any page about awards, "fy" inside "verify" included, so the
     funding map passed while citing this contract recipe for a register of grant documents
     it never read (ER-04, 2026-10-04). A page that uses the pull carries its codes or years. */
  usaspending:     ["naics", "fy20", "prime-contract", "prime contract", "spending_by_category"],
  usaspending_awards: ["spending_by_award", "recipient", "award_count", "sub_agency"],
  onet_education:  ["onet", "job_zone", "jobzone", "education", "schooling"],
  nem:             ["projection", "matrix", "326000", "occupation"],
  odjfs:           ["projection", "opening", "2032", "ohio", "odjfs"],
  uspto:           ["cpc", "inventor", "applicant", "filing", "patent", "uspto"],
  public_record:   ["event", "milestone", "date", "lane"],
  /* The funding map's documentary inputs, and the award lookup that only corroborates them. */
  eda_notices_of_award:     ["notice of award", "notices of award"],
  ohio_hub_grant_agreement: ["sbig20251005"],
  pic_subgrant_agreements:  ["sub-grant agreement", "subgrant agreement"],
  usaspending_award_lookup: ["no_record", "outlay"],
  heritage_register: ["heritage", "proven", "claimed", "discover", "era"],
  economic_census_manufacturing: ["ec1731basic", "ec2231basic"],
  ipeds_programs_census: ["polymer-programs-db census build"],
  openalex: ['"subfield_polymers_plastics"', '"coauthored_polymer"'],
  freight_faf: ["faf6.0.zip"],
  freight_cfs: ["cf2200a17", "e330000us3918400000"],
  vault: ['"raw_processes"', '"homonym_county_join"'],
  cbp: ['"cbp_estab"', '"cbp_emp"'],
};

/* THE REVERSE DIRECTION: AN INPUT THE PAGE USES AND DOES NOT CREDIT. Added 5 October 2026.
   The fingerprints above can only fail a credit; they cannot see a missing one. After
   ER-04 moved the funding map onto its documents, accountability, cluster-health and
   scorecard printed the same signed-award figures and still credited only the USAspending
   contract pull, which they also use, so every forward check passed. A documentary input
   leaves marks no other source can: its award IDs, its grant number, its totals to the
   dollar. A page whose own data or claims carry one must list that input. */
const USES = {
  census_state_hs_exports: [/intltrade\/exports\/statehs/],
  qcew: [/data\.bls\.gov\/cew\/data\/api\/\d{4}\/a\/industry\/(3252|3255|326)\.csv/],
  patentsview_grants: [/g_patent\.tsv\.zip/],
  patentsview_current_cpc: [/g_cpc_current\.tsv\.zip/],
  patentsview_locations: [/g_location_disambiguated\.tsv\.zip/],
  patentsview_inventor_links: [/g_inventor_disambiguated\.tsv\.zip/],
  eia_prices: [/henry hub natural gas spot/, /ohio industrial electricity price/],
  bea_sagdp2: [/sagdp2_ohio\.csv/],
  ohio_polymers: [/odsa_b403_ohio-polymers-industry_2019-06/],
  cluster_framework: [/2022-03_gac_polymer-industry/],
  sbir: [/award_data\.csv/],
  sbir_directory: [/awards-facets\.html/],
  eda_notices_of_award:     [/\bed2\d(?:hdq|oie)0g\d{4}\b/, /\b51,?001,?413\b/],
  ohio_hub_grant_agreement: [/\bsbig20251005\b/],
  pic_subgrant_agreements:  [/\bsub-?grant agreements?\b/, /\b3,?349,?892\b/],
  usaspending_award_lookup: [/\bno_record\b/, /\b48,?114,?979\b/],
};

// Registry waivers in _data/build/masthead.py:45.
const NO_REGISTRY_ROW = new Set(["corrections", "key-figures"]);
// Entries name sources even where no lookup ran.
const READING_LISTS = {unanswered: "_data/build/test_unanswered.py"};

const names = [...new Set(process.argv.slice(2))];
const byArtifact = REG.by_artifact || {};
const pages = names.length ? names : Object.keys(byArtifact);

let bad = 0, checked = 0, credited = 0, readingListCredits = 0;
const noSet = new Set();
for (const page of pages.sort()) {
  const label = page.padEnd(18);
  if (page.startsWith("--") || !Object.hasOwn(byArtifact, page)) {
    if (NO_REGISTRY_ROW.has(page)) {
      console.log(`${label} no registry row`);
    } else {
      bad++;
      console.log(`${label} UNKNOWN  no such page`);
    }
    continue;
  }
  const srcs = [...new Set(byArtifact[page])];
  const test = Object.hasOwn(READING_LISTS, page) ? READING_LISTS[page] : null;
  const dir = `${page}/data`;
  const dataFiles = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith(".json")) : [];
  let data = "", claims = "", hasClaims = false;
  for (const f of dataFiles) data += readFileSync(`${dir}/${f}`, "utf8");
  /* Reader-facing furniture in claims.json (W4, October 2026: kicker, quote, glossary, plant
     notes, scope chips) says what the page means, not which data it read. A glossary entry
     for "NAICS 326" on a price page is not a trace of the employment census, so it must not
     let a false credit pass. Only the claims' evidence fields are searched. */
  if (existsSync(`${page}/claims.json`)) {
    const spec = JSON.parse(readFileSync(`${page}/claims.json`, "utf8"));
    for (const k of ["kicker", "quote", "glossary", "plant"]) delete spec[k];
    for (const c of spec.claims || []) delete c.scope;
    hasClaims = Boolean(spec.claims?.length);
    claims = JSON.stringify(spec);
  }
  const hay = (data + claims).toLowerCase();
  const evidence = hasClaims ? hay : data.toLowerCase();
  const canInspect = dataFiles.length > 0 || hasClaims;

  /* The sources page is the registry rendered: its data describes every input, so it
     carries every mark and credits none. It is the one page the reverse check skips. */
  const uncredited = !hay || page === "sources" ? [] : Object.entries(USES)
    .filter(([s, res]) => !srcs.includes(s) && res.some(re => re.test(hay)))
    .map(([s, res]) => `${s} (${hay.match(res.find(re => re.test(hay)))[0]})`);
  let inspected = 0;
  const missing = [], noPrints = [];
  for (const s of test ? [] : srcs) {
    if (!Object.hasOwn(PRINTS, s)) {
      noSet.add(s);
      noPrints.push(s);
    } else if (canInspect) {
      inspected++;
      if (!PRINTS[s].some(p => evidence.includes(p))) missing.push(s);
    }
  }
  const coverage = srcs.length ? `${inspected} of ${srcs.length} credited source(s) inspected` : "credits nothing";
  if (uncredited.length) {
    bad++;
    console.log(`${label} UNCREDITED  its data or claims use ${uncredited.join(", ")} ` +
      `and its source list does not name it; ${coverage}`);
  }
  if (test) {
    readingListCredits += srcs.length;
    if (statSync(test, {throwIfNoEntry: false})?.isFile()) {
      console.log(`${label} reading list  ${srcs.length} credit(s) named by its entries; checked by ${test}; not inspected here`);
    } else {
      bad++;
      console.log(`${label} UNCHECKED  missing reading list test ${test}`);
    }
    continue;
  }

  credited += srcs.length;
  checked += inspected;
  const withoutSets = noPrints.length ? `; no fingerprint set: ${noPrints.join(", ")}` : "";
  if (srcs.length && !inspected) {
    bad++;
    const reason = canInspect ? "no credited source has a fingerprint set" : "no shipped data or claims";
    console.log(`${label} UNCHECKED  ${coverage}; ${reason}`);
  } else if (missing.length) {
    bad++;
    console.log(`${label} SUSPECT  claims ${missing.join(", ")} and carries no ` +
      `trace of it in its own data or claims; ${coverage}`);
  } else if (!uncredited.length) {
    console.log(srcs.length
      ? `${label} ok  ${coverage}, each leaves a trace${withoutSets}`
      : `${label} ok  ${coverage}`);
  }
}
if (!names.length && !credited && !readingListCredits) {
  bad++;
  console.log("UNCHECKED  no page credits a source");
}
console.log(`\n${checked} of ${credited} credited page-source pair(s) inspected; ` +
  `${readingListCredits} reading-list credit(s); ${noSet.size} source(s) with no fingerprint set; ${bad} finding(s)`);
process.exit(bad ? 1 : 0);
