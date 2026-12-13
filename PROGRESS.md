# CatalogLift progress

## Current state, 13 December 2026

- Released v0.1.0. CI is green on `main`.
- Branch `redesign/site` adds the Next.js site in `site/`: a mist product-card carousel on the home page, Better Auth sign-in with a read-only guest demo, a library with nested folders, the Search, Catalog, Enrichment runs and Quality report views, and a copilot that drafts listings and explains ranking. The copilot answers with a local preview when no OpenAI key is set.
- Every number on the site comes from `site/data/runs/*.json`, which `site/scripts/grid.py` writes by running the engine. `npm run seed` loads it into Postgres.
- The draft PR is open for the owner's batch review. It adds the protected workflow `.github/workflows/cataloglift-site.yml` and `site/package-lock.json`, so it needs the `protected-change` label.
- Run `./verify --fast` before each commit and `./verify --full` before a pull request. Site setup and the gate are in `site/README.md`.
- Older session notes were removed to keep this file short. Read them with `git log -p -- PROGRESS.md`.

## Next

- Deploy: the master thread provides the Neon `DATABASE_URL`, `BETTER_AUTH_SECRET` and `OPENAI_API_KEY`, plus optional OAuth and Turnstile keys.
