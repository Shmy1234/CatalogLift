# CatalogLift | Search before the first click

**Cold-start catalogs have neither behavioral signals nor clean product data.**  
**CatalogLift makes retrieval quality inspectable: compare ranks, audit ingestion, and refuse answers without retrieved evidence.**

Built by [Sahil Regonda](https://github.com/Shmy1234) ? Python 3.11+ standard library · Next.js + TypeScript · Node.js 22+ · Postgres

![CatalogLift ranking studio comparing lexical and hybrid retrieval with a recorded rank replay](docs/images/search-compare.png)

## In short

CatalogLift combines keyword search and character similarity without requiring click history.

**On 512 held-out Amazon ESCI US queries, hybrid scored 0.7101 nDCG@10 versus 0.6955 for BM25.** MiniLM embeddings scored 0.7180 and a cross-encoder scored 0.7234. Each method ranked the same judged products by title. [See CPU costs, paired uncertainty and reproduction](docs/eval/esci.md). This measures ordering within candidate lists and says nothing about sales impact.

**Walkthrough video:** [watch the two-minute demo](docs/media/walkthrough.mp4). It walks through the real app, the key code and the measured results, with music, sound effects and burned-in captions. An [SRT copy](docs/media/walkthrough.srt) and the [image credits](docs/media/walkthrough-credits.md) are alongside.

## Synthetic typo benchmark

**On 64 queries with typos in both words, hybrid search reaches nDCG@10 0.8216 where BM25 scores 0.0422, about 19 times higher. Recall@10 rises from 0.0625 to 0.6875 across a 400-product catalog.**

These values are **measured on a synthetic catalog** and match the [saved evaluation](docs/eval/results.json). The benchmark uses a **simulated catalog of 400 items**, seed **1234**, with relevance labels derived from the generator's attributes. Each mode is scored on four query families: **64 generated queries** each for exact and two-word typo queries, and **16** each for single-noun and noun-typo queries. These are mechanics checks, not evidence of real shopper relevance or commercial impact.

| Query family | Mode | Queries | nDCG@10 | Recall@10 |
| --- | --- | ---: | ---: | ---: |
| Exact adjective + noun | BM25 | 64 | 0.9177 | 0.8109 |
| Exact noun | BM25 | 16 | 1.0000 | 1.0000 |
| Typos in both words | BM25 | 64 | 0.0422 | 0.0625 |
| Typo in noun | BM25 | 16 | 0.0625 | 0.0625 |
| Exact adjective + noun | Hashed vectors | 64 | 0.8572 | 0.6875 |
| Exact noun | Hashed vectors | 16 | 1.0000 | 1.0000 |
| Typos in both words | Hashed vectors | 64 | 0.8285 | 0.6844 |
| Typo in noun | Hashed vectors | 16 | 0.7013 | 0.6938 |
| Exact adjective + noun | Hybrid | 64 | 0.8827 | 0.7375 |
| Exact noun | Hybrid | 16 | 1.0000 | 1.0000 |
| Typos in both words | Hybrid | 64 | 0.8216 | 0.6875 |
| Typo in noun | Hybrid | 16 | 0.7013 | 0.6938 |

The saved results show a tradeoff: hybrid handles these generated typos better but scores lower on exact queries. The dashboard reports all query families and modes. Reproduce the evaluation with the launcher's generated `artifacts/demo/evaluation.json`, or run this after installing the Python package locally:

```sh
python -m cataloglift eval --json artifacts/demo/evaluation.json
```

| Demo evidence | Result | Provenance and reproduction |
| --- | --- | --- |
| Recorded rank replay, 200 items, seed 1234, top 8, no filters | `sku-0001`: BM25 rank 4 to hybrid rank 2 on `ceremic mug`; rank 2 in both on `ceramic mug` | Recorded result on a synthetic catalog; `python scripts/record_rank_replay.py`; [replay data](web/src/rank-replay.json) |
| Active catalog audit, 200 items, seed 1234 | 18 short/missing descriptions; 50 duplicate title groups; 0 self-description misses across 50 probes | Simulated cold-start audit; `python -m cataloglift report artifacts/demo/catalog.csv` or `GET /api/report` after launch |
| Sample import validation | 3 indexed items; 5 rejected rows, lines 4 through 8 | Demonstrated fixture; `node demo.mjs`, Import ? Try sample with bad rows |
| Automated checks | 79 pytest; 6 launcher tests; 39 Vitest tests across 10 files | Measured verification recorded in [PROGRESS.md](PROGRESS.md); commands below |
| Browser checks at 1440 px | 0 axe violations, 0 px horizontal overflow, 0 page/console errors in recorded checks | Measured historical evidence in [PROGRESS.md](PROGRESS.md); limited scope, not a full accessibility audit |

## Key Engineering Highlights & Tradeoffs

- **Fuse ranks across incompatible score scales.** BM25 and deterministic character n-gram cosine retrieval feed reciprocal-rank fusion. Compare mode connects the same SKU across lanes and hides incomparable raw scores. Hashing avoids model downloads, while limiting semantic generalization.
- **Keep answers fail-closed.** The web assistant is deterministic and extractive. Citation IDs must belong to retrieved items or the answer is refused. Membership validation supports traceability; it does not validate arbitrary generated prose.
- **Protect ingestion boundaries.** Explicit CSV mapping, duplicate-ID rejection and line-numbered errors keep bad records visible. Successful imports replace the in-memory catalog; an import with no valid rows preserves it.
- **Separate operational diagnostics from evaluation.** Imports update the active catalog's weak-spot report. The benchmark uses a separate generated catalog, so uploads cannot silently change the comparison dataset.
- **Make filter semantics explicit.** Price and stock constrain retrieval candidates; category selection applies to returned candidates. Semantic candidate retrieval is bounded. Neither path establishes exhaustive ranking quality on large catalogs.

## System Architecture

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

| Real module | Responsibility |
| --- | --- |
| [domain.py](src/cataloglift/domain.py), [ingest.py](src/cataloglift/ingest.py) | Immutable product types, validation and CSV mapping |
| [retrieval.py](src/cataloglift/retrieval.py) | BM25, hashing, cosine search, rank fusion and filtering |
| [assistant.py](src/cataloglift/assistant.py), [report.py](src/cataloglift/report.py) | Grounding/refusal protocols and seeded catalog diagnostics |
| [service.py](src/cataloglift/service.py), [api.py](src/cataloglift/api.py), [server.py](src/cataloglift/server.py) | Composition, JSON requests and loopback HTTP adapter |
| [evaluation.py](src/cataloglift/evaluation.py), [web/src](web/src) | Separate benchmark and interactive dashboard |

## 60-Second Interactive Demo

Prerequisites: Node.js 22+ with npm, Python 3.11+, and an available local port 8000. Run from a checkout:

```sh
node demo.mjs
```

The launcher checks Python, installs the existing web dependencies with `npm ci` when needed, builds the dashboard, generates a synthetic catalog, writes a fresh evaluation, starts the local API, and opens **http://127.0.0.1:8000**. The initial install needs network access. No database, model download, account, or API key is required.

- `node demo.mjs --no-open` runs without opening a browser.
- `node demo.mjs --check` checks Node and Python without installing or building.
- Press Ctrl+C to stop. Imports live in server memory and disappear on restart.
- Generated catalog and evaluation files go to ignored `artifacts/demo/`. `RANDOM_SEED` controls reproducibility; its default is documented in [.env.example](.env.example).

See [PROGRESS.md](PROGRESS.md) for the verification results and browser coverage.

1. **Search:** browse the seeded catalog, then select `ceremic mug` and **compare**. Inspect BM25 and hybrid results for the same typo. Apply stock, price, and category constraints; use **Clear** to reset them.
2. **Import:** choose **Try sample with bad rows**, inspect column mappings, then **Import and index**. Review the rejected CSV lines and follow the link to the valid products. **Restore demo catalog** returns to the original generated catalog.
3. **Ask:** select a product query and **Ask the catalog**. Inspect the cited titles, prices, and stock fields. A maximum price of zero exercises the refusal state on the seeded demo.
4. **Quality:** inspect the evaluation charts and the weak-spot report. The benchmark always uses a separate generated catalog; importing your own CSV changes the report, not the benchmark.

Search query, mode, and filters are preserved in the URL hash. The dashboard includes dark and light themes, keyboard focus, responsive layouts, and loading, empty, error, and populated states.

![Light-theme CSV mapping with line-numbered rejected rows](docs/images/catalog-import.png)

![Dark-theme comparison of lexical and hybrid results for a misspelled query](docs/images/search-compare.png)

[View the mobile grounded answer and cited fields](docs/images/grounded-answer-mobile.png) · [View the retrieval evaluation and weak-spot report](docs/images/retrieval-quality.png)

The hosted demo site, with accounts, a library and the AI copilot, lives in [`site/`](site/README.md).

## Verification & Reproducibility

The [devcontainer](.devcontainer/devcontainer.json) defines the supported development environment. For Python development, use `python -m pip install -e .` and `python -m pip install -r requirements-dev.txt` in a virtual environment. The demo launcher uses `src` directly and needs no Python package installation.

```sh
./verify --fast
node --test tests/demo.test.mjs
npm --prefix web run format:check
npm --prefix web run lint
npm --prefix web run typecheck
npm --prefix web test
npm --prefix web run build
```

On Windows, run `bash ./verify --fast` in Git Bash, or use the devcontainer. The root verifier currently runs Python checks; run the web commands separately. For hot reload, start `python -m cataloglift serve` after installing the package, then `npm --prefix web run dev` in another terminal.

Recorded counts are **79 pytest**, **6 Node launcher tests**, and **39 Vitest tests across 10 files** ([verification record](PROGRESS.md)). Run the commands above to verify the current checkout. The saved evaluation contains all 12 mode/family rows shown above. Recreate the rank replay with `python scripts/record_rank_replay.py`; this writes the recorded fixture, so inspect its diff when checking parity.

## Scope & Limitations

- The spec is still a draft; owner-approved acceptance tests are pending. The current implementation is a demonstrator.
- The UI's semantic mode uses hashed n-grams, not a trained semantic model. Synthetic evaluation does not establish synonym handling or relevance on merchant data.
- The assistant lists retrieved products. It does not reason about cheapest/best, execute purchases, or use a live language model. Citation membership checks do not prove arbitrary generated claims are true.
- Catalogs are in memory, retrieval is bounded, and imports replace shared process state. There is no persistence, authentication, tenant isolation, or concurrent import consistency guarantee. Bind the demo to loopback; it is not a production server.
- PostgreSQL/pgvector, a licensed real-data evaluation, a live model adapter, a dedicated Next.js merchant app, and an embeddable widget remain future work.
- Browser checks cover keyboard focus and selected accessibility semantics. A full accessibility audit is pending.

## Evaluate your own catalog locally

Save a UTF-8 CSV with the header `query,id` and one row per relevant product for each query. Repeat the query for multiple relevant IDs. Use unique pairs and IDs present in the catalog. The command rejects catalog row errors and empty label sets.

Run `python -m cataloglift eval-local catalog.csv labels.csv > scores.json` with the same ordered files and package version to reproduce the results. Keep private inputs and reports outside version control. No network access is needed.

The JSON reports mean binary nDCG and capped recall at 10 for lexical (BM25), semantic and hybrid search. Each distinct trimmed query counts once. Unlisted products receive zero credit. Capped recall divides hits by the smaller of ten and the number of labeled products. Incomplete judgments can bias comparisons.
