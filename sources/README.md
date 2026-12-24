# How To Rebuild This

**Can another region rebuild this work for itself?** The page title reads “You can rebuild this for your own region. The codes are the hard part, and they are all on this page.”

Source: `_data/SOURCES.json` (the source registry) and `_data/catalog.json` (the generated inventory of build scripts), joined to files from other pages, including
wages (concentration reading, industry-code arithmetic), occupations (the education-boundary
example), peers (disclosure rates), revisions (how far series move after publication) and
laborshed (the measured gap). Status in the
data: PUBLISHED.

**What a row is:** one source in the register: its endpoint, its selections and source notes,
whether it needs a key, how you get it, its licence, and every page here that rests on it.
`pages` reads the same relation the other way.

```
index.html               page shell
styles.css               page-local CSS
app.js                   renders the register and worked figures from data/registry.json (nothing in the register is typed here)
data/registry.json       THE DATA. Edit the builder, not this.
reference-lq-2025.json   dated LQ reference snapshot, read 1 September 2026
ROADMAP.md               what shipped, what is deferred, and how each deferred piece gets built
claims.json              35 assertions, re-run by _data/build/verify_claims.py
```

There is no `shots/` folder.

## Rebuild

```
cd ../_data/build
python derive_sources.py     # writes ../../sources/data/registry.json
```

Run `build_catalog.py` first only if the inventory of scripts changed. It regenerates
`_data/catalog.json` and `_data/CATALOG.md`. The derivation reads the registry, the catalog
and files from other pages, so it needs a populated checkout, not only this folder. It does not fetch from
any upstream. `reference-lq-2025.json` is a retained snapshot: validation preserves it, and a
fresh upstream acquisition is not part of this build (`_data/REBUILDING.md`).

On macOS, `catalog.json` cannot be regenerated, because the build outputs it inventories are
absent there. After editing any `fetch_`, `derive_` or `build_` script, `verify_consistency.py`
reports a catalog-mtime error. That is a known exception, not a content failure.

## Read before quoting anything from this page

- **This page hands over method, not data.** It republishes no source. Following it gives
  you the same numbers for your own region, not these.
- **The register lists only sources behind analyses published here.** Totals as generated:
  55 sources, 28 pages, 71 build scripts. Six sources have no endpoint (internal records
  such as the vault and grant agreements); nine need a key (bea_sagdp2, cbp,
  census_state_hs_exports, eia_prices, fred, patentsview_inventor_links, qwi,
  scorecard_fos_polymer, uspto). Seven pages rest on a single source.
- **How you get a source is derived from the endpoint’s shape, not declared.** The tests
  run in order and the order decides some answers: no endpoint is an internal record, then a
  file extension is a bulk download, then an `api` path segment is an API request, then a
  directory is a bulk download, and the rest is a portal query. The rule is printed in
  `meta.definition` so a reader can disagree with a label.
- **The plain-language “what it cannot tell you” lines are hand-written editorial text.** The build fails if a source lacks one.
- Four entries use the Urban Institute portal under ODC-By 1.0. O*NET uses CC BY 4.0.
  The footer gives both credits and licence links. 22 entries record terms alone.
  Two record both terms and a licence.
- **The double-count arithmetic reads `_data/reference/wages-pic12.json`,** not this folder’s data.
  That file is frozen: the live wages page moved to PIC-18, and rebuilding it does not change this page.
- **The federal contracting recipe and the CPI table read `_data/reference/federal-pic12.json`,** the
  twelve-county file the federal page published until 24 December 2026.

## Corrections naming this page

`CORRECTIONS.md`: dated wording on present-tense claims (2026-10-05); the grant documents as
sources; and churn’s false QCEW credit (2026-10-07).

## Run and publish

```
cd .. && python -m http.server 8899     # http://localhost:8899/sources/
node ../tools/bundle.mjs sources        # → ../dist/sources.html
python ../_data/build/verify_claims.py sources
```
