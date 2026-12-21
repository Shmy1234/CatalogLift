# CatalogLift progress

## 21 December 2026

Issue #16 adds an optional [US ESCI ranking benchmark](docs/eval/esci.md). The protocol was frozen before measuring 512 queries. Hybrid scored 0.7101 versus 0.6955 for BM25. The cross-encoder scored 0.7234 at higher CPU cost. All methods ranked the same judged pools.

The default application and its dependencies are unchanged. Raw data, models and per-product output stay in ignored artifacts/esci. The report includes pinned reproduction, anonymized observations and limits. Run ./verify --fast before each commit and ./verify --full on the clean branch before opening a PR.

## Next

Owner review. Cached serving costs and whole-catalog retrieval remain open questions.
