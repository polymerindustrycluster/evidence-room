# American polymer patenting fell by a fifth. Ohio fell with it.

**Does the region still invent?**

Source: USPTO Open Data Portal (api.uspto.gov), patent applications search, CPC class C08
(organic macromolecular compounds), filing years 2015–2026. Status in the data: PUBLISHED.
Read on 2026-08-30 and 2026-08-31 (`meta.fetched`, `meta.as_of`).

**What a row is:** one filing year. It holds the count of C08 patent applications with an
inventor correspondence address in Ohio, in the US, and in each of four anchor cities
(Akron, Cleveland, Canton, Youngstown). Applications filed, not patents granted.

```
index.html          page shell
styles.css          page-local CSS
app.js              charts and tables from the application and grant snapshots
data/patents.json                   Application counts
data/patents-no-us-inventor.json    Grant counts and source receipts
claims.json                         Checks run by _data/build/verify_claims.py
```

`claims.json` reads this page’s two snapshots and the occupations page’s
`viz-data.json`, which the pipeline note uses to restate the talent page’s degree decline.
There is no `shots/` folder.

## Rebuild

```
cd ../_data/build
python fetch_patents.py     # NEEDS USPTO_API_KEY (free, account.uspto.gov), read from
                            # ~/.env or ../.env. Writes _data/patents.json and
                            # patents/data/patents.json in one run.
```

`fetch_patents.py` produces the application file. A refetch uses the network and
`USPTO_API_KEY`. Recent filing years can grow as applications publish.

The grant builder reads four held PatentsView archives and verifies the data
dictionary receipt. The builder leaves out rows that PatentsView marks as withdrawn.
From the repository root, set `STORE` to the held store and run:

```sh
python3 -I _data/build/derive_patents_no_us_inventor.py --self-test
python3 -I _data/build/derive_patents_no_us_inventor.py --check --store "$STORE"
```

The check verifies hashes and ZIP CRCs, then compares the recounted snapshot
byte for byte. Use `--write` in place of `--check` to rebuild the snapshot from
those same files. The builder needs Python 3.11 or later and makes no requests.
The public checks read the committed counts and receipts. The raw join needs
the held files. The only grant data shipped here are counts.

## Read before quoting anything from this page

- **Applications and grants use separate year series.** The application charts use filing years.
  The PatentsView table uses grant years.
- **Recent years are undercounted by construction.** An application publishes about eighteen
  months after filing. 2023 is the last complete year (`meta.last_complete_year`); 2024 onward
  is fetched and drawn hollow rather than dropped. The 2023 figure is 342 for Ohio. The
  2024–2026 bars are still filling and cannot show direction (`pat-lag-flagged`).
- **An address is not a laboratory.** The geography is the correspondence address on the
  filing. The first record the script returned was an Akron company’s filing with the inventor
  resident in Luxembourg. By inventor address Ohio has 8,854 applications all-time;
  by applicant address, 3,948 (`pat-two-bases`). The page counts applications by inventor
  address, because its question is whether invention happens here.
- **The four cities are anchors, not the PIC-12 footprint.** The filing carries a city and no
  county, and the query matches the city name with no state, country or county filter. City counts make no ranking claim (`pat-cities-no-claim`) and are never a regional total.
- **C08 is one definition of polymer,** a choice like every code choice on this site. Patents
  measure disclosure, so firms that keep process know-how as trade secret do not appear.
- **Degrees and filings are separate facts.** The pipeline note restates the degree decline
  from the talent page’s own data. Two institutions’ degrees and a state’s filings are not the input
  and output of one process (CORRECTIONS.md, “Inputs and outputs of invention”).

## Corrections naming this page

All in the repo-root `CORRECTIONS.md`: the inputs-and-outputs wording; two chart titles that
carried no claim; “roughly halved, alike” (Ohio non-polymer filings fell 12 percent, polymer
25); and one verb that carried two very different declines. Each is dated there and guarded
by a claim here.

## Run and publish

```
cd .. && python -m http.server 8899     # http://localhost:8899/patents/
node ../tools/bundle.mjs patents        # → ../dist/patents.html
python ../_data/build/verify_claims.py patents
```
