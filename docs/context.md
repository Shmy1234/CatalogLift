# CatalogLift: context
## Delivery contract
- Responsive web. Open directly in the working tool. No marketing homepage.
- Release scenario: Run a cold-start search from query to result explanation and compare with BM25.
- Use this repository's own ignored .env. Keep the CPU fixture runnable without paid services.
- Verify failure handling, clean install, packaging and online CPU execution. Record commands and gaps in PROGRESS.md.
## Search behavior
- Browse in catalog order until a nonblank query is entered. Search and explanation apply stock, price and category eligibility before ranking. Category facet counts use a separate search without the category restriction.
- Compare uses identical queries and filters across BM25, hashed trigrams and hybrid fusion. Recommendations are query-based. The synthetic benchmark measures retrieval only.
- An upload with no valid items preserves the active catalog. Restore reloads the synthetic demo.
## Purpose
Small merchants often lack the interaction data and infrastructure needed for effective search and recommendations. CatalogLift provides cold-start evaluation, grounded shopping workflows and a merchant demonstration for sparse catalogs.
## Required release
- JavaScript/TypeScript/Python search and recommendation workflows.
- CPU BM25/hybrid retrieval with small embeddings.
- Cold-start evaluation.
- A grounded shopping workflow and merchant demo.
## Optional extensions
- Optional: learned cross-encoders, ranking models and distillation on permitted online compute.
- Optional: cross-catalog transfer and personalized recommendation training.
- Optional: PostgreSQL/pgvector or Tantivy storage when appropriate.
- Optional: million-item scale tests only after feasibility verification.
- Optional: merchant experiments with consent-aware event collection.
## Out of scope
- Conversion-rate claims without a real randomized merchant experiment.
- Using synthetic scaled catalogs as evidence of relevance quality.
- Mandatory large search clusters, paid APIs or GPU training.
- Claiming index capacity from vector bytes alone.
## Stack
- Python for retrieval, embeddings, recommendation evaluation and ranking experiments.
- JavaScript/TypeScript for merchant workflows, shopping tools and an embeddable SDK.
- BM25 and small embedding models for CPU lexical and semantic retrieval.
- Optional technologies: PostgreSQL/pgvector or Tantivy for lightweight indexing and persistence.
- Optional technologies: PyTorch/Hugging Face for learned rankers and distillation.
## Engineering constraints
- Provide online CPU development, installation, testing, benchmarking, packaging and demonstration.
- Start with the unverified planning envelope of 2 vCPUs, 4 GB RAM and 10 GB storage.
- Use GitHub Actions for builds, tests, benchmark smoke tests and release packaging.
- Use licensed search and interaction datasets; keep their evaluation roles separate.
- Enforce price and inventory constraints in the grounded workflow.
- Seed cold-start splits; provide small fixtures when external services are unavailable.
- Require no mandatory incremental spend; estimate full index overhead.
## Implemented release slice
- Result explanation: `/api/explain` and the web `Why this rank` panel break a result into BM25 term contributions, semantic cosine and the RRF fusion against BM25. Upstream decisions: `docs/upstream-audit.md`.
- Storefront result cards carry a collapsed `Why this rank` disclosure. `cataloglift bench` records measured latency with p50/p95/stdev in `docs/eval/latency.json`.
- Local distribution: `scripts/package_release.py` builds `artifacts/release/cataloglift-0.1.0.zip` (wheel, web app, license, setup README, synthetic fixtures); see `docs/release.md`.
- Ingest rejects non-finite prices (NaN, Infinity); the server emits strict JSON.
## Evidence rules
- Label synthetic catalogs and simulated shopping interactions.
- Separate relevance, recommendation quality, latency, hard-filter correctness and actual merchant outcomes.
- Distinguish real-model shopping runs from replay tests.
- Report measured index memory/storage, repeated timings and uncertainty.
- Existing implementation. Verify from a clean install before any release claim.
## Key risks
- ESCI license terms are unverified.
- Model access and storage choices may exceed the CPU resource envelope.
## Open questions for the owner
- Which licensed search and interaction datasets should define the first evaluation?
- Which permitted model route should support real shopping-agent validation?
- Which storage choice, online environment and fallback fit the no-spend CPU release?
