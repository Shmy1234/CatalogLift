# PROGRESS

## Current state

2026-12-12 local release pass. The rebuilt archive installed offline. Chrome at 320 x 700 with keyboard activation and axe color-contrast checks covered comparison, hybrid rank disclosure, category radio changes, Escape, zero price, empty-result recovery, sample import with rejections and demo restore. All sampled widths were 320 px with no reported contrast violations. Before fixes, clearing filters, importing and restoring lost focus to the body. The packaged retest focused search, the outcome region and the file picker heading respectively. Web lint, 44 tests and typed build passed.

The eval-local command scores user-provided query,id pairs offline. Tests use synthetic data only. Real merchant relevance, screen readers and hosted checks remain unverified.

## Earlier release pass

Local branch `work/release-readiness`, 2026-12-12. Category filtering now precedes ranking and the semantic candidate cutoff. A 61-row synthetic import regression checks failed replacement, all three filtered ranks and scores, and demo recovery. Empty and whitespace queries browse without requesting explanations.

The sparse query scan skips zero coordinates. The 400-item evaluation matches the committed JSON after line-ending normalization. The refreshed latency file records one local run of five queries repeated 20 times. Median milliseconds were 1.992 lexical, 2.627 semantic and 4.023 hybrid. No merchant outcome is inferred.

Full verification passed with 99 pytest tests (artifacts/verify/20261212T161102Z). Web format, lint, types, 44 Vitest tests and build passed, as did six Node demo tests. Two builds with SOURCE_DATE_EPOCH=1767225600 produced SHA256 b32294be60d4e289d67fd545719c9cfede53d512b4ee7e4c13b46b208d0d3105. A fresh offline target install with site packages disabled at runtime reproduced ranks 4/3/2 for sku-0001 on ceremic mug. Browser evidence below is historical.

## Earlier v4 work

The earlier v4 update was developed on `agent/v4-polish`, based on `origin/main`. Compare mode includes a collapsible recorded rank replay (`Replay a rank change`, documented in [docs/design/motion.md](docs/design/motion.md) and reproduced by `scripts/record_rank_replay.py`) tracking `Ceramic mug` (`sku-0001`) on the 200-item seed-1234 catalog from lexical rank 4 to hybrid rank 2 on `ceremic mug`, then rank 2 in both methods on `ceramic mug`. Retrieval metrics in the Quality view now render to four decimal places so every figure matches `docs/eval/results.json`, `python -m cataloglift eval`, and the README. Walkthrough notes for recording the 1440 px demo sit in [docs/video-notes.md](docs/video-notes.md). The compare and quality README screenshots in `docs/images` were recaptured with the rank replay, four-decimal metrics, and fully loaded weak-spot report.

## Release-readiness slice (work/release-readiness, 2026-12-12)

Cold-start search from query to result explanation, compared with BM25. `GET /api/explain` and the compare view's `Why this rank` panel show BM25 term contributions, semantic cosine and rank, and the RRF formula. Measured on the default demo catalog (synthetic, 200 items, seed 1234) for `ceremic mug`, `sku-0001` Ceramic mug: BM25 rank 4 (score 4.2412, misspelt term contributes 0), semantic rank 3 (cosine 0.6012), hybrid rank 2 with RRF 1/(60+4) + 1/(60+3) = 0.031498, equal to the `/api/search` hybrid score. Unknown id returns 400. Ingest now rejects NaN and infinite prices and the server serializes with `allow_nan=False`. Upstream audit: [docs/upstream-audit.md](docs/upstream-audit.md).

| Check (local, Windows, `PYTHONUTF8=1`) | Result |
| --- | --- |
| `./verify --fast` with fresh `.venv` (`pip install -e . -r requirements-dev.txt`) | Passed docs, hygiene, format, lint, mypy, pytest (**90 passed**). |
| `npm ci`, then `format:check`, `lint`, `typecheck`, `test`, `build` in `web/` | All passed; Vitest **41 tests, 11 files**. |
| Live `python -m cataloglift serve` with curl | `/api/explain` and `/api/search` agree as above; `/` returns 200. |

### Round 2 milestones

