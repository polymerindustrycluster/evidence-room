# Plastics and rubber freight

The 2022 Commodity Flow Survey supplies the dollar finding and its sampling errors. The Freight Analysis Framework compares coverage on US legs and by shipment end. Both count the entire commodity group. The domestic partner tables use true US origins and destinations.

The page reads `data/freight.json`. Each survey row is a published shipment estimate. Each model flow joins zones, with value in millions of dollars and weight in thousands of short tons. The employment bounds use March County Business Patterns. Source URLs and file hashes are in the data. The edition file supplies the masthead date and publication status.

Run `python3 _data/build/verify_claims.py freight` from the repository root to check the page’s claims. Run `python3 -m unittest discover -s _data/build -p test_freight.py` to test the builder. To reproduce from the pinned archives, run `python3 _data/build/derive_freight.py --check --raw-dir RAW_DIRECTORY`.
