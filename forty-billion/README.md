# Ohio polymer GDP citation check

Run `python3 -I _data/build/derive_forty_billion.py --check --corpus-dir "$CORPUS"` to compare the published data with the held editions. Run `python3 -I -m unittest discover -s _data/build -p test_forty_billion.py` to check the arithmetic and claims.
