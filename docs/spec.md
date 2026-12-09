Status: draft, pending owner approval

# CatalogLift spec: v0.1 base version

## Problem
A small merchant has a product catalog but no interaction data. Keyword search misses synonyms and vague queries, nobody tells them which products are hard to find, and a shopping assistant that invents products is worse than none.

## Users and workflow
A merchant uploads a catalog CSV. The system maps the columns, indexes every item, and returns: search results for a query, a report of weak spots in the catalog, and an assistant that answers shopping questions only from catalog items it retrieved. Prices and stock are hard filters.

## Scope
- Required core (this base version): CSV ingestion with column mapping, lexical BM25 retrieval, semantic retrieval with a small deterministic embedder, reciprocal-rank fusion, price and stock filters, cold-start weak-spot report, grounded assistant with citations and refusal, recorded-replay model, command line driver, generated demo catalog.
- First release (next): PostgreSQL full-text and pgvector storage, a real small embedding model, TypeScript merchant API, Next.js merchant app, embeddable widget.
- Later: see `docs/context.md` optional extensions.

## Non-goals
- Conversion-rate claims. Relevance claims from synthetic catalogs. Paid APIs, GPU training, API keys in tests.
- Use of Amazon ESCI data until its license is verified.

## Functional requirements
1. Ingestion reads a CSV with a header, maps columns to id, title, description, price, stock and category, and rejects rows with a missing id, title or non-numeric price, reporting each rejection with its line number.
2. Indexing the same catalog twice yields identical search results.
3. Lexical search ranks items with BM25 over title, description and category.
4. Semantic search ranks items by cosine similarity of deterministic embeddings.
5. Hybrid search fuses the lexical and semantic rankings with reciprocal-rank fusion.
6. Search applies maximum price and in-stock filters before ranking; no filtered-out item is ever returned.
7. The weak-spot report lists items with missing or very short descriptions, duplicate titles, and items that a seeded probe query built from their own description does not retrieve in the top ten; every figure is labelled simulated.
8. The assistant answers only through search results: every answer cites at least one returned item id, or refuses with a fixed refusal message.
9. The assistant refuses when retrieval returns nothing, and when the replayed model output cites an id that was not retrieved.
10. Model calls are served from recorded replay fixtures; a missing recording is an error, never a network call.
11. The command line driver runs index, search, report and ask against a catalog file.

## Nonfunctional requirements
- CPU only, within 2 vCPU, 4 GB RAM, 10 GB disk; the base version has no runtime dependencies beyond the Python standard library.
- Time, randomness and I/O are injected; the demo catalog is generated from a seed.
- Every reported number is labelled measured, simulated, modeled or estimated.

## Success criteria
Acceptance tests in `acceptance/` do not exist yet and are proposed for owner approval:
- `test_upload_to_answer`: a generated catalog is ingested, searched, reported on and queried end to end (requirements 1, 5, 7, 8).
- `test_grounding`: every assistant answer cites retrieved ids or refuses (8, 9).
- `test_hard_filters`: filtered searches never return violating items (6).
- `test_reindex_determinism`: repeated indexing gives identical results (2).
The base version carries the same checks as ordinary tests under `tests/`.

## Research hypothesis and evaluation protocol
Hypothesis: hybrid retrieval with catalog-derived signals beats BM25 alone on sparse catalogs. In the base version the comparison runs only on generated catalogs with seeded probe queries and is labelled simulated; it is a smoke check, not evidence of relevance quality. Real evaluation needs a licensed dataset, seeded cold-start splits and repeated runs, and is deferred.

## Testing decisions
Seams: the catalog service (ingest, search, report) and the assistant (ask). A good test drives these through their public functions with a generated catalog and a replay model. Invariants (determinism, grounding, filters) also get property tests.

## Open questions
- Which licensed dataset defines the first evaluation once ESCI is verified?
- Which small embedding model replaces the deterministic stand-in?
- Confirm the hosting and storage choices for the first release.
