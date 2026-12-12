# PROGRESS

## Current state

The v3 design is on `agent/v3-design`, based on `origin/main`. The storefront follows the ranking studio brief: semantic tokens with dark and light themes, a pale neutral canvas with indigo and teal accents, and a type scale shared across the search, ask, import and quality views. In compare mode, two ranking lanes (lexical BM25 and hybrid BM25 + vectors) show the same query and hard filters side by side. Ribbons connect each product that appears in both lanes. Selecting a row reports its rank in each method and the rank change as text. The example chips pair an exact query (`ceramic mug`) with a misspelled one (`ceremic mug`), so the tradeoff can be compared directly. Scores are not compared across algorithms. On narrow screens the lanes become tabs, and filters move into a sheet. Ribbon transitions are disabled under reduced motion, and forced colors use system colors.

## Measured verification

| Check | Result |
| --- | --- |
| `./verify --full` | Passed docs, hygiene, Ruff format and lint, strict mypy, pytest (**79 passed**), and the diff and commit guards against `origin/main`. Windows used `PYTHONUTF8=1`. |
| `node --test tests/demo.test.mjs` | **6 passed**. |
| `npm --prefix web run format:check`, `lint`, `typecheck`, `test`, `build` | All passed. Vitest ran **37 tests across 10 files**. |
| Playwright with installed Chrome and axe-core | **40 page runs**: search, compare (exact and misspelled), zero results, ask with a cited answer, import with rejected rows, and quality. Each ran at **1440 px** and **375 px** in dark and light themes. **0 axe violations** (WCAG 2.0/2.1 A and AA plus best practice), **0 px horizontal overflow**, **0 page errors**. |
| Keyboard | Tab order runs skip link, brand, views, theme, page links, search field, then query chips, each with a visible outline. Enter on a ranking row selects it and updates the rank summary. |

The four README screenshots in `docs/images` were recaptured from this build with the same filenames.

## Remaining verification

Hosted CI on the v3 PR, default browser auto-open, draft-spec acceptance tests, and retrieval quality on merchant data remain unverified. A FLIP animation for rank movement between queries was not added. Selection highlights the ribbon instead.
