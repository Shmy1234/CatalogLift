# CatalogLift progress

## 25 December 2026

The hosted home audit scored 0.99, 0.90 and 0.87 on one unchanged site tree. The gate now takes the best of up to five fresh audits and still requires accessibility on every run. [Hosted gate evidence](site/docs/home-performance.md#hosted-gate) covers 18 earlier runs. No page change and no hosted run yet.

## 21 December 2026

Issue #21 documents the retrieval loss alongside fixed-pool ranking. Both saved CSVs matched local outputs. A clean Windows Python 3.11 installation outside the checkout returned a, b, an invalid-row error and c from one hybrid stream after successive edits. Baseline ./verify --fast passed with 114 tests.

Issue #18 adds search-stream with byte-based CSV invalidation, reusable BM25 and hybrid postings, and a [CPU retrieval report](docs/eval/union.md). On 512 held-out queries over 10,293 products, mean judged Exact recall@10 was 0.5025 for BM25, 0.4824 for hybrid and 0.5152 for cached MiniLM. Judgment coverage is incomplete. The [original ranking study](docs/eval/esci.md) remains separate.

The optional benchmark uses existing local assets and dependencies. No protected changes. Run ./verify --fast before each commit and ./verify --full on the clean branch before review.

Issue #20 moves demo button motion to CSS. [Cold-load measurements](site/docs/home-performance.md) show 37,439 fewer script bytes. Two of seven standalone audits missed 0.90. The full suite Lighthouse run scored 0.96 with accessibility 1. Hosted variability remains open.

## Next

Owner review. Larger catalogs, complete judgments and concurrent serving remain untested.
