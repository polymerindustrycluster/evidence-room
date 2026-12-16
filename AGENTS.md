# The Evidence Room: agent rules

- **Mode:** <JOHN TO NAME: Delivery, Discovery or Personal>
- **Stage:** shipped
- **Tracker:** <JOHN TO NAME: the declared tracker and project>
- **Named Done check:** `node tools/all.mjs` (CI runs the same command; `npm run gates` is stale).
- **Read before any page or interface work:** `PRODUCT.md` (who reads the site and what each must finish), then
  `DESIGN.md`. They outrank every skill and brief. When they disagree with a brief, stop and report it.
- **Design check:** `node tools/onestyle.mjs` (the `DESIGN.md` rules a script can see; `tools/all.mjs` does not run it yet).
- **Read before changing a number or a claim:** `_data/METHODS-SOP.md` and `CONTRIBUTING.md`.
- **Read before reversing a rule:** search `DECISIONS.md` by topic. A reversal names the entry it replaces.
- **Corrections** go in `CORRECTIONS.md`; a retired phrase also goes in `_data/withdrawn.json`.
- **Fit check:** <JOHN TO NAME: who walks each job in `PRODUCT.md` on the built site, and when>
