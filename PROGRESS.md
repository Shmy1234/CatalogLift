# PROGRESS

## Current state

The v4 update sits on `agent/v4-polish`, based on `origin/main`. Compare mode includes a collapsible recorded rank replay (`Replay a rank change`, documented in [docs/design/motion.md](docs/design/motion.md) and reproduced by `scripts/record_rank_replay.py`) tracking `Ceramic mug` (`sku-0001`) on the 200-item seed-1234 catalog from lexical rank 4 to hybrid rank 2 on `ceremic mug`, then rank 2 in both methods on `ceramic mug`. Retrieval metrics in the Quality view now render to four decimal places so every figure matches `docs/eval/results.json`, `python -m cataloglift eval`, and the README. Walkthrough notes for recording the 1440 px demo sit in [docs/video-notes.md](docs/video-notes.md). The compare and quality README screenshots in `docs/images` were recaptured with the rank replay, four-decimal metrics, and fully loaded weak-spot report.

## Release-readiness slice (work/release-readiness, 2026-12-12)

Cold-start search from query to result explanation, compared with BM25. `GET /api/explain` and the compare view's `Why this rank` panel show BM25 term contributions, semantic cosine and rank, and the RRF formula. Measured on the default demo catalog (synthetic, 200 items, seed 1234) for `ceremic mug`, `sku-0001` Ceramic mug: BM25 rank 4 (score 4.2412, misspelt term contributes 0), semantic rank 3 (cosine 0.6012), hybrid rank 2 with RRF 1/(60+4) + 1/(60+3) = 0.031498, equal to the `/api/search` hybrid score. Unknown id returns 400. Ingest now rejects NaN and infinite prices and the server serializes with `allow_nan=False`. Upstream audit: [docs/upstream-audit.md](docs/upstream-audit.md).

| Check (local, Windows, `PYTHONUTF8=1`) | Result |
| --- | --- |
| `./verify --fast` with fresh `.venv` (`pip install -e . -r requirements-dev.txt`) | Passed docs, hygiene, format, lint, mypy, pytest (**90 passed**). |
| `npm ci`, then `format:check`, `lint`, `typecheck`, `test`, `build` in `web/` | All passed; Vitest **41 tests, 11 files**. |
| Live `python -m cataloglift serve` with curl | `/api/explain` and `/api/search` agree as above; `/` returns 200. |

Not verified in this slice: browser/axe pass of the new panel at 320 px and 200% zoom, hosted CI, `./verify --full`. Next gate: browser accessibility pass of `Why this rank`, then ESCI-based relevance comparison once the owner confirms the dataset license.

## Measured verification (v4, earlier)

| Check | Result |
| --- | --- |
| `./verify --full` | Passed docs, hygiene, Ruff format and lint, strict mypy, pytest (**79 passed**), and diff and commit guards against `origin/main` (Windows with `PYTHONUTF8=1`). |
| `node --test tests/demo.test.mjs` | **6 passed**. |
| `python -m cataloglift eval --json artifacts/demo/evaluation.json` | Reproduced `docs/eval/results.json` byte for byte (400 synthetic items, seed 1234, k=10). |
| `python scripts/record_rank_replay.py` | Reproduced `web/src/rank-replay.json` byte for byte (200 synthetic items, seed 1234, top 8). |
| `python -m cataloglift report artifacts/demo/catalog.csv` | Confirmed simulated weak-spot counts (50 probed, 18 short descriptions, 50 duplicate title groups, 0 unfindable). |
| `npm --prefix web run format:check`, `lint`, `typecheck`, `test`, `build` | All passed. Vitest ran **39 tests across 10 files**. |
| Playwright with installed Chrome and axe-core at 1440 px | Verified rank replay (play, pause, step, reset, close pause, reduced motion), full walkthrough (compare, import/restore, ask grounded + refusal, quality eval + weak-spot report), **0 axe violations** across compare and quality in dark and light themes, **0 px horizontal overflow**, **0 page or console errors**. |

## Remaining verification

Hosted CI on the v4 PR, default browser auto-open, full multi-width QA sweeps (320 px, 200% zoom, forced colors), draft-spec acceptance tests, and retrieval quality on real merchant data remain unverified.
