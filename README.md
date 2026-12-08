# CatalogLift

Cold-start-aware product search and recommendation for small e-commerce catalogs with little interaction data.

## Problem

Small merchants lack the customer data and engineering infrastructure needed for good product search and recommendations, and new products and catalogs are especially hard to rank.

## Target Audience

Small e-commerce merchants, marketplaces and retailers, and developers building search or recommendations for sparse-data catalogs.

## Proposed Solution

Hybrid lexical and dense retrieval with candidate fusion, plus cold-start-aware ranking that transfers knowledge across catalogs. A grounded shopping assistant respects hard price and inventory constraints, and an embeddable SDK and merchant demo complete the product.

## Core Technical Contribution

A cold-start evaluation pipeline and ranking system that balances relevance against reranking cost and serving latency, with verifiably correct hard filters for price and inventory constraints.

## Planned Technology

- **Required core:** TypeScript/JavaScript (SDK and merchant demo), Python (retrieval and ranking), CPU BM25 and hybrid retrieval, small embedding models, lightweight search storage such as PostgreSQL with pgvector or Tantivy.
- **Optional extensions:** learned cross-encoders and distillation on online compute.

Index overhead will be estimated, not just vector size. Large-scale targets apply only once they are verified as feasible. No conversion-rate claims will be made without a real merchant experiment.

## Research Direction

Cold-start cross-catalog ranking under serving-latency constraints, evaluated on licensed public data such as the Amazon ESCI dataset. Planned baselines are BM25, dense retrieval, reciprocal rank fusion, cross-encoder rankers, popularity, matrix factorization and two-tower models.

## Development Status

**Planning.** No implementation exists yet.

## Roadmap

1. Catalog ingestion, BM25 search and evaluation harness.
2. Hybrid retrieval with fusion.
3. Cold-start ranking experiments.
4. Grounded shopping assistant with constraint checks.
5. SDK and merchant demo.
6. Evaluation and paper.

## Portfolio

[sahilregonda.com/cataloglift](https://sahilregonda.com/cataloglift) (planned; this page does not exist yet).