1. **Latency benchmark** (`python -m cataloglift bench --count 400 --repeats 20 --json docs/eval/latency.json`, injected clock in tests). Measured on this Windows laptop, 400 synthetic items, seed 1234, 5 queries x 20 repeats per mode: index build 223.2 ms; p50/p95 ms lexical 25.3/37.2, semantic 25.2/34.6, hybrid 26.8/40.7 (stdev 4.4 to 6.1). Every mode then computed both candidate lists. Milestone 4 fixed that. `--repeats 0` exits 1 with a clear error.
2. **Storefront explanation**: every search result card has a collapsed `Why this rank` disclosure that loads `/api/explain` only when opened (Vitest covers collapsed and no-query cases).
4. **Per-mode retrieval**: lexical and semantic searches now compute only their own candidate list; hybrid unchanged. `python -m cataloglift eval` still reproduces `docs/eval/results.json` byte for byte (line endings normalised). Two re-runs, same settings, p50/p95 ms: lexical 3.37/6.57 and 3.11/4.58, semantic 20.85/31.28 and 21.34/29.48, hybrid 24.11/31.65 and 22.95/26.06. `docs/eval/latency.json` held the second run before sparse scoring. Single-machine timings, not a capacity claim.
3. **Browser check** (playwright-core and axe-core installed in an isolated scratch folder, not added to the repo; installed Chrome; live `serve` with built `web/dist`): `#/search?q=ceremic+mug`, opened the explanation on `sku-0001`, saw BM25 rank 4, semantic rank 3, hybrid rank 2 with `1/(60 + 4) + 1/(60 + 3) = 0.0315`. At 320 px light, 320 px dark and 1440 px: **0 axe violations, 0 px horizontal overflow, 0 page or console errors**.

Checks after round 2: `./verify --fast` passed (pytest **94 passed**); web `format:check`, `lint`, `typecheck`, `test` (**43 tests**), `build` passed.

Not verified: 200% zoom and forced colours, hosted CI, `./verify --full`, relevance on real merchant data. Next gate: speed up the semantic pass (about 21 ms p50 at 400 items, a linear scan over 256-dim vectors), then hosted CI; ESCI relevance comparison once the owner confirms the dataset license.

### Round 3: local distribution

`python scripts/package_release.py` (needs `wheel` in the venv, plus a prior `npm --prefix web run build`) writes `artifacts/release/cataloglift-0.1.0.zip` (ignored, not committed) with fixed timestamps: the zero-dependency wheel, `web/dist`, `LICENSE` (Apache-2.0), `README.md` (from `docs/release.md`: CPU setup, eval and bench commands, the optional licensed CSV input format, no real-relevance claims) and the synthetic fixtures. Earlier build sha256 `6a4c2f08057466db647f65c74779d693889c21a6cde7edb340700fdbab780840`. Unit tests cover the file list, byte-identical rebuilds and a missing web build.

Clean unpack, measured: unzip into an empty folder, new venv, `pip install --no-index` the wheel; `eval` reproduced `docs/eval/results.json`; `report`, `bench` and `serve` ran. A missing catalog file printed a raw traceback; it now prints `error: cannot read ...` and exits 1 (test added).

Browser (installed Chrome, playwright-core and axe-core in a scratch folder, served from the unpacked release), routes search, compare, import, ask and quality:
- 200% zoom (1280 px at 2x, 640 CSS px) and forced colours at 1280 px: 0 axe violations, 0 px overflow, 0 errors; `Why this rank` opens from the keyboard with a solid focus outline.
- Found and fixed: Import overflowed 35 px at 320 px in every theme (panel grid column sized to its widest child); now 0.
- Forced colours with a dark preference at 320 px: axe reports `color-contrast` on most text. The screenshot shows system yellow and white on black; axe reads the page's own colours, not the forced ones. Recorded as an axe limitation, not fixed.

`./verify --full` passed (docs, hygiene, format, lint, mypy, pytest, guard and commit checks against `origin/main`) on commit `2226158`, Windows, `PYTHONUTF8=1`. Pytest: 98 passed. Hosted CI not run (no pushes).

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

Hosted CI, default browser auto-open, a fresh browser sweep of this revision, draft-spec acceptance tests, and retrieval quality on real merchant data remain unverified.


## 2026-12-12: targeted design fixes

- Aligned `web/src/base.css` to the `cataloglift` palette in `PALETTES.json` (`--text-secondary: #626d60` alongside `#faf9f4` canvas, `#ffffff` surface, `#252c25` ink, `#366348` accent, `#dce2d8` divider).
- Replaced the Georgia/editorial serif heading pairing with a geometric sans display pairing (`--display-font`) for `h1`, `h2`, `.brand`, and `.lane-heading h3` so CatalogLift is distinct from Axiom's serif.
- Replaced uppercase letter-spaced facet/sheet headings (`.facets h2`, `.sheet-heading h2`) with sentence-case body headings.
- Regenerated `docs/images/` screenshots against the live local `cataloglift serve` server.
- Verified with `npm test` (44 passed, 0 failed), `npm run build` (`tsc --noEmit && vite build`), and `GUARD_BASE=origin/main python scripts/guard.py`.
