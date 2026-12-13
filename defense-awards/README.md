# Defense awards to Ohio firms

The SBA award file and the year counts in its award directory were retrieved on 2 December 2026. The page publishes aggregate counts and dollar amounts. Rebuild them with `python3 -I _data/build/derive_defense_awards.py --raw-dir RAW`, where RAW contains the pinned sbir/2026-12-02-er directory. Add `--check` to compare every field with the published file and test the three minimum gaps.

## Two steps the page names but does not spell out

- **Grouping Ohio firms.** We grouped Ohio firms by hashed names after converting letters to lowercase and replacing punctuation and spaces with single spaces. The five most-awarded groups are the ones left out in the page's check.
- **The polymer word list.** The polymer screen matches whole words for polymer, polymerization, copolymer, thermoplastic, thermoset, elastomer, polyethylene, polypropylene, polyurethane, polystyrene and epoxy, including listed plurals, polymeric and elastomeric.
- **The award file against the SBA directory.** The file's yearly counts differ from the directory's by −1 in 2020, −3 in 2021, +7 in 2022 and −42 in 2023 (`years[*].difference` in the data file).
