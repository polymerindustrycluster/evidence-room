# Ohio value added per production-worker hour

The 2017 and 2022 Economic Census manufacturing tables supply annual value added, employment and hours. Each year in `data/value-added.json` includes Ohio rates, US rates at Ohio’s industry mix, state gap bounds and receipts for the source archives. The six-digit comparison leads. The method box also gives the four-digit and per-employee measures.

Run `python3 _data/build/verify_claims.py value-per-worker` to check the story. Run `python3 -I _data/build/derive_value_added.py --check --raw-dir RAW_DIRECTORY` to rebuild the figures from the two held Census archives.
