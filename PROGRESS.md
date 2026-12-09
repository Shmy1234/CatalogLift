# PROGRESS (rewrite each session; newest state only; under 60 lines)

## Current goal
v0.1 base version: smallest end-to-end core workflow on generated data. Spec is a draft awaiting owner approval.

## Done (verified locally with `./verify --fast`)
- `docs/spec.md` (draft) and `docs/architecture.md` for the base version.
- Python package `cataloglift` (standard library only): CSV ingest with column mapping and line-numbered rejections, BM25, hashing n-gram embedder, reciprocal-rank fusion, price and stock hard filters, weak-spot report, grounded assistant (cites retrieved ids or refuses), replay model, seeded catalog generator, CLI.
- 32 tests, including property tests for filters and grounding, determinism of re-indexing, and a CLI end-to-end run. Python 3.11.
- `fixtures/demo-catalog.csv` (200 synthetic items, seed 1234) and `fixtures/demo-replay.json` (scripted completions, not a live model).

## How to run
```
python -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
PYTHONPATH=src python -m cataloglift generate catalog.csv --count 200
PYTHONPATH=src python -m cataloglift search catalog.csv "expresso mug" --max-price 40 --in-stock
PYTHONPATH=src python -m cataloglift report catalog.csv
PYTHONPATH=src python -m cataloglift ask fixtures/demo-catalog.csv fixtures/demo-replay.json "ceramic mug"
```

## Not verified or not built
- Embedder is a deterministic hashing n-gram stand-in, not MiniLM/bge-small. Its quality is unmeasured.
- Weak-spot report on the demo catalog (simulated): 18 short descriptions, 50 duplicate-title groups, 0 of 50 probes unfindable. Zero unfindable is expected because probes are built from the item's own description in a tiny generated vocabulary; it says nothing about real catalogs.
- No PostgreSQL or pgvector, TypeScript API, Next.js app, widget, live model client, or ESCI evaluation. No acceptance tests in `acceptance/` yet (proposed in the spec).
- `./verify --full` and CI not run by this session beyond what the PR shows.

## Protected paths touched (owner review)
- `pyproject.toml` (new; ruff, mypy, pytest config) and `requirements-dev.txt` (new; pins for ruff, mypy, pytest, hypothesis). Ruff ignores S311 (seeded non-crypto randomness) and four rules for `scripts/guard.py`, which this session could not edit.

## Next (max 5, ordered)
1. Owner approves or edits `docs/spec.md`; write acceptance tests in `acceptance/`.
2. Postgres + pgvector adapter behind the existing `Searcher` and index seams.
3. Replace the hashing embedder with a small real model behind `Embedder`; measure nDCG@10 on a licensed set.
4. TypeScript API and Next.js merchant app, then the embeddable widget.
5. Live model client behind `Model`, reported separately from replay.

## Gotchas / do not
- Never use `hash()` for features; embeddings must stay deterministic across runs.
- Mypy config lists `src` and `tests` only; `scripts/` is excluded.

## Open questions for human
- Dataset and embedding model choices (see spec open questions).
