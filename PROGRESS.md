# PROGRESS

## Current state
- Branch `agent/v1-finish`, stacked on merged base PR. Spec is still a draft; acceptance tests in `acceptance/` do not exist yet.
- Full local workflow works: `node demo.mjs` builds the web app, serves the API and the app on port 8000.

## What works (verified this session)
- `./verify --fast`: docs, hygiene, ruff format and lint, mypy strict, 53 pytest tests: PASS.
- Web (`web/`, React + Vite + TS): format, lint, typecheck, 16 vitest tests, production build: PASS.
- `python -m cataloglift serve` against the built app: search with facets, lexical/hybrid compare, grounded ask with cited fields, quality view with eval and weak-spot report loaded in the browser pane and inspected manually.
- `python -m cataloglift eval` regenerates `docs/eval/results.json` byte-identically (measured, 400 synthetic items, seed 1234).

## What is unverified
- `node demo.mjs` end to end (npm ci, browser launch); only `--check` was run.
- Automated accessibility checks (axe), mobile layout, light theme visuals, import flow in the browser.
- `./verify --full` and CI.
- Retrieval quality on real data; the hashed n-gram embedder is not a learned model.

## Known failing tests
- None.

## Protected paths touched (owner review)
- `web/package.json` and `web/package-lock.json` (new web app dependencies). Root `./verify` does not run the web checks; run them with `npm --prefix web run <script>`.

## Next
1. Owner approves `docs/spec.md`; write acceptance tests.
2. Postgres + pgvector adapter, real embedding model, evaluation on a licensed dataset.
3. Add web checks to `./verify` and axe through Playwright.
