# CatalogLift local release

CPU only, no network services, no paid APIs, no GPU. Python 3.11 or newer. The web app is prebuilt; Node is not needed.

## Install and run

```sh
python -m venv .venv
.venv/bin/python -m pip install cataloglift-0.1.0-py3-none-any.whl
.venv/bin/python -m cataloglift serve
```

On Windows use `.venv\Scripts\python.exe`. Run the commands from the unpacked folder, because `serve` reads `fixtures/demo-catalog.csv` and `web/dist` relative to it. Open the printed address (default `http://127.0.0.1:8000`). The app opens straight on search; there is no marketing page.

Search `ceremic mug`, open `Why this rank` on a card, or use the compare view to see BM25, semantic and hybrid rankings side by side.

## Evaluate

```sh
python -m cataloglift eval --json evaluation.json
python -m cataloglift bench --count 400 --repeats 20 --json latency.json
python -m cataloglift report fixtures/demo-catalog.csv
```

`eval` scores nDCG@10 and recall@10 on a seeded synthetic catalog. `bench` times index build and searches on this machine. Both results are labelled `measured`, but they come from synthetic data: they show the method works, not that it ranks real products well. CatalogLift makes no real-relevance or conversion claims.

## Bring your own catalog (optional)

The bundled catalog is synthetic (seed 1234). To try your own, use a catalog you are licensed to use and import it in the app (Import view) or pass it to `serve`:

```sh
python -m cataloglift serve path/to/catalog.csv
```

CSV, UTF-8, header row. Required columns: `id` (unique), `title`, `price` (finite, not negative). Optional: `description`, `stock` (integer), `category`. Other column names can be mapped in the Import view. Rows that fail checks are rejected with their line number and reason. Third-party datasets such as Amazon ESCI are not bundled; check their license terms before use.

## Contents

- `cataloglift-0.1.0-py3-none-any.whl`: the package, no runtime dependencies.
- `web/dist/`: the built web app.
- `fixtures/`: synthetic demo catalog and a scripted (not live model) assistant replay.
- `LICENSE`: Apache-2.0.
- `README.md`: this file.

## Evaluate your own catalog locally

Save a UTF-8 CSV with the header `query,id` and one row per relevant product for each query. Repeat the query for multiple relevant IDs. Use unique pairs and IDs present in the catalog. The command rejects catalog row errors and empty label sets.

Run `python -m cataloglift eval-local catalog.csv labels.csv > scores.json` with the same ordered files and package version to reproduce the results. Keep private inputs and reports outside version control. No network access is needed.

The JSON reports mean binary nDCG and capped recall at 10 for lexical (BM25), semantic and hybrid search. Each distinct trimmed query counts once. Unlisted products receive zero credit. Capped recall divides hits by the smaller of ten and the number of labeled products. Incomplete judgments can bias comparisons.
