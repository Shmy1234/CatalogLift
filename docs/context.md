# CatalogLift: context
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
## Evidence rules
- Label synthetic catalogs and simulated shopping interactions.
- Separate relevance, recommendation quality, latency, hard-filter correctness and actual merchant outcomes.
- Distinguish real-model shopping runs from replay tests.
- Report measured index memory/storage, repeated timings and uncertainty.
- Registry status is planning, with no verified release.
## Key risks
- ESCI license terms are unverified.
- Model access and storage choices may exceed the CPU resource envelope.
## Open questions for the owner
- Which licensed search and interaction datasets should define the first evaluation?
- Which permitted model route should support real shopping-agent validation?
- Which storage choice, online environment and fallback fit the no-spend CPU release?
