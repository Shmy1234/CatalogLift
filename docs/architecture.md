# CatalogLift architecture: v0.1 base

Python package `cataloglift` under `src/`, standard library only.

## Modules and dependency direction

`domain` <- `ingest`, `retrieval`, `report`, `assistant` <- `service` <- `cli`

- `domain`: frozen dataclasses (`Item`, `Hit`, `Filters`, `Rejection`, `Answer`) and the error hierarchy. Depends on nothing.
- `ingest`: CSV parsing and column mapping into `Item`s plus `Rejection`s.
- `retrieval`: tokenizer, BM25 index, hashing embedder behind an `Embedder` protocol, cosine index, reciprocal-rank fusion, filtering, and a `HybridIndex` combining them.
- `report`: weak-spot analysis over an index with an injected random generator for probe selection.
- `assistant`: tool-using loop over a `Searcher` protocol and a `Model` protocol; `ReplayModel` serves recorded completions keyed by a hash of the prompt.
- `service`: wires ingest, index, report and assistant for a catalog file.
- `cli`: argument parsing and printing only.
- `generate`: seeded demo catalog generator (synthetic, labelled as such).

## Local demonstration

`web/` is a React, Vite and TypeScript client. Its dependency direction is
`types` <- `api`, `route`, `csv`, `format` <- views <- `App`. The client has
no retrieval implementation or simulated API responses: it renders Python API outputs.
Hash routes preserve search queries, modes and filters. Catalog counts come from a
separate unfiltered request so controls stay mounted while results refresh.

`api` wires the catalog service to JSON request/response handlers; `payloads` owns
serialization. `server` adapts these handlers to a loopback HTTP server and serves
the compiled web assets. The CLI composes the server and a deterministic extractive
model. Recorded replay remains a separate CLI model path.

The API owns one in-memory catalog per process. A successful import replaces it;
an import with no valid rows preserves it. Reset restores the startup CSV. Neither
imports nor resets persist. Concurrent writes have no transactional guarantee.
Price and stock constrain retrieval candidates; the API applies category selection
to the returned candidates. Retrieval has a bounded semantic candidate pool.

The quality page combines two independent sources: a weak-spot report on the active
catalog and an evaluation on a separate generated benchmark. Uploads affect only
the former. The API caches evaluation results for the lifetime of the process.

`node demo.mjs` checks runtimes, builds the client, generates a seeded CSV and
evaluation in ignored `artifacts/demo/`, starts the Python server, waits for its
catalog endpoint, and opens the browser. It uses the Python source directly without
installing packages. `--check` is a prerequisite check; `--no-open` is suitable for
headless use. A runtime failure stops the launcher with an actionable message.

This is a local demonstration, without authentication, tenant isolation, persistent
storage or production backpressure. The current client uses Vite for the demo;
the dedicated Next.js merchant application remains outside this implementation.

## Rules

- Protocols are owned by their consumers; adapters sit at the edges.
- Production adapters (PostgreSQL with pgvector, a real embedding model, a live model client) are first-release work and plug into the existing protocols.
- Nothing in core reads the clock or the environment; `cli` builds settings.
