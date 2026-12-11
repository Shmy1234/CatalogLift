# CatalogLift

Product search for catalogs with no click history: import a CSV, compare retrieval strategies, and inspect shopping answers grounded in product records.

A small merchant should be able to search a new catalog before collecting customer interactions. CatalogLift makes the retrieval tradeoffs visible and highlights weak catalog content. It is a local, reproducible demonstration, with a Python standard-library backend and a React + TypeScript dashboard.

## Try it

Prerequisites: Node.js 22+ with npm, Python 3.11+, and an available local port 8000. Run from a checkout:

```sh
node demo.mjs
```

The launcher checks Python, installs the existing web dependencies with `npm ci` when needed, builds the dashboard, generates a synthetic catalog, writes a fresh evaluation, starts the local API, and opens **http://127.0.0.1:8000**. The initial install needs network access. No database, model download, account, or API key is required.

- `node demo.mjs --no-open` runs without opening a browser.
- `node demo.mjs --check` checks Node and Python without installing or building.
- Press Ctrl+C to stop. Imports live in server memory and disappear on restart.
- Generated catalog and evaluation files go to ignored `artifacts/demo/`. `RANDOM_SEED` controls reproducibility; its default is documented in [.env.example](.env.example).

**Verification in this finish run:** `./verify --fast` (Python format, lint, strict types, 53 tests) passes, as do the web format, lint, typecheck, 16 unit tests and production build. The built app was loaded against the real API and the search comparison, grounded answer and quality views were inspected in a browser. Automated accessibility checks and the full `node demo.mjs` run (npm install, browser launch) were not run. See [PROGRESS.md](PROGRESS.md).

## A quick walkthrough

1. **Search:** browse the seeded catalog, then select `ceremic mug` and **compare**. Inspect BM25 and hybrid results for the same typo. Apply stock, price, and category constraints; use **Clear** to reset them.
2. **Import:** choose **Try sample with bad rows**, inspect column mappings, then **Import and index**. Review the rejected CSV lines and follow the link to the valid products. **Restore demo catalog** returns to the original generated catalog.
3. **Ask:** select a product query and **Ask the catalog**. Inspect the cited titles, prices, and stock fields. A maximum price of zero exercises the refusal state on the seeded demo.
4. **Quality:** inspect the evaluation charts and the weak-spot report. The benchmark always uses a separate generated catalog; importing your own CSV changes the report, not the benchmark.

Search query, mode, and filters are preserved in the URL hash. The dashboard includes dark and light themes, keyboard focus, responsive layouts, and loading, empty, error, and populated states.

[screenshot: CSV mapping with line-numbered rejected rows]

[screenshot: lexical and hybrid retrieval side by side for a misspelled query]

## What is implemented

- CSV column mapping, validation, duplicate-ID rejection, and line-numbered rejection details.
- BM25 lexical retrieval, deterministic hashed character n-gram vectors, and reciprocal-rank fusion.
- Hard price, stock, and category constraints; category facets and retrieval comparison.
- A seeded catalog audit for thin descriptions, duplicate titles, and self-description retrieval probes.
- A deterministic extractive assistant for the web demo, plus recorded replay support in the CLI. Citation IDs must belong to retrieved items or the answer is refused.
- JSON HTTP endpoints for catalog summary, import/reset, search, grounded answers, reports, and evaluation.

## Architecture

```mermaid
flowchart LR
  CSV[Catalog CSV] --> Ingest[Mapping and validation]
  Ingest --> Catalog[In-memory catalog service]
  Catalog --> BM25[BM25 index]
  Catalog --> Vectors[Hashed n-gram vectors]
  BM25 --> Fusion[Reciprocal-rank fusion]
  Vectors --> Fusion
  Fusion --> Answer[Extractive or replay assistant]
  Catalog --> Report[Seeded weak-spot report]
  Generated[Separate generated benchmark] --> Eval[Retrieval evaluation]
  Catalog --> API[Python JSON HTTP API]
  Fusion --> API
  Answer --> API
  Report --> API
  Eval --> API
  API --> UI[React and TypeScript dashboard]
```

Domain types and retrieval stay independent of HTTP and browser code. The API owns the active catalog; the browser calls it on the same origin. Vite proxies `/api` to the Python server during frontend development. The Python server serves `web/dist` for the built demo. See [architecture](docs/architecture.md) and the [draft spec](docs/spec.md).

## Results and provenance

These are **measured values on synthetic data**, read from the existing [saved evaluation](docs/eval/results.json). They were regenerated with `python -m cataloglift eval` during this finish session and matched the saved file. The benchmark uses a **simulated catalog of 400 items**, seed **1234**, with relevance labels derived from the generator's attributes. All rows below use **64 generated queries** per mode and query family. These are mechanics checks, not evidence of real shopper relevance or commercial impact.

| Provenance                 | Query family           | Mode   | nDCG@10 | Recall@10 |
| -------------------------- | ---------------------- | ------ | ------: | --------: |
| Measured on synthetic data | Exact adjective + noun | BM25   |  0.9177 |    0.8109 |
| Measured on synthetic data | Exact adjective + noun | Hybrid |  0.8827 |    0.7375 |
| Measured on synthetic data | Typos in both words    | BM25   |  0.0422 |    0.0625 |
| Measured on synthetic data | Typos in both words    | Hybrid |  0.8216 |    0.6875 |

The saved results show a tradeoff: hybrid handles these generated typos better but scores lower on exact queries. The dashboard reports all query families and modes. Reproduce the evaluation with the launcher's generated `artifacts/demo/evaluation.json`, or run this after installing the Python package locally:

```sh
python -m cataloglift eval --json artifacts/demo/evaluation.json
```

## Development and checks

The [devcontainer](.devcontainer/devcontainer.json) defines the supported development environment. For Python development, use `python -m pip install -e .` and `python -m pip install -r requirements-dev.txt` in a virtual environment. The demo launcher uses `src` directly and needs no Python package installation.

```sh
./verify --fast
npm --prefix web run format:check
npm --prefix web run lint
npm --prefix web run typecheck
npm --prefix web test
npm --prefix web run build
```

On Windows, run `bash ./verify --fast` in Git Bash, or use the devcontainer. The root verifier currently runs Python checks; run the web commands separately. For hot reload, start `python -m cataloglift serve` after installing the package, then `npm --prefix web run dev` in another terminal.

## Limitations and next steps

- The spec is still a draft; owner-approved acceptance tests are pending. The current implementation is a demonstrator.
- The UI's semantic mode uses hashed n-grams, not a trained semantic model. Synthetic evaluation does not establish synonym handling or relevance on merchant data.
- The assistant lists retrieved products. It does not reason about cheapest/best, execute purchases, or use a live language model. Citation membership checks do not prove arbitrary generated claims are true.
- Catalogs are in memory, retrieval is bounded, and imports replace shared process state. There is no persistence, authentication, tenant isolation, or concurrent import consistency guarantee. Bind the demo to loopback; it is not a production server.
- PostgreSQL/pgvector, a licensed real-data evaluation, a live model adapter, a dedicated Next.js merchant app, and an embeddable widget remain future work.
- Automated accessibility checks and scripted browser end-to-end tests are pending (views were only inspected manually). No production throughput, latency, revenue, conversion, or adoption claims are made.
