# PROGRESS

## Current state

The v2 polish is on `agent/v2-polish`, based on `origin/main`. The launcher supervises the Python process through startup and shutdown. The storefront preserves the selected theme, keeps search controls in keyboard order, retries failed imports with the selected mapping, and shows cited evidence and duplicate title groups.

## Measured verification

| Check | Result |
| --- | --- |
| `./verify --fast` | Passed docs, hygiene, Ruff format and lint, strict mypy, and pytest. |
| `./verify --full` | Passed the same checks, with **79 pytest tests passed**, plus the diff and commit guards against `origin/main`. Windows used `PYTHONUTF8=1` for guard output. |
| `node --test tests/demo.test.mjs` | **6 passed**. Includes occupied-port detection, server startup failure, a real HTTP request, and port release after interrupt. |
| `npm --prefix web run format:check`, `lint`, `typecheck`, `test`, `build` | All passed. Vitest ran **33 tests across 9 files**. |
| Clean-copy launcher smoke test | **1 passed**. Started without `web/node_modules`, installed with `npm ci`, built and served the app, responded to the catalog API, and released the port. |
| Headless Chrome via CDP | **0 px horizontal page overflow** at **375 px** and **1280 px** in both themes. The quality table scrolls within its own region. **0 uncaught page exceptions**. |
| README evaluation | All **4** displayed metric rows match `docs/eval/results.json`. The launcher's regenerated JSON was byte-identical. The results are **measured** on a **simulated catalog of 400 items**, seed **1234**, with **64 generated queries** per mode and family shown. |

The browser pass exercised skip-link focus, Tab order, a visible focus outline, theme persistence, facet changes and clearing, side-by-side retrieval, file upload and CSV mapping, import retry and reset, cited answers, abstention, and the quality and weak-spot views. Four screenshots from that run are linked in the README. Browser and launcher checks used ephemeral loopback ports because the default port was already occupied.

## Remaining verification

A full accessibility audit, default browser auto-open, hosted CI, draft-spec acceptance tests, and retrieval quality on merchant data remain unverified.
