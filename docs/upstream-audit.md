# Upstream audit

Audited 2026-12-12 from cached metadata in `.plans/build/upstream/` and the GitHub API (repository metadata and source files read directly). Nothing was copied; CatalogLift code is independent.

| Upstream | License | Activity (last push) | Source read | Decision |
| --- | --- | --- | --- | --- |
| amazon-science/esci-data | Apache-2.0 (code); dataset terms unverified | 2026-07-02 | `ranking/` (`train.py`, `inference.py`, `prepare_trec_eval_files.py`), `shopping_queries_dataset/` | Benchmark later. Candidate real-relevance set for the BM25 vs hybrid comparison once dataset terms are confirmed by the owner. Its baselines need GPU cross-encoders: defer. |
| vespa-engine/vespa | Apache-2.0 | 2026-12-12 | `searchlib/src/vespa/searchlib/features/bm25_feature.cpp` (`Bm25Executor`, `Bm25Blueprint` with `k1`, `b`, average field length parameters) | Benchmark reference only. Confirms the per-term BM25 contract used here (k1, b, average length normalisation, per-term sum). Full engine exceeds the 2 vCPU / 4 GB envelope: defer. |
| tensorflow/recommenders | Apache-2.0 | 2026-11-11 | `tensorflow_recommenders/layers/factorized_top_k.py` (brute-force and approximate top-k retrieval layers) | Defer. Needs TensorFlow and interaction data the release does not have. |
| RUCAIBox/RecBole | MIT | 2026-11-23 | `recbole/evaluator/metrics.py` (`Hit`, `MRR`, `MAP`, `Recall`, `NDCG`, `Precision`) | Benchmark. Metric definitions are a cross-check for `evaluation.py`; no dependency added (PyTorch). |

## Adopted contract: result explanation

- `GET /api/explain?q=&id=[&max_price&in_stock]` returns per-term BM25 contributions, BM25 rank and score, semantic cosine and rank, and hybrid RRF score and rank.
- Invariants (tested): term contributions sum to the BM25 score; the hybrid score equals the sum of `1/(60 + rank)` over the methods that rank the item; unmatched terms contribute 0; unknown item or empty query returns 400; responses serialize with strict JSON (`allow_nan=False`).
- Architecture: `Bm25Index.contributions` and `HybridIndex.explain` in `retrieval.py`; `explanation_payload` in `payloads.py`; route in `api.py`; `ExplainPanel` in the web compare view, shown when a product is selected.
- Compute: CPU only, one extra BM25 and embedding pass per request over the eligible catalog.
