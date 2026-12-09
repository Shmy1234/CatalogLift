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

## Rules
- Protocols are owned by their consumers; adapters sit at the edges.
- Production adapters (PostgreSQL with pgvector, a real embedding model, a live model client) are first-release work and plug into the existing protocols.
- Nothing in core reads the clock or the environment; `cli` builds settings.
