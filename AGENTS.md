# The Evidence Room: agent rules

- **Mode:** Delivery. Agents never open issues; they list proposed follow-ups on the active task.
- **Stage:** shipped
- **Tracker:** PIC's Kaneo workspace.
- **Named Done check:** `node tools/all.mjs` (CI runs the same command; `npm run gates` is stale).
- **Read before any page or interface work:** `PRODUCT.md` (who reads the site and what each must finish), then
  `DESIGN.md`. They outrank every skill and brief. When they disagree with a brief, stop and report it.
- **Design check:** `node tools/onestyle.mjs` (the `DESIGN.md` rules a script can see; `tools/all.mjs` does not run it yet).
- **Read before changing a number or a claim:** `_data/METHODS-SOP.md` and `CONTRIBUTING.md`.
- **Read before reversing a rule:** search `DECISIONS.md` by topic. A reversal names the entry it replaces.
- **Corrections** go in `CORRECTIONS.md`; a retired phrase also goes in `_data/withdrawn.json`.
- **Fit check:** three real Northeast Ohio readers (a plant or HR manager, a funder or board member, and a local
  journalist) walk their jobs in `PRODUCT.md` on the built site, by 2027-01-31. If it has not run by then, record that
  in `DECISIONS.md`.
